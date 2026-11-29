const messages: Record<string, [string, string]> = {
  account_not_linked: ["Email này đã có tài khoản. Hãy đăng nhập bằng mật khẩu hoặc phương thức cũ, rồi liên kết Google trong Cài đặt.", "This email already has an account. Sign in with your password or existing method, then link Google in Settings."],
  access_denied: ["Bạn đã hủy hoặc chưa cấp quyền đăng nhập Google. Bạn có thể thử lại.", "Google sign-in was cancelled or permission was declined. You can try again."],
  account_unavailable: ["Tài khoản không thể đăng nhập. Hãy liên hệ nhóm hỗ trợ.", "This account cannot sign in. Contact the support team."],
  signup_disabled: ["Tài khoản Google này chưa được đăng ký. Đồng ý chính sách dữ liệu rồi bấm Đăng ký bằng Google để tạo tài khoản.", "This Google account is not registered. Accept the data policy and choose Sign up with Google to create an account."],
  email_does_not_match: ["Email Google không khớp tài khoản đang đăng nhập. Hãy chọn Google có cùng email.", "The Google email does not match your signed-in account. Choose Google with the same email."],
  account_already_linked_to_different_user: ["Google này đã liên kết với tài khoản khác. Hãy dùng phương thức đăng nhập của tài khoản đó.", "Google is already linked to another account. Use that account's sign-in method."],
  state_mismatch: ["Phiên đăng nhập Google đã hết hạn hoặc không khớp. Hãy mở lại trang đăng nhập và thử lại.", "The Google sign-in session expired or did not match. Reopen sign-in and try again."],
  state_not_found: ["Không tìm thấy phiên đăng nhập Google. Hãy bắt đầu lại từ nút Google trong ứng dụng.", "The Google sign-in session was not found. Start again using the Google button in the app."],
  invalid_origin: ["Vui lòng mở đúng địa chỉ đăng nhập được cấu hình cho ứng dụng, tải lại trang rồi thử Google.", "Open the app's configured sign-in address, reload, then try Google again."],
  provider_not_found: ["Đăng nhập Google chưa được cấu hình trên máy chủ. Hãy kiểm tra cấu hình OAuth.", "Google sign-in is not configured on the server. Check the OAuth configuration."],
};

export function googleOAuthError(error: string | string[] | undefined, language: "vi" | "en" = "vi"): string {
  if (!error || (Array.isArray(error) && !error.length)) return "";
  const code = Array.isArray(error) ? [...error].reverse().find((value) => value !== "google") : error;
  const fallback = ["Chưa hoàn tất đăng nhập Google. Hãy thử lại; nếu email đã có tài khoản, đăng nhập bằng phương thức cũ rồi liên kết trong Cài đặt.", "Google sign-in could not finish. Try again; if the email already has an account, sign in with the existing method and link Google in Settings."];
  return (messages[code?.toLowerCase() ?? ""] ?? fallback)[language === "en" ? 1 : 0];
}
