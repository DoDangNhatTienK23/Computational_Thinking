import { translator, type Language } from "../domain/language";

/** Thông báo cho lỗi trả về khi đăng ký hoặc đăng nhập bằng email. */
export function emailAuthError(
  mode: "sign-in" | "sign-up",
  error: { status?: number; code?: string; message?: string },
  language: Language = "vi",
): string {
  const t = translator(language);
  if (error.status === 429) return t("Bạn đã thử quá nhiều lần. Vui lòng thử lại sau một phút.", "Too many attempts. Please try again in a minute.");
  if ((error.status ?? 0) >= 500) return t("Máy chủ chưa xử lý được. Vui lòng thử lại sau.", "The server could not handle this. Please try again later.");
  if (error.message === "Invalid origin") return t("Hãy mở đúng địa chỉ của ứng dụng, tải lại trang rồi thử lại.", "Open the app's own address, reload, then try again.");
  if (mode === "sign-up") {
    if (error.code?.startsWith("USER_ALREADY_EXISTS"))
      return t("Email đã được sử dụng. Hãy đăng nhập, hoặc đặt lại mật khẩu ở trang đăng nhập.", "This email is already in use. Sign in, or reset the password from the sign-in page.");
    return t("Không tạo được tài khoản. Kiểm tra email, mật khẩu và tên hiển thị.", "Could not create the account. Check the email, password and display name.");
  }
  if (error.message === "Account is not available") return t("Tài khoản không thể đăng nhập. Hãy liên hệ nhóm hỗ trợ.", "This account cannot sign in. Contact the support team.");
  return t("Email hoặc mật khẩu không đúng.", "Wrong email or password.");
}
