/** Thông báo cho lỗi trả về khi đăng ký hoặc đăng nhập bằng email. */
export function emailAuthError(
  mode: "sign-in" | "sign-up",
  error: { status?: number; code?: string; message?: string },
): string {
  if (error.status === 429) return "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau một phút.";
  if ((error.status ?? 0) >= 500) return "Máy chủ chưa xử lý được. Vui lòng thử lại sau.";
  if (error.message === "Invalid origin") return "Hãy mở đúng địa chỉ của ứng dụng, tải lại trang rồi thử lại.";
  if (mode === "sign-up") {
    if (error.code?.startsWith("USER_ALREADY_EXISTS")) return "Email đã được sử dụng. Hãy đăng nhập, hoặc đặt lại mật khẩu ở trang đăng nhập.";
    return "Không tạo được tài khoản. Kiểm tra email, mật khẩu và tên hiển thị.";
  }
  if (error.message === "Account is not available") return "Tài khoản không thể đăng nhập. Hãy liên hệ nhóm hỗ trợ.";
  return "Email hoặc mật khẩu không đúng.";
}
