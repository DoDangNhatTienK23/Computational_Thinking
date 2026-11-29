"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import type { SessionView } from "@/domain/writing";

interface OpenSession {
  userId: string;
  /** Phiên viết còn dang dở trên máy chủ. */
  session: SessionView | null;
  /** Thời điểm trình duyệt nhận số giây còn lại, để đếm ngược mà không dựa vào giờ máy. */
  receivedAt: number;
  setSession: (session: SessionView | null) => void;
  /** Cập nhật sau khi lưu; bỏ qua nếu phiên đó không còn là phiên đang mở. */
  refreshSession: (session: SessionView) => void;
}
const WritingContext = createContext<OpenSession | null>(null);

export function WritingSessionProvider({ userId, initial, children }: { userId: string; initial: SessionView | null; children: ReactNode }) {
  const [value, setValue] = useState(() => ({ session: initial, receivedAt: Date.now() }));
  const setSession = useCallback((session: SessionView | null) => setValue({ session, receivedAt: Date.now() }), []);
  const refreshSession = useCallback((session: SessionView) => setValue((current) =>
    current.session?.id === session.id ? { session, receivedAt: Date.now() } : current), []);
  return <WritingContext.Provider value={{ userId, ...value, setSession, refreshSession }}>{children}</WritingContext.Provider>;
}
export function useWritingSession() {
  const context = useContext(WritingContext);
  if (!context) throw new Error("WritingSessionProvider is required");
  return context;
}
