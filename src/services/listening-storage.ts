import { z } from "zod";
import {
  listeningAttemptSchema,
  listeningDraftSchema,
  listeningFullTestAttemptSchema,
  listeningFullTestDraftSchema,
  type ListeningAttempt,
  type ListeningDraft,
  type ListeningFullTestAttempt,
  type ListeningFullTestDraft,
} from "@/domain/listening";

const MAX_STORED_ATTEMPTS = 50;

/** Lưu nháp và lịch sử luyện nghe theo từng tài khoản trong trình duyệt (không đụng CSDL). */
const key = (userId: string, name: string) =>
  `bandcraft.listening.v1.${encodeURIComponent(userId)}.${name}`;

function readRaw(name: string): unknown {
  if (typeof window === "undefined") return null;
  try {
    const value = window.localStorage.getItem(name);
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

function writeRaw(name: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    if (value === null) window.localStorage.removeItem(name);
    else window.localStorage.setItem(name, JSON.stringify(value));
  } catch {
    /* Trình duyệt chặn hoặc đầy bộ nhớ lưu trữ. */
  }
}

export function readListeningAttempts(userId: string): ListeningAttempt[] {
  const parsed = z.array(listeningAttemptSchema).safeParse(readRaw(key(userId, "attempts")));
  return parsed.success ? parsed.data : [];
}

export function saveListeningAttempt(userId: string, attempt: ListeningAttempt): ListeningAttempt[] {
  const current = readListeningAttempts(userId).filter((item) => item.id !== attempt.id);
  const next = [attempt, ...current].slice(0, MAX_STORED_ATTEMPTS);
  writeRaw(key(userId, "attempts"), next);
  return next;
}

export function readListeningDraft(userId: string, exerciseId: string): ListeningDraft | null {
  const parsed = listeningDraftSchema.safeParse(readRaw(key(userId, `draft.${exerciseId}`)));
  return parsed.success ? parsed.data : null;
}

export function writeListeningDraft(userId: string, exerciseId: string, draft: ListeningDraft) {
  writeRaw(key(userId, `draft.${exerciseId}`), draft);
}

export function clearListeningDraft(userId: string, exerciseId: string) {
  writeRaw(key(userId, `draft.${exerciseId}`), null);
}

export function readFullTestDraft(userId: string, testId: string): ListeningFullTestDraft | null {
  const parsed = listeningFullTestDraftSchema.safeParse(
    readRaw(key(userId, `fullTestDraft.${testId}`)),
  );
  return parsed.success ? parsed.data : null;
}

export function writeFullTestDraft(
  userId: string,
  testId: string,
  draft: ListeningFullTestDraft,
) {
  writeRaw(key(userId, `fullTestDraft.${testId}`), draft);
}

export function clearFullTestDraft(userId: string, testId: string) {
  writeRaw(key(userId, `fullTestDraft.${testId}`), null);
}

export function readFullTestAttempts(userId: string): ListeningFullTestAttempt[] {
  const parsed = z
    .array(listeningFullTestAttemptSchema)
    .safeParse(readRaw(key(userId, "fullTestAttempts")));
  return parsed.success ? parsed.data : [];
}

export function saveFullTestAttempt(
  userId: string,
  attempt: ListeningFullTestAttempt,
): ListeningFullTestAttempt[] {
  const current = readFullTestAttempts(userId).filter((item) => item.id !== attempt.id);
  const next = [attempt, ...current].slice(0, MAX_STORED_ATTEMPTS);
  writeRaw(key(userId, "fullTestAttempts"), next);
  return next;
}
