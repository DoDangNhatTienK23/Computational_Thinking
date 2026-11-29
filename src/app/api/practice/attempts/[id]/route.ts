import { MIN_PRACTICE_WORDS, attemptActionInput } from "@/domain/practice";
import { failure, json, withLearner } from "@/server/api";
import { getPool } from "@/server/db";
import { updateAttempt } from "@/server/repositories/practice";

const failures = {
  not_found: [404, "Không tìm thấy bài luyện."],
  unavailable: [409, "Bài luyện không còn khả dụng."],
  closed: [409, "Lần làm này đã hoàn thành. Chọn “Luyện lại” để làm lần mới."],
  incomplete: [422, `Cần ít nhất ${MIN_PRACTICE_WORDS} từ và đánh dấu đủ ba mục rà soát.`],
} as const;

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return withLearner(request, async (userId) => {
    const parsed = attemptActionInput.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return failure(422, "invalid", "Câu trả lời không hợp lệ hoặc quá dài.");
    const result = await updateAttempt(getPool(), userId, (await params).id, parsed.data);
    if (result.type === "ok") return json({ attempt: result.attempt, replacement: result.replacement });
    const [status, message] = failures[result.type];
    return failure(status, result.type === "unavailable" ? "unavailable_item" : result.type, message);
  });
}
