import { startInput } from "@/domain/writing";
import { failure, json, withLearner } from "@/server/api";
import { getPool } from "@/server/db";
import { startSession } from "@/server/repositories/writing";

export async function POST(request: Request) {
  return withLearner(request, async (userId) => {
    const parsed = startInput.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return failure(422, "invalid", "Thông tin phiên viết không hợp lệ.");
    const result = await startSession(getPool(), userId, parsed.data);
    if (result.type === "prompt_unavailable") return failure(404, "prompt_unavailable", "Đề này không còn trong thư viện.");
    if (result.type === "session_open")
      return json({ error: { code: "session_open", message: "Bạn đang có một bài viết dở." }, session: result.session }, 409);
    return json({ session: result.session }, 201);
  });
}
