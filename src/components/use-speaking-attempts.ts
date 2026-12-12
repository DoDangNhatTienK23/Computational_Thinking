"use client";

import { useCallback, useEffect, useState } from "react";
import type { SpeakingAttemptView } from "@/domain/speaking";
import { fetchSpeakingAttempts } from "@/services/speaking-api";

const POLL_MS = 4000;

/** Lịch sử bản ghi của học viên; tự hỏi lại khi còn bản ghi đang chờ chấm. Lỗi mạng thì giữ danh sách cũ. */
export function useSpeakingAttempts() {
  const [attempts, setAttempts] = useState<SpeakingAttemptView[]>([]);
  const [loaded, setLoaded] = useState(false);
  const load = useCallback(async () => {
    try {
      setAttempts(await fetchSpeakingAttempts());
    } catch { /* Lần hỏi sau sẽ thử lại. */ }
    setLoaded(true);
  }, []);
  useEffect(() => { void load(); }, [load]);
  const pending = attempts.some((item) => item.status === "queued" || item.status === "running");
  useEffect(() => {
    if (!pending) return;
    const timer = setInterval(() => void load(), POLL_MS);
    return () => clearInterval(timer);
  }, [pending, load]);
  return { attempts, setAttempts, loaded };
}
