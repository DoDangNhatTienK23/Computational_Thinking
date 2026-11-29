import { z } from "zod";
import {
  attemptSchema, practiceDataSchema,
  type Attempt, type AttemptActionInput, type OpenAttemptInput, type PracticeData,
} from "../domain/practice";
import { roadmapSchema, type Roadmap } from "../domain/roadmap";

export class PracticeApiError extends Error {
  constructor(readonly code: string, message: string, readonly status: number) { super(message); }
}

async function send(path: string, method = "GET", body?: unknown, keepalive = false) {
  const response = await fetch(path, {
    method,
    keepalive,
    cache: "no-store",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: keepalive ? undefined : AbortSignal.timeout(30000),
  });
  const result = await response.json().catch(() => null);
  if (response.ok && result) return result;
  throw new PracticeApiError(
    result?.error?.code ?? "unavailable",
    result?.error?.message ?? "Máy chủ chưa xử lý được. Hãy thử lại.",
    response.status,
  );
}

export async function fetchPractice(): Promise<PracticeData> {
  return practiceDataSchema.parse(await send("/api/practice"));
}
export async function requestAttempt(input: OpenAttemptInput): Promise<Attempt> {
  return attemptSchema.parse((await send("/api/practice/attempts", "POST", input)).attempt);
}
const updated = z.object({ attempt: attemptSchema, replacement: attemptSchema.nullable() });
export async function sendAttempt(id: string, input: AttemptActionInput, keepalive = false) {
  return updated.parse(await send(`/api/practice/attempts/${encodeURIComponent(id)}`, "PATCH", input, keepalive));
}
export async function fetchRoadmap(week = "current"): Promise<Roadmap> {
  return roadmapSchema.parse(await send(`/api/roadmap/${week}`));
}
export async function refreshRoadmap(submissionId?: string): Promise<Roadmap> {
  return roadmapSchema.parse(await send("/api/roadmap/current", "POST", { submissionId }));
}
