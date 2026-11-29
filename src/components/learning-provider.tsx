"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { sampleSubmissions } from "@/data/seed";
import type { Profile, Submission } from "@/domain/models";
import type { Attempt, AttemptActionInput, OpenAttemptInput, PracticeData } from "@/domain/practice";
import { gradedSubmissions } from "@/domain/submissions";
import { sendBookmark, sendProfile } from "@/services/account-api";
import { fetchPractice, requestAttempt, sendAttempt } from "@/services/practice-api";
import type { AccountData } from "@/server/repositories/account";
import { rememberLanguage } from "@/domain/language";
import { LanguageContext } from "./locale";
import { useSubmissions } from "./submissions-provider";

interface LearningContextValue extends PracticeData {
  profile: Profile;
  bookmarks: string[];
  /** Bài đã chấm của tài khoản, kèm các báo cáo minh họa. */
  submissions: Submission[];
  /** Lỗi khi ghi đề đã lưu lên máy chủ. */
  syncError: string | null;
  saveProfile: (profile: Profile) => Promise<boolean>;
  toggleBookmark: (promptId: string) => Promise<void>;
  markViewed: (submissionId: string) => void;
  refreshPractice: () => Promise<void>;
  openPractice: (input: OpenAttemptInput) => Promise<Attempt>;
  savePractice: (id: string, input: AttemptActionInput, keepalive?: boolean) => Promise<{ attempt: Attempt; replacement: Attempt | null }>;
}
const LearningContext = createContext<LearningContextValue | null>(null);

export function LearningProvider({ children, account, practice: initial }: {
  children: ReactNode;
  account: AccountData;
  practice: PracticeData;
}) {
  const { records } = useSubmissions();
  const [profile, setProfile] = useState(account.profile);
  const [bookmarks, setBookmarks] = useState(account.bookmarks);
  const [practice, setPractice] = useState(initial);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [samples] = useState(sampleSubmissions);
  const saved = useRef(account.bookmarks);
  const bookmarkQueue = useRef(Promise.resolve());
  const submissions = useMemo(() => [...gradedSubmissions(records), ...samples], [records, samples]);

  // Trang đăng nhập sau khi đăng xuất vẫn dùng ngôn ngữ này.
  useEffect(() => rememberLanguage(profile.language), [profile.language]);

  const refreshPractice = useCallback(async () => setPractice(await fetchPractice()), []);
  // Có báo cáo mới hoặc bài bị xóa: tải lại gợi ý bài luyện và mức kỹ năng.
  const reports = records.filter((item) => item.report).map((item) => item.id).sort().join();
  const loaded = useRef(reports);
  useEffect(() => {
    if (loaded.current === reports) return;
    loaded.current = reports;
    void refreshPractice().catch(() => { /* Trang bài luyện sẽ tải lại khi mở. */ });
  }, [reports, refreshPractice]);

  const put = useCallback((attempt: Attempt) => setPractice((data) => ({
    ...data,
    attempts: data.attempts.some((item) => item.id === attempt.id)
      ? data.attempts.map((item) => item.id === attempt.id ? attempt : item)
      : [attempt, ...data.attempts],
  })), []);
  const openPractice = useCallback(async (input: OpenAttemptInput) => {
    const attempt = await requestAttempt(input);
    put(attempt);
    return attempt;
  }, [put]);
  const savePractice = useCallback(async (id: string, input: AttemptActionInput, keepalive = false) => {
    const result = await sendAttempt(id, input, keepalive);
    put(result.attempt);
    if (result.replacement) put(result.replacement);
    // Mức kỹ năng đổi khi hoàn thành.
    if (input.action === "complete") void refreshPractice().catch(() => {});
    return result;
  }, [put, refreshPractice]);
  const markViewed = useCallback((id: string) => setPractice((data) =>
    data.viewed.includes(id) ? data : { ...data, viewed: [...data.viewed, id] }), []);

  const saveProfile = useCallback(async (next: Profile) => {
    try {
      setProfile(await sendProfile(next));
      return true;
    } catch {
      return false;
    }
  }, []);
  const toggleBookmark = useCallback((promptId: string) => {
    const apply = (keep: boolean) => {
      saved.current = keep
        ? [...saved.current.filter((id) => id !== promptId), promptId]
        : saved.current.filter((id) => id !== promptId);
      setBookmarks(saved.current);
    };
    const wanted = !saved.current.includes(promptId);
    apply(wanted); // hiện ngay, hoàn lại nếu máy chủ từ chối
    // Gửi lần lượt để bấm nhanh nhiều lần vẫn đúng thứ tự.
    bookmarkQueue.current = bookmarkQueue.current.then(async () => {
      try {
        await sendBookmark(promptId, wanted);
        setSyncError(null);
      } catch {
        apply(!wanted);
        setSyncError(profile.language === "en"
          ? "Your saved prompts could not be updated. Check your connection and try again."
          : "Chưa cập nhật được đề đã lưu. Hãy kiểm tra kết nối và thử lại.");
      }
    });
    return bookmarkQueue.current;
  }, [profile.language]);

  return (
    <LearningContext.Provider value={{
      ...practice, profile, bookmarks, submissions, syncError,
      saveProfile, toggleBookmark, markViewed, refreshPractice, openPractice, savePractice,
    }}>
      <LanguageContext.Provider value={profile.language}>{children}</LanguageContext.Provider>
    </LearningContext.Provider>
  );
}
export function useLearning() {
  const context = useContext(LearningContext);
  if (!context) throw new Error("LearningProvider is required");
  return context;
}
