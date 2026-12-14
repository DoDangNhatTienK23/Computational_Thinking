import "server-only";

function parseUrl(value: string) {
  try { return new URL(value); } catch { return null; }
}

export function speakingPracticeConfig() {
  const remote = process.env.SPEAKING_PRACTICE_URL?.trim();
  const token = process.env.SPEAKING_PRACTICE_TOKEN?.trim();
  if (remote) {
    const url = parseUrl(remote);
    if (!url || url.protocol !== "https:" || url.username || url.password ||
        url.pathname !== "/" || url.search || url.hash || !token) return null;
    return { base: url.origin, token };
  }
  if (process.env.VERCEL === "1" || process.env.SPEAKING_PRACTICE_LOCAL !== "1") return null;
  const url = parseUrl(process.env.SPEAKING_AI_URL || "http://127.0.0.1:8002");
  if (!url || !["http:", "https:"].includes(url.protocol) ||
      !["127.0.0.1", "localhost"].includes(url.hostname)) return null;
  return { base: url.origin, token };
}
