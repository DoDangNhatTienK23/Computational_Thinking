import { APIError } from "better-auth/api";
import type { createAuth } from "./create-auth";
import { REAUTH_WINDOW_MS } from "./set-password";

export type DeleteCheck = "ok" | "unauthenticated" | "admin" | "password_required" | "wrong_password" | "reauth_required";

/**
 * Xác nhận lại danh tính trước khi xóa hồ sơ (UC-LRN-13): tài khoản có mật khẩu phải nhập mật khẩu,
 * tài khoản chỉ dùng Google phải vừa đăng nhập.
 */
export async function confirmAccountDeletion(
  auth: ReturnType<typeof createAuth>, headers: Headers, password: string | undefined, now = Date.now(),
): Promise<DeleteCheck> {
  const current = await auth.api.getSession({ headers });
  if (!current) return "unauthenticated";
  if ((current.user as { role?: string }).role === "admin") return "admin";
  const accounts = await auth.api.listUserAccounts({ headers });
  if (!accounts.some((account) => account.providerId === "credential"))
    return now - new Date(current.session.createdAt).getTime() > REAUTH_WINDOW_MS ? "reauth_required" : "ok";
  if (!password) return "password_required";
  try {
    await auth.api.verifyPassword({ body: { password }, headers });
  } catch (error) {
    if (error instanceof APIError && error.statusCode === 400) return "wrong_password";
    throw error;
  }
  return "ok";
}
