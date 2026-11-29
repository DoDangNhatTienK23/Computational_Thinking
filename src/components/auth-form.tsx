"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { authClient } from "@/auth/client";
import { emailAuthError } from "@/auth/form-errors";
import { googleOAuthError } from "@/auth/oauth-errors";
import { useLocale } from "./locale";
import { Button, Modal } from "./ui";

function DataPolicy({ id }: { id: string }) {
  const { t } = useLocale();
  return <p id={id} className="muted text-sm mt-2">
    {t(
      "Tài khoản, hồ sơ, đề đã lưu, bài viết, báo cáo, bài luyện và lộ trình nằm trên máy chủ của ứng dụng. Bạn có thể xóa từng bài viết, hoặc xóa cả hồ sơ cùng mọi dữ liệu trong Cài đặt; bản sao lưu của nhà cung cấp database có thể còn giữ cho đến khi hết hạn.",
      "Your account, profile, saved prompts, essays, reports, practice and plans are stored on the app's server. You can delete single essays, or the whole account with all data in Settings; the database provider's backups may keep copies until they expire.",
    )}{" "}
    {t(
      "Khi chấm, máy chấm của ứng dụng đọc bài và đề, rồi chấm bằng mô hình AI thử nghiệm chạy trên chính máy đó nếu được bật. Không gửi tới nhà cung cấp AI bên ngoài và không dùng để huấn luyện mô hình. Báo lỗi chấm bạn gửi có thể được quản trị viên xem.",
      "To assess an essay, the app's grading machine reads the essay and prompt, and uses an experimental AI model running on that same machine if enabled. Nothing is sent to an outside AI provider or used to train a model. An administrator may read the assessment issues you report.",
    )}{" "}
    {t("Điểm và nhận xét AI có thể sai. Không nhập thông tin nhạy cảm vào bài viết.", "AI scores and comments can be wrong. Do not put sensitive information in your essays.")}{" "}
    <Link className="text-link" href="/privacy" target="_blank">{t("Đọc chính sách quyền riêng tư", "Read the privacy policy")}</Link>
  </p>;
}

export function AuthForm({ mode, googleEnabled, returnTo, oauthError, resetEnabled }: {
  mode: "sign-in" | "sign-up";
  googleEnabled: boolean;
  returnTo: string;
  oauthError?: string | string[];
  resetEnabled?: boolean;
}) {
  const { language, t } = useLocale();
  const signingUp = mode === "sign-up";
  const [busy, setBusy] = useState(false);
  const [consent, setConsent] = useState(false);
  const [googleConsentOpen, setGoogleConsentOpen] = useState(false);
  // null: chưa có thao tác nào, hiện lỗi Google (nếu có) theo ngôn ngữ đang chọn.
  const [problem, setError] = useState<string | null>(null);
  const error = problem ?? googleOAuthError(oauthError, language);
  // Đăng nhập không có trang đích riêng thì chọn theo vai trò.
  const destination = returnTo === "/" ? "/continue" : returnTo;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim();
    if (signingUp && !consent) {
      setError(t("Bạn cần đồng ý chính sách dữ liệu để tạo tài khoản.", "Accept the data policy to create an account."));
      return;
    }
    const password = String(form.get("password"));
    setBusy(true);
    setError("");
    try {
      const result = signingUp
        ? await authClient.signUp.email({
            name: String(form.get("name")).trim(),
            email,
            fetchOptions: { body: { dataPolicyConsent: consent } },
            password,
          })
        : await authClient.signIn.email({ email, password });
      if (result.error) {
        setError(emailAuthError(mode, result.error, language));
        return;
      }
      window.location.assign(signingUp ? "/?setup=profile" : destination);
    } catch {
      setError(t("Không kết nối được. Hãy kiểm tra kết nối và thử lại.", "Could not connect. Check your connection and try again."));
    } finally {
      setBusy(false);
    }
  }

  async function signInWithGoogle() {
    if (busy) return;
    // Chỉ việc tạo tài khoản mới cần đồng ý chính sách; đăng nhập không tạo tài khoản.
    if (signingUp && !consent) {
      setGoogleConsentOpen(true);
      return;
    }
    setGoogleConsentOpen(false);
    setBusy(true);
    setError("");
    try {
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL: destination,
        errorCallbackURL: `/${mode}?next=${encodeURIComponent(returnTo)}`,
        ...(signingUp
          ? { newUserCallbackURL: "/?setup=profile", requestSignUp: true, additionalData: { dataPolicyConsent: consent } }
          : {}),
      });
      if (result.error) {
        setError(googleOAuthError(result.error.message === "Invalid origin" ? "invalid_origin" : result.error.code ?? "google", language));
        setBusy(false);
      }
    } catch {
      setError(t("Không kết nối được Google. Hãy kiểm tra kết nối rồi thử lại.", "Could not reach Google. Check your connection and try again."));
      setBusy(false);
    }
  }

  return (
    <section className="auth-form-panel">
      <h1>{signingUp
        ? t("Bắt đầu hành trình viết của bạn.", "Start your writing journey.")
        : t("Tiếp tục từ trang viết của bạn.", "Pick up where you left off.")}</h1>
      <p className="muted auth-intro">{signingUp
        ? t("Tạo tài khoản để có góc học tập riêng.", "Create an account for your own study space.")
        : t("Đăng nhập để quay lại bài viết và bài luyện.", "Sign in to return to your essays and practice.")}</p>
      <Button variant="secondary" className="auth-google" disabled={busy || !googleEnabled} onClick={signInWithGoogle}>
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24"><path fill="currentColor" d="M21.8 12.2c0-.7-.1-1.5-.2-2.2H12v4.2h5.5a4.7 4.7 0 0 1-2 3v2.5h3.3c1.9-1.8 3-4.3 3-7.5ZM12 22c2.7 0 5-.9 6.8-2.3l-3.3-2.5c-.9.6-2.1 1-3.5 1-2.7 0-5-1.8-5.8-4.2H2.8v2.6A10 10 0 0 0 12 22ZM6.2 14a6 6 0 0 1 0-4V7.4H2.8a10 10 0 0 0 0 9.2L6.2 14ZM12 5.8c1.5 0 2.8.5 3.8 1.5l2.9-2.9A9.6 9.6 0 0 0 12 2a10 10 0 0 0-9.2 5.4L6.2 10c.8-2.4 3.1-4.2 5.8-4.2Z"/></svg>
        {signingUp ? t("Đăng ký bằng Google", "Sign up with Google") : t("Đăng nhập bằng Google", "Sign in with Google")}
      </Button>
      {!googleEnabled && <p className="muted text-sm">{t("Đăng nhập Google tạm thời chưa khả dụng.", "Google sign-in is currently unavailable.")}</p>}
      {error && <p className="inline-warning auth-error" role="alert">{error}</p>}
      <div className="auth-divider"><span>{t("hoặc dùng tài khoản BandCraft", "or use a BandCraft account")}</span></div>
      <form onSubmit={submit}>
        <fieldset disabled={busy}>
          {signingUp && <>
            <label className="field-label" htmlFor="display-name">{t("Tên hiển thị", "Display name")}</label>
            <input id="display-name" className="input" name="name" autoComplete="name" required maxLength={60} />
          </>}
          <label className={`field-label ${signingUp ? "auth-field" : ""}`} htmlFor="email">Email</label>
          <input id="email" className="input" name="email" type="email" autoComplete="email" required maxLength={254} autoCapitalize="none" spellCheck={false} />
          <label className="field-label auth-field" htmlFor="password">{t("Mật khẩu", "Password")}</label>
          <input id="password" className="input" name="password" type="password"
            autoComplete={signingUp ? "new-password" : "current-password"}
            minLength={signingUp ? 8 : undefined} maxLength={128} required />
          {!signingUp && resetEnabled && <p className="text-sm mt-3 text-right">
            <Link className="text-link" href="/forgot-password">{t("Quên mật khẩu?", "Forgot password?")}</Link>
          </p>}
          {signingUp && <p className="muted text-sm">{t("Từ 8 đến 128 ký tự. Bạn có thể dùng một cụm từ dễ nhớ.", "8 to 128 characters. A memorable phrase works well.")}</p>}
          {signingUp && <div className="mt-4">
            <label className="flex items-start gap-2">
              <input name="dataPolicyConsent" type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} required aria-describedby="data-policy" />
              <span>{t("Tôi đồng ý với chính sách dữ liệu bên dưới.", "I accept the data policy below.")}</span>
            </label>
            <DataPolicy id="data-policy" />
          </div>}
          <Button className="auth-submit" type="submit" disabled={busy}>
            {busy ? t("Đang xử lý…", "Working…") : signingUp ? t("Tạo tài khoản", "Create account") : t("Đăng nhập", "Sign in")}
          </Button>
        </fieldset>
      </form>
      <p className="auth-switch">{signingUp ? t("Đã có tài khoản?", "Already have an account?") : t("Chưa có tài khoản?", "New here?")}{" "}
        <Link className="text-link" href={`${signingUp ? "/sign-in" : "/sign-up"}?next=${encodeURIComponent(returnTo)}`}>
          {signingUp ? t("Đăng nhập", "Sign in") : t("Tạo tài khoản", "Create account")}
        </Link>
      </p>
      <p className="muted text-sm">{t("Bản nháp và bài nộp được lưu theo tài khoản của bạn.", "Drafts and submissions are saved to your account.")}</p>
      <Modal open={googleConsentOpen} onClose={() => setGoogleConsentOpen(false)} title={t("Đăng ký bằng Google", "Sign up with Google")}>
        <p>{t("Tài khoản mới được tạo từ email và tên trên Google. Nếu email đã dùng mật khẩu, hãy đăng nhập bằng mật khẩu rồi liên kết Google trong Cài đặt.", "The new account uses your Google email and name. If the email already has a password, sign in with it and link Google in Settings.")}</p>
        <DataPolicy id="google-data-policy" />
        <label className="flex items-start gap-2 mt-4">
          <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} aria-describedby="google-data-policy" />
          <span>{t("Tôi đồng ý với chính sách dữ liệu.", "I accept the data policy.")}</span>
        </label>
        <div className="flex justify-end flex-wrap gap-3 mt-6">
          <Button variant="secondary" onClick={() => setGoogleConsentOpen(false)}>{t("Hủy", "Cancel")}</Button>
          <Button disabled={!consent || busy} onClick={signInWithGoogle}>{t("Đồng ý và tiếp tục", "Accept and continue")}</Button>
        </div>
      </Modal>
    </section>
  );
}
