import { APIError } from "better-auth/api";
import type { createAuth } from "./create-auth";

/** Phiên phải mới đăng nhập trong khoảng này mới được đặt mật khẩu lần đầu. */
export const REAUTH_WINDOW_MS = 10 * 60 * 1000;

export type SetPasswordResult = "ok" | "unauthenticated" | "reauth_required" | "already_set" | "invalid";

/** Đặt mật khẩu đầu tiên cho tài khoản chỉ đăng nhập bằng Google (UC-LRN-02 AF-03). */
export async function setFirstPassword(
  auth: ReturnType<typeof createAuth>, headers: Headers, newPassword: string, now = Date.now(),
): Promise<SetPasswordResult> {
  const current = await auth.api.getSession({ headers });
  if (!current) return "unauthenticated";
  if (now - new Date(current.session.createdAt).getTime() > REAUTH_WINDOW_MS) return "reauth_required";
  const accounts = await auth.api.listUserAccounts({ headers });
  if (accounts.some((account) => account.providerId === "credential")) return "already_set";
  try {
    await auth.api.setPassword({ body: { newPassword }, headers });
  } catch (error) {
    if (error instanceof APIError && error.statusCode === 400) return "invalid";
    throw error;
  }
  await auth.api.revokeOtherSessions({ headers });
  return "ok";
}
