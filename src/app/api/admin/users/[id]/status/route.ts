import { userStatusInput } from "@/domain/admin";
import { failure, json, withAdmin } from "@/server/api";
import { getPool } from "@/server/db";
import { setUserStatus } from "@/server/repositories/admin-system";

type Context = { params: Promise<{ id: string }> };
const refusals = {
  not_found: [404, "Không tìm thấy tài khoản."],
  self: [409, "Không thể tự khóa tài khoản của mình."],
  last_admin: [409, "Không thể khóa quản trị viên cuối cùng còn hoạt động."],
  deleted: [409, "Tài khoản đã xóa, không mở khóa được."],
} as const;

export async function PUT(request: Request, { params }: Context) {
  return withAdmin(request, async (adminId) => {
    const parsed = userStatusInput.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return failure(422, "invalid", parsed.error.issues[0]?.message ?? "Yêu cầu không hợp lệ.");
    const result = await setUserStatus(getPool(), adminId, (await params).id, parsed.data.status, parsed.data.reason);
    if (result === "ok") return json({ saved: true });
    return failure(refusals[result][0], result, refusals[result][1]);
  });
}
