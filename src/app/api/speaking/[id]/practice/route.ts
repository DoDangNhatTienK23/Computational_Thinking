import { failure, withLearner } from "@/server/api";
import { getPool } from "@/server/db";
import { speakingPronunciation } from "@/domain/speaking-result";
import { viewAttempt } from "@/server/repositories/speaking";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  return withLearner(request, async (userId) => {
    if (process.env.SPEAKING_PRACTICE_LOCAL !== "1")
      return failure(404, "not_found", "Không tìm thấy bản ghi.");
    const size = Number(request.headers.get("content-length"));
    if (!Number.isSafeInteger(size) || size <= 0 || size > 2 * 1024 * 1024)
      return failure(413, "audio_too_large", "Bản ghi vượt quá dung lượng cho phép.");
    const attempt = await viewAttempt(getPool(), userId, (await params).id);
    if (attempt?.status !== "succeeded") return failure(404, "not_found", "Không tìm thấy bản ghi.");
    const form = await request.formData().catch(() => null);
    if (!form) return failure(400, "invalid_form", "Yêu cầu luyện tập không hợp lệ.");
    const segment = speakingPronunciation(attempt.result).find((item) => item.id === Number(form.get("segmentId")));
    if (!segment?.words.some((word) => word.status !== "unscored"))
      return failure(422, "invalid_reference", "Chọn một đoạn có kết quả phát âm.");
    const text = form.get("text") ?? segment.text;
    const audio = form.get("audio");
    if (typeof text !== "string" || !text.trim() || text.length > 240 ||
      (audio !== null && (!(audio instanceof File) || audio.size === 0)))
      return failure(422, "invalid_reference", "Yêu cầu luyện tập không hợp lệ.");

    const body = new FormData();
    body.set("text", text);
    if (audio instanceof File) body.set("audio", audio);
    const base = (process.env.SPEAKING_AI_URL || "http://127.0.0.1:8002").replace(/\/+$/, "");
    const url = new URL(base);
    if (!["127.0.0.1", "localhost"].includes(url.hostname))
      return failure(503, "unavailable", "Máy chủ chưa xử lý được. Hãy thử lại.");
    const response = await fetch(`${base}/api/speaking/part2/practice/${audio ? "score" : "reference"}`, {
      method: "POST", body, signal: AbortSignal.timeout(45_000),
    });
    if (!response.ok) {
      const detail = await response.json().catch(() => null);
      return failure(response.status, detail?.code ?? "unavailable",
        detail?.message ?? "Máy chủ chưa xử lý được. Hãy thử lại.");
    }
    return new Response(response.body, {
      headers: { "Content-Type": response.headers.get("Content-Type") ?? "application/octet-stream", "Cache-Control": "private, no-store" },
    });
  });
}
