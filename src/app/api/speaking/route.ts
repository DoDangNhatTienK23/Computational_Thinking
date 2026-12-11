import { speakingPrompt } from "@/data/speaking-prompts";
import { baseMime, uploadMessages, uploadProblem } from "@/domain/speaking";
import { failure, json, withLearner } from "@/server/api";
import { getPool } from "@/server/db";
import { createAttempt, listAttempts } from "@/server/repositories/speaking";

export async function GET(request: Request) {
  return withLearner(request, async (userId) => json({ attempts: await listAttempts(getPool(), userId) }));
}

export async function POST(request: Request) {
  return withLearner(request, async (userId) => {
    const form = await request.formData().catch(() => null);
    const audio = form?.get("audio");
    const promptCode = form?.get("promptCode");
    const key = form?.get("idempotencyKey");
    const seconds = Number(form?.get("seconds"));
    const part = Number(form?.get("part") ?? 2);
    if (!(audio instanceof Blob) || typeof promptCode !== "string" || typeof key !== "string" || key.length < 8 || key.length > 100)
      return failure(422, "invalid", "Thông tin bản ghi không hợp lệ.");
    if (!speakingPrompt(promptCode)) return failure(404, "prompt_unavailable", "Đề này không còn trong danh sách.");
    const problem = uploadProblem({ mime: audio.type, bytes: audio.size, seconds, part });
    if (problem) return failure(422, `invalid_${problem}`, uploadMessages[problem]);
    const result = await createAttempt(getPool(), userId, {
      promptCode, part, idempotencyKey: key, mime: baseMime(audio.type), seconds,
      data: Buffer.from(await audio.arrayBuffer()),
    });
    if (result.type === "rate_limited") return failure(429, "rate_limited", "Bạn nộp quá nhiều bản ghi. Hãy thử lại sau.");
    if (result.type === "storage_full") return failure(409, "storage_full", "Bạn đã lưu đủ số bản ghi. Hãy xóa bớt bản cũ.");
    return json({ attempt: result.attempt }, result.type === "created" ? 201 : 200);
  });
}
