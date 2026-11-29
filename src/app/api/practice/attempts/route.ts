import { openAttemptInput } from "@/domain/practice";
import { failure, json, withLearner } from "@/server/api";
import { getPool } from "@/server/db";
import { openAttempt } from "@/server/repositories/practice";

export async function POST(request: Request) {
  return withLearner(request, async (userId) => {
    const parsed = openAttemptInput.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return failure(422, "invalid", "Yêu cầu mở bài luyện không hợp lệ.");
    const result = await openAttempt(getPool(), userId, parsed.data);
    if (result.type === "ok") return json({ attempt: result.attempt });
    return result.type === "not_found"
      ? failure(404, "not_found", "Không tìm thấy nhận xét hoặc bài luyện.")
      : failure(409, "unavailable_item", "Bài luyện không còn khả dụng.");
  });
}
