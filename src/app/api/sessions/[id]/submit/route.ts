import { MIN_SUBMIT_WORDS, submitInput } from "@/domain/writing";
import { failure, json, withLearner } from "@/server/api";
import { getPool } from "@/server/db";
import { submitSession } from "@/server/repositories/writing";

const failures = {
  not_found: [404, "Không tìm thấy phiên viết."],
  already_submitted: [409, "Bài của phiên này đã được nộp."],
  closed: [409, "Phiên viết đã đóng, không nộp được."],
  too_short: [422, `Bài cần ít nhất ${MIN_SUBMIT_WORDS} từ.`],
  rate_limited: [429, "Bạn đã nộp quá nhiều bài trong một giờ. Vui lòng thử lại sau."],
} as const;

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return withLearner(request, async (userId) => {
    const parsed = submitInput.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return failure(422, "invalid", "Bài nộp không hợp lệ hoặc quá dài.");
    const result = await submitSession(getPool(), userId, (await params).id, parsed.data);
    if (result.type === "submitted") return json({ submission: result.submission });
    if (result.type === "conflict")
      return json({ error: { code: "conflict", message: "Bản nháp đã được sửa ở nơi khác." }, session: result.session }, 409);
    const [status, message] = failures[result.type];
    return failure(status, result.type, message);
  });
}
