"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useLocale } from "@/components/locale";
import { Badge, Button } from "@/components/ui";
import type { HistoryEntry, License, ReviewStatus } from "@/domain/admin";
import { AdminApiError, adminRequest } from "@/services/admin-api";
import styles from "./admin.module.css";

/** Dữ liệu của một màn quản trị, tải lại được sau mỗi thao tác. */
export function useAdminData<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState("");
  const { t } = useLocale();
  const reload = useCallback(async () => {
    try {
      setData(await adminRequest<T>(path));
      setFailed("");
    } catch (error) {
      setFailed(error instanceof AdminApiError ? error.message : t("Không kết nối được máy chủ.", "Could not reach the server."));
    }
  }, [path, t]);
  useEffect(() => { void reload(); }, [reload]);
  return { data, failed, reload };
}

/** Chạy một thao tác ghi, giữ biểu mẫu mở khi lỗi. */
export function useAction() {
  const { t } = useLocale();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const run = useCallback(async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      return true;
    } catch (problem) {
      setError(problem instanceof AdminApiError
        ? { code: problem.code, message: problem.message }
        : { code: "network", message: t("Không kết nối được máy chủ. Hãy thử lại.", "Could not reach the server. Try again.") });
      return false;
    } finally {
      setBusy(false);
    }
  }, [t]);
  return { busy, error, run, clear: () => setError(null) };
}

export function Loading({ failed, loaded, onRetry }: { failed: string; loaded: boolean; onRetry: () => void }) {
  const { t } = useLocale();
  if (failed) return <div className={styles.stack}><p role="alert" className={styles.error}>{failed}</p><div><Button variant="secondary" onClick={onRetry}>{t("Thử lại", "Retry")}</Button></div></div>;
  return loaded ? null : <p className="muted" role="status">{t("Đang tải dữ liệu…", "Loading…")}</p>;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className={styles.field}><span>{label}</span>{children}</label>;
}

export const reviewNames: Record<ReviewStatus, [string, string]> = {
  draft: ["Nháp", "Draft"], pending: ["Chờ duyệt", "Pending"], approved: ["Đã duyệt", "Approved"], rejected: ["Từ chối", "Rejected"],
};
export const licenseNames: Record<License, [string, string]> = {
  owned: ["Tự soạn", "Original"], permitted: ["Được phép", "Permission granted"], unknown: ["Chưa rõ", "Unknown"],
};
export const difficultyNames: [string, string][] = [["Dễ", "Easy"], ["Trung bình", "Medium"], ["Khó", "Hard"]];

export function StatusBadge({ status, hidden }: { status: ReviewStatus; hidden: boolean }) {
  const { t } = useLocale();
  return <Badge tone={status === "approved" && !hidden ? "green" : "amber"}>{t(...reviewNames[status])}{hidden && ` · ${t("Đã ẩn", "Hidden")}`}</Badge>;
}

export function useFormatTime() {
  const { language } = useLocale();
  return (value: string) => new Date(value).toLocaleString(language === "en" ? "en-GB" : "vi-VN", { dateStyle: "short", timeStyle: "short" });
}

export function History({ entries }: { entries: HistoryEntry[] }) {
  const { t } = useLocale();
  const formatTime = useFormatTime();
  if (!entries.length) return <p className="muted text-sm">{t("Chưa có lịch sử thay đổi.", "No change history.")}</p>;
  return <details><summary>{t("Lịch sử thay đổi", "Change history")} ({entries.length})</summary><ul className={styles.history}>
    {entries.map((entry, index) => <li key={index}>{formatTime(entry.at)} · {entry.actor ?? "—"} · {entry.action}{entry.note ? ` · ${entry.note}` : ""}</li>)}
  </ul></details>;
}
