import { reviewInput } from "@/domain/admin";
import { failure, json, withAdmin } from "@/server/api";
import { getPool } from "@/server/db";
import { reviewContent } from "@/server/repositories/admin-content";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  return withAdmin(request, async (adminId) => {
    const parsed = reviewInput.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return failure(422, "invalid", "Quyết định duyệt không hợp lệ.");
    const result = await reviewContent(getPool(), adminId, "item", (await params).id, parsed.data);
    if (result.type === "ok") return json({ saved: true });
    if (result.type === "invalid") return failure(422, "invalid_review", result.message);
    return result.type === "changed"
      ? failure(409, "changed", "Nội dung này vừa được sửa hoặc duyệt. Hãy tải lại rồi xem.")
      : failure(404, "not_found", "Không tìm thấy bài luyện.");
  });
}
