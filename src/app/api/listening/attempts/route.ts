import { submitListeningAttemptInputSchema } from "@/domain/listening";
import { failure, json, withLearner } from "@/server/api";
import { getPool } from "@/server/db";
import { submitListeningAttempt } from "@/server/repositories/listening";

export async function POST(request: Request) {
  return withLearner(request, async (userId) => {
    const parsed = submitListeningAttemptInputSchema.safeParse(
      await request.json().catch(() => null),
    );
    if (!parsed.success) {
      return failure(422, "invalid", "Dữ liệu nộp bài nghe không hợp lệ.");
    }
    const result = await submitListeningAttempt(getPool(), userId, parsed.data);
    if (result.type === "ok") return json({ persisted: true, attempt: result.attempt });
    if (result.type === "not_found") return failure(404, "not_found", "Không tìm thấy bài nghe.");
    return failure(
      503,
      "listening_tables_missing",
      "Cơ sở dữ liệu chưa chạy migration cho phần luyện nghe.",
    );
  });
}
