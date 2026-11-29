import { z } from "zod";
import { confirmAccountDeletion } from "@/auth/confirm-delete";
import { getAuth } from "@/auth/server";
import { failure, json, withUser } from "@/server/api";
import { getPool } from "@/server/db";
import { deleteAccountData, loadAccount, profileInput, saveProfile } from "@/server/repositories/account";

export async function GET(request: Request) {
  return withUser(request, async (userId) => {
    const account = await loadAccount(getPool(), userId);
    return account ? json(account) : failure(404, "not_found", "Không tìm thấy hồ sơ.");
  });
}

export async function PUT(request: Request) {
  return withUser(request, async (userId) => {
    const parsed = profileInput.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return failure(422, "invalid_profile", "Hồ sơ không hợp lệ.");
    return await saveProfile(getPool(), userId, parsed.data)
      ? json({ profile: parsed.data })
      : failure(404, "not_found", "Không tìm thấy hồ sơ.");
  });
}

const deletion = z.object({ confirm: z.literal(true), password: z.string().max(128).optional() });
const refusals = {
  unauthenticated: [401, "Vui lòng đăng nhập."],
  admin: [403, "Tài khoản quản trị không tự xóa được."],
  password_required: [422, "Hãy nhập mật khẩu để xác nhận."],
  wrong_password: [403, "Mật khẩu không đúng."],
  reauth_required: [403, "Hãy đăng xuất, đăng nhập lại bằng Google rồi xóa hồ sơ trong vòng 10 phút."],
} as const;

export async function DELETE(request: Request) {
  return withUser(request, async (userId) => {
    const parsed = deletion.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return failure(422, "invalid", "Yêu cầu xóa hồ sơ chưa được xác nhận.");
    const check = await confirmAccountDeletion(getAuth(), request.headers, parsed.data.password);
    if (check !== "ok") return failure(refusals[check][0], check, refusals[check][1]);
    return (await deleteAccountData(getPool(), userId))
      ? json({ deleted: true })
      : failure(403, "admin", refusals.admin[1]);
  });
}
