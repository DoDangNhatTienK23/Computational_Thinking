import { itemInput } from "@/domain/admin";
import { failure, json } from "@/server/api";
import { getPool } from "@/server/db";
import { saveItem } from "@/server/repositories/admin-content";

/** Dùng chung cho thêm mới (id = null) và sửa. */
export async function handleSave(request: Request, adminId: string, id: string | null) {
  const parsed = itemInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path.join(".");
    return failure(422, "invalid", `Dữ liệu bài luyện không hợp lệ${field ? ` (kiểm tra mục ${field})` : ""}.`);
  }
  const result = await saveItem(getPool(), adminId, id, parsed.data);
  if (result.type === "saved") return json({ id: result.id }, id ? 200 : 201);
  if (result.type === "duplicate")
    return failure(409, "duplicate", `Nội dung gần trùng với: ${result.titles.join(", ")}.`);
  if (result.type === "invalid_skill") return failure(422, "invalid_skill", "Kỹ năng không tồn tại.");
  return failure(404, "not_found", "Không tìm thấy bài luyện.");
}
