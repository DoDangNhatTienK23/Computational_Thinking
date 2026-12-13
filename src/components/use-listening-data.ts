"use client";

import { useEffect, useState } from "react";
import { authClient } from "@/auth/client";
import { listeningFullTests } from "@/data/listening";
import type { ListeningFullTestAttempt, ListeningFullTestDraft } from "@/domain/listening";
import { fetchListeningData } from "@/services/listening-api";
import {
  readFullTestAttempts,
  readFullTestDraft,
  saveFullTestAttempt,
  writeFullTestDraft,
} from "@/services/listening-storage";

/** Mã người học dùng cho bộ nhớ trình duyệt; null khi phiên đăng nhập chưa đọc xong. */
export function useListeningUser(): string | null {
  const { data: session, isPending } = authClient.useSession();
  return session?.user?.id ?? (isPending ? null : "learner");
}

/** Nháp và lịch sử luyện nghe: đọc từ trình duyệt trước, rồi gộp với dữ liệu trên máy chủ nếu có. */
export function useListeningData(userId: string | null) {
  const [attempts, setAttempts] = useState<ListeningFullTestAttempt[]>([]);
  const [drafts, setDrafts] = useState<Record<string, ListeningFullTestDraft>>({});
  const [cloudSynced, setCloudSynced] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!userId) return;
    setAttempts(readFullTestAttempts(userId));
    const localDrafts: Record<string, ListeningFullTestDraft> = {};
    for (const test of listeningFullTests) {
      const draft = readFullTestDraft(userId, test.id);
      if (draft) localDrafts[test.id] = draft;
    }
    setDrafts(localDrafts);

    let active = true;
    fetchListeningData()
      .then((remote) => {
        if (!active || !remote.persisted) return;
        setCloudSynced(true);
        setAttempts(remote.attempts);
        // Cập nhật bộ đệm local với dữ liệu tài khoản từ PostgreSQL.
        for (const attempt of [...remote.attempts].reverse()) saveFullTestAttempt(userId, attempt);
        const merged: Record<string, ListeningFullTestDraft> = { ...remote.drafts };
        for (const [testId, local] of Object.entries(localDrafts)) {
          const remoteDraft = merged[testId];
          if (!remoteDraft || local.updatedAt > remoteDraft.updatedAt) merged[testId] = local;
        }
        for (const [testId, draft] of Object.entries(merged)) writeFullTestDraft(userId, testId, draft);
        setDrafts(merged);
      })
      .catch(() => {
        /* Ngoại tuyến hoặc bảng chưa migration: tiếp tục dùng localStorage. */
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [userId]);

  return { attempts, drafts, setDrafts, cloudSynced, loaded };
}
