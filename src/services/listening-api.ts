import { z } from "zod";
import {
  listeningDataResponseSchema,
  listeningFullTestAttemptSchema,
  listeningFullTestDraftSchema,
  type ListeningDataResponse,
  type ListeningDraftInput,
  type ListeningFullTestAttempt,
  type ListeningFullTestDraft,
  type SubmitListeningAttemptInput,
} from "../domain/listening";

export class ListeningApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function send(path: string, method = "GET", body?: unknown, keepalive = false) {
  const response = await fetch(path, {
    method,
    keepalive,
    cache: "no-store",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: keepalive ? undefined : AbortSignal.timeout(15000),
  });
  const result = await response.json().catch(() => null);
  if (response.ok && result) return result;
  throw new ListeningApiError(
    result?.error?.code ?? "unavailable",
    result?.error?.message ?? "Máy chủ chưa xử lý được. Hãy thử lại.",
    response.status,
  );
}

/** Tải nháp và lịch sử luyện nghe từ PostgreSQL. Nếu bảng chưa migration, trả persisted: false. */
export async function fetchListeningData(): Promise<ListeningDataResponse> {
  return listeningDataResponseSchema.parse(await send("/api/listening"));
}

const savedDraftResponse = z.object({
  persisted: z.boolean(),
  draft: listeningFullTestDraftSchema,
});

export async function syncListeningDraft(
  testId: string,
  input: ListeningDraftInput,
  keepalive = false,
): Promise<ListeningFullTestDraft> {
  const parsed = savedDraftResponse.parse(
    await send(`/api/listening/drafts/${encodeURIComponent(testId)}`, "PUT", input, keepalive),
  );
  return parsed.draft;
}

export async function deleteRemoteListeningDraft(testId: string): Promise<void> {
  await send(`/api/listening/drafts/${encodeURIComponent(testId)}`, "DELETE");
}

const submittedAttemptResponse = z.object({
  persisted: z.boolean(),
  attempt: listeningFullTestAttemptSchema,
});

export async function postListeningAttempt(
  input: SubmitListeningAttemptInput,
): Promise<ListeningFullTestAttempt> {
  const parsed = submittedAttemptResponse.parse(
    await send("/api/listening/attempts", "POST", input),
  );
  return parsed.attempt;
}
