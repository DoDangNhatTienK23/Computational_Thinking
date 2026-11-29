"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { isPending, STATUS_POLL_MS, type RatingInput, type SubmissionRecord } from "@/domain/submissions";
import {
  SubmissionApiError, fetchSubmission, fetchSubmissions, removeSubmission, requestReassessment, sendRating,
} from "@/services/submissions-api";

interface SubmissionsContextValue {
  /** Mọi bài đã nộp của tài khoản, mới nhất trước. */
  records: SubmissionRecord[];
  /** Tải lại một bài; bài đã bị xóa thì bỏ khỏi danh sách. */
  open: (id: string) => Promise<void>;
  reassess: (id: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
  rate: (submissionId: string, feedbackId: string, input: RatingInput) => Promise<void>;
}
const SubmissionsContext = createContext<SubmissionsContextValue | null>(null);

export function SubmissionsProvider({ initial, children }: { initial: SubmissionRecord[]; children: ReactNode }) {
  const [records, setRecords] = useState(initial);
  const current = useRef(records);
  current.current = records;
  /** Bài vừa xóa: bỏ qua phản hồi đến muộn để bài không hiện lại. */
  const removed = useRef(new Set<string>());

  const put = useCallback((record: SubmissionRecord) => {
    if (removed.current.has(record.id)) return;
    setRecords((list) => list.some((item) => item.id === record.id)
      ? list.map((item) => item.id === record.id ? record : item)
      : [record, ...list].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)));
  }, []);
  const drop = useCallback((id: string) => {
    removed.current.add(id);
    setRecords((list) => list.filter((item) => item.id !== id));
  }, []);
  const refresh = useCallback(async () => {
    const list = await fetchSubmissions();
    setRecords(list.filter((item) => !removed.current.has(item.id)));
  }, []);
  const open = useCallback(async (id: string) => {
    try {
      put(await fetchSubmission(id));
    } catch (error) {
      if (error instanceof SubmissionApiError && error.status === 404) drop(id);
      else throw error;
    }
  }, [put, drop]);

  // Hỏi lại trạng thái các bài đang chờ chấm khi tab đang hiển thị.
  const waiting = records.some(isPending);
  useEffect(() => {
    if (!waiting) return;
    let busy = false;
    const poll = async () => {
      if (busy || document.visibilityState !== "visible") return;
      busy = true;
      // Nhiều bài đang chờ thì tải cả danh sách một lần, để bài cũ (được chấm trước) không bị bỏ sót.
      const pending = current.current.filter(isPending);
      // Lỗi mạng tạm thời: giữ trạng thái cũ và hỏi lại ở chu kỳ sau.
      await (pending.length === 1 ? open(pending[0].id) : refresh()).catch(() => {});
      busy = false;
    };
    void poll();
    const timer = setInterval(() => void poll(), STATUS_POLL_MS);
    return () => clearInterval(timer);
  }, [waiting, open, refresh]);

  const reassess = useCallback(async (id: string) => put(await requestReassessment(id)), [put]);
  const remove = useCallback(async (id: string) => {
    try {
      await removeSubmission(id);
    } catch (error) {
      if (!(error instanceof SubmissionApiError) || error.status !== 404) throw error;
    }
    drop(id);
  }, [drop]);
  const rate = useCallback(async (submissionId: string, feedbackId: string, input: RatingInput) => {
    const rating = await sendRating(feedbackId, input);
    setRecords((list) => list.map((item) => item.id === submissionId && item.report
      ? { ...item, report: { ...item.report, ratings: { ...item.report.ratings, [feedbackId]: rating } } }
      : item));
  }, []);

  return (
    <SubmissionsContext.Provider value={{ records, open, reassess, remove, rate }}>
      {children}
    </SubmissionsContext.Provider>
  );
}

export function useSubmissions() {
  const context = useContext(SubmissionsContext);
  if (!context) throw new Error("SubmissionsProvider is required");
  return context;
}
