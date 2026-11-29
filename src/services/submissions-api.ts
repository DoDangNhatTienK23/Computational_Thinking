import { z } from "zod";
import { feedbackRatingSchema, submissionRecordSchema, type FeedbackRating, type RatingInput, type SubmissionRecord } from "../domain/submissions";

export class SubmissionApiError extends Error {
  constructor(readonly code: string, message: string, readonly status: number) { super(message); }
}

async function send(path: string, method = "GET", body?: unknown) {
  const response = await fetch(path, {
    method,
    cache: "no-store",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });
  const result = await response.json().catch(() => null);
  if (response.ok && result) return result;
  throw new SubmissionApiError(
    result?.error?.code ?? "unavailable",
    result?.error?.message ?? "Máy chủ chưa xử lý được. Hãy thử lại.",
    response.status,
  );
}

const path = (id: string) => `/api/submissions/${encodeURIComponent(id)}`;

export async function fetchSubmissions(): Promise<SubmissionRecord[]> {
  return z.array(submissionRecordSchema).parse((await send("/api/submissions")).submissions);
}
export async function fetchSubmission(id: string): Promise<SubmissionRecord> {
  return submissionRecordSchema.parse((await send(path(id))).submission);
}
export async function requestReassessment(id: string): Promise<SubmissionRecord> {
  return submissionRecordSchema.parse((await send(`${path(id)}/reassess`, "POST")).submission);
}
export async function removeSubmission(id: string): Promise<void> {
  await send(path(id), "DELETE");
}
export async function sendRating(feedbackId: string, input: RatingInput): Promise<FeedbackRating> {
  const result = await send(`/api/feedback/${encodeURIComponent(feedbackId)}/rating`, "PUT", input);
  return feedbackRatingSchema.parse(result.rating);
}
