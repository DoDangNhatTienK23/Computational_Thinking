import { draftInput } from "@/domain/writing";
import { failure, json, withLearner } from "@/server/api";
import { getPool } from "@/server/db";
import { saveDraft } from "@/server/repositories/writing";

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return withLearner(request, async (userId) => {
    const parsed = draftInput.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return failure(422, "invalid", "Bản nháp không hợp lệ hoặc quá dài.");
    const result = await saveDraft(getPool(), userId, (await params).id, parsed.data.content, parsed.data.baseVersion);
    if (result.type === "not_found") return failure(404, "not_found", "Không tìm thấy phiên viết.");
    if (result.type === "closed") return failure(409, "closed", "Phiên viết đã đóng, không lưu thêm được.");
    if (result.type === "conflict")
      return json({ error: { code: "conflict", message: "Bản nháp đã được sửa ở nơi khác." }, session: result.session }, 409);
    return json({ session: result.session });
  });
}
