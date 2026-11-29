import { z } from "zod";

/** Quy tắc phiên viết dùng chung cho máy chủ và giao diện (UC-LRN-03 đến 06). */
export const AUTOSAVE_MS = 10_000;
/** Bù độ trễ mạng cho lần lưu cuối khi hết giờ. */
export const SAVE_GRACE_SECONDS = 15;
export const MIN_SUBMIT_WORDS = 10;
export const MAX_SUBMISSIONS_PER_HOUR = 10;
export const PRACTICE_MINUTES = [20, 40, 60] as const;
export const EXAM_MINUTES = 40;
export const MAX_ESSAY_CHARS = 40_000;

const essay = z.string().max(MAX_ESSAY_CHARS);
const mode = z.enum(["practice", "exam"]);

export const sessionViewSchema = z.object({
  id: z.string(),
  promptCode: z.string(),
  mode,
  status: z.enum(["active", "paused", "expired"]),
  durationSeconds: z.number(),
  /** Tính ở máy chủ tại thời điểm trả lời. */
  remainingSeconds: z.number(),
  content: z.string(),
  version: z.number(),
  savedAt: z.string().nullable(),
  revisionOf: z.string().nullable(),
});
export type SessionView = z.infer<typeof sessionViewSchema>;

export interface SubmissionView {
  id: string;
  promptCode: string;
  mode: z.infer<typeof mode>;
  content: string;
  durationSeconds: number;
  elapsedSeconds: number;
  submittedAt: string;
  revisionOf: string | null;
}

export const startInput = z.object({
  promptCode: z.string().min(1).max(80),
  mode,
  minutes: z.union([z.literal(20), z.literal(40), z.literal(60)]),
  initialContent: essay.optional(),
  revisionOf: z.string().max(80).optional(),
  replaceSessionId: z.uuid().optional(),
});
export type StartInput = z.infer<typeof startInput>;
export const actionInput = z.object({ action: z.enum(["pause", "resume", "abandon"]) });
export const draftInput = z.object({ content: essay, baseVersion: z.number().int().min(0) });
export const submitInput = draftInput.extend({ idempotencyKey: z.string().min(8).max(100) });
export const pickInput = z.object({
  codes: z.array(z.string().max(80)).min(1).max(1000),
});
