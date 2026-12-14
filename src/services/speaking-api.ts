import type { SpeakingAttemptView } from "@/domain/speaking";

async function call(url: string, init?: RequestInit) {
  const response = await fetch(url, init);
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.error?.message ?? "Request failed");
  return body;
}

export async function fetchSpeakingAttempts(): Promise<SpeakingAttemptView[]> {
  return (await call("/api/speaking")).attempts;
}

export async function fetchSpeakingAttempt(id: string, signal: AbortSignal): Promise<SpeakingAttemptView> {
  return (await call(`/api/speaking/${id}`, { signal })).attempt;
}
export async function sendSpeakingAttempt(form: FormData) {
  return call("/api/speaking", { method: "POST", body: form });
}
export async function removeSpeakingAttempt(id: string) {
  await call(`/api/speaking/${id}`, { method: "DELETE" });
}
