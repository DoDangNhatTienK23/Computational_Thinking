/** Tài khoản bị khóa hoặc đã xóa có thể vẫn còn phiên đăng nhập. */
export function isActive(user: { status?: unknown } | null | undefined): boolean {
  return user?.status === "active";
}

/** Chức năng học tập chỉ dành cho học viên đang hoạt động; vai trò lạ hoặc thiếu đều bị từ chối. */
export function isLearner(user: { role?: unknown; status?: unknown } | null | undefined): boolean {
  return user?.role === "learner" && isActive(user);
}

/** Quyền quản trị chỉ có khi vai trò là admin và tài khoản còn hoạt động. */
export function isAdmin(user: { role?: unknown; status?: unknown } | null | undefined): boolean {
  return user?.role === "admin" && isActive(user);
}
