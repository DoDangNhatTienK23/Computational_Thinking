import { visibilityInput } from "@/domain/admin";
import { handleSave } from "@/server/admin-practice-items";
import { failure, json, withAdmin } from "@/server/api";
import { getPool } from "@/server/db";
import { setVisibility } from "@/server/repositories/admin-content";

type Context = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Context) {
  return withAdmin(request, async (adminId) => handleSave(request, adminId, (await params).id));
}

/** Ẩn hoặc hiện. */
export async function PATCH(request: Request, { params }: Context) {
  return withAdmin(request, async (adminId) => {
    const parsed = visibilityInput.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return failure(422, "invalid", "Yêu cầu không hợp lệ.");
    return (await setVisibility(getPool(), adminId, "item", (await params).id, parsed.data.hidden))
      ? json({ saved: true })
      : failure(404, "not_found", "Không tìm thấy bài luyện.");
  });
}
