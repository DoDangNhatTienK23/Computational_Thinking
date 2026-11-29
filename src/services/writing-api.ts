import { sessionViewSchema, type SessionView, type StartInput, type SubmissionView } from "../domain/writing";

export class WritingApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
    /** Phiên trên máy chủ, khi lỗi là do trạng thái ở máy chủ khác với trình duyệt. */
    readonly session?: SessionView,
  ) {
    super(message);
  }
}

async function send(path: string, method: string, body?: unknown, keepalive = false) {
  const response = await fetch(path, {
    method,
    keepalive,
    cache: "no-store",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: keepalive ? undefined : AbortSignal.timeout(20000),
  });
  const result = await response.json().catch(() => null);
  if (response.ok && result) return result;
  const session = sessionViewSchema.safeParse(result?.session);
  throw new WritingApiError(
    result?.error?.code ?? "unavailable",
    result?.error?.message ?? "Máy chủ chưa xử lý được. Hãy thử lại.",
    response.status,
    session.success ? session.data : undefined,
  );
}

const view = (value: unknown): SessionView | null => (value === null ? null : sessionViewSchema.parse(value));

export async function fetchOpenSession(): Promise<SessionView | null> {
  return view((await send("/api/sessions/active", "GET")).session);
}
export async function createSession(input: StartInput): Promise<SessionView> {
  return sessionViewSchema.parse((await send("/api/sessions", "POST", input)).session);
}
export async function updateSession(id: string, action: "pause" | "resume" | "abandon"): Promise<SessionView | null> {
  return view((await send(`/api/sessions/${id}`, "PATCH", { action })).session);
}
export async function sendDraft(id: string, content: string, baseVersion: number): Promise<SessionView> {
  // keepalive cho phép lần lưu cuối đi tiếp khi rời trang; trình duyệt giới hạn khoảng 64 KB.
  const keepalive = new TextEncoder().encode(content).length < 60000;
  return sessionViewSchema.parse((await send(`/api/sessions/${id}/draft`, "PUT", { content, baseVersion }, keepalive)).session);
}
export async function sendSubmission(
  id: string, input: { content: string; baseVersion: number; idempotencyKey: string },
): Promise<SubmissionView> {
  return (await send(`/api/sessions/${id}/submit`, "POST", input)).submission;
}
export async function requestRandomPrompt(codes: string[]): Promise<{ code: string; repeated: boolean }> {
  return send("/api/prompts/pick", "POST", { codes });
}
