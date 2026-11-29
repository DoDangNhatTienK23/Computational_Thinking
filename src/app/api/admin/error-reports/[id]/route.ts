import { reportInput } from "@/domain/admin";
import { failure, json, withAdmin } from "@/server/api";
import { getPool } from "@/server/db";
import { updateErrorReport } from "@/server/repositories/admin-system";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Context) {
  return withAdmin(request, async (adminId) => {
    const parsed = reportInput.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return failure(422, "invalid", "Trạng thái hoặc ghi chú không hợp lệ.");
    return (await updateErrorReport(getPool(), adminId, (await params).id, parsed.data.status, parsed.data.note))
      ? json({ saved: true })
      : failure(404, "not_found", "Không tìm thấy báo lỗi.");
  });
}
