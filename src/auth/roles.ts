/** Quyền quản trị chỉ có khi vai trò là admin và tài khoản còn hoạt động. */
export function isAdmin(user: { role?: unknown; status?: unknown } | null | undefined): boolean {
  return user?.role === "admin" && user.status === "active";
}
