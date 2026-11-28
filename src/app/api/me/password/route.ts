import { z } from "zod";
import { getAuth } from "@/auth/server";
import { setFirstPassword } from "@/auth/set-password";
import { failure, json, withUser } from "@/server/api";

const input = z.object({ newPassword: z.string().min(8).max(128) });
const failures = {
  unauthenticated: [401, "Vui lòng đăng nhập."],
  reauth_required: [403, "Hãy đăng xuất, đăng nhập lại bằng Google rồi đặt mật khẩu trong vòng 10 phút."],
  already_set: [409, "Tài khoản đã có mật khẩu."],
  invalid: [422, "Mật khẩu cần từ 8 đến 128 ký tự."],
} as const;

/** Đổi mật khẩu đã có dùng /api/auth/change-password của Better Auth. */
export async function POST(request: Request) {
  return withUser(request, async () => {
    const parsed = input.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return failure(422, "invalid", failures.invalid[1]);
    const result = await setFirstPassword(getAuth(), request.headers, parsed.data.newPassword);
    return result === "ok" ? json({ saved: true }) : failure(failures[result][0], result, failures[result][1]);
  });
}
