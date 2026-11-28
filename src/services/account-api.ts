import type { Profile } from "../server/repositories/account";

async function send(path: string, init: RequestInit) {
  const response = await fetch(path, { ...init, signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`Request failed (${response.status})`);
  return response.json();
}

export async function sendProfile(profile: Profile): Promise<Profile> {
  const body = await send("/api/me", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(profile),
  });
  return body.profile;
}

export async function sendBookmark(code: string, saved: boolean): Promise<void> {
  await send(`/api/prompts/${encodeURIComponent(code)}/bookmark`, { method: saved ? "PUT" : "DELETE" });
}
