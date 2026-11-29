import { MAX_NOTE_CHARS, ratingInput } from "@/domain/submissions";
import { failure, json, withLearner } from "@/server/api";
import { getPool } from "@/server/db";
import { rateFeedback } from "@/server/repositories/submissions";

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return withLearner(request, async (userId) => {
    const parsed = ratingInput.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return failure(422, "invalid", `Đánh giá không hợp lệ. Ghi chú tối đa ${MAX_NOTE_CHARS} ký tự.`);
    const rating = await rateFeedback(getPool(), userId, (await params).id, parsed.data);
    return rating ? json({ rating }) : failure(404, "not_found", "Không tìm thấy nhận xét.");
  });
}
