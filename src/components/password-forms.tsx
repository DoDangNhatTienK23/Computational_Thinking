"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { authClient } from "@/auth/client";
import { useLocale } from "./locale";
import { Button } from "./ui";

function useMessages() {
  const { t } = useLocale();
  return {
    t,
    tooMany: t("Bạn đã thử quá nhiều lần. Vui lòng thử lại sau một phút.", "Too many attempts. Please try again in a minute."),
    offline: t("Không kết nối được. Hãy kiểm tra kết nối và thử lại.", "Could not connect. Check your connection and try again."),
  };
}

export function ForgotPasswordForm({ enabled }: { enabled: boolean }) {
  const { t, tooMany, offline } = useMessages();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const email = String(new FormData(event.currentTarget).get("email")).trim();
    setBusy(true);
    setError("");
    try {
      const result = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
      if (result.error) setError(result.error.status === 429 ? tooMany : t("Chưa gửi được yêu cầu. Hãy thử lại sau.", "The request was not sent. Please try again later."));
      else setSent(true);
    } catch {
      setError(offline);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="auth-form-panel">
      <h1>{t("Quên mật khẩu?", "Forgot your password?")}</h1>
      <p className="muted auth-intro">{t("Nhập email đăng ký để nhận liên kết đặt mật khẩu mới.", "Enter your account email to receive a link for a new password.")}</p>
      {!enabled ? <p className="inline-warning" role="alert">{t("Chức năng gửi email chưa được cấu hình trên máy chủ.", "Email sending is not configured on the server.")}</p>
        : sent ? <p className="notice" role="status">{t("Nếu email này có tài khoản, liên kết đặt lại mật khẩu đã được gửi. Liên kết có hiệu lực trong 1 giờ. Hãy xem cả thư mục thư rác.", "If this email has an account, a reset link has been sent. It is valid for 1 hour. Check your spam folder too.")}</p>
        : <form onSubmit={submit}>
          <fieldset disabled={busy}>
            <label className="field-label" htmlFor="email">Email</label>
            <input id="email" className="input" name="email" type="email" autoComplete="email" required maxLength={254} autoCapitalize="none" spellCheck={false} />
            <Button className="auth-submit" type="submit" disabled={busy}>{busy ? t("Đang gửi…", "Sending…") : t("Gửi liên kết", "Send link")}</Button>
          </fieldset>
        </form>}
      {error && <p className="inline-warning auth-error" role="alert">{error}</p>}
      <p className="auth-switch"><Link className="text-link" href="/sign-in">{t("Quay lại đăng nhập", "Back to sign in")}</Link></p>
    </section>
  );
}

export function ResetPasswordForm({ token }: { token?: string }) {
  const { t, tooMany, offline } = useMessages();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [invalid, setInvalid] = useState(!token);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !token) return;
    const form = new FormData(event.currentTarget);
    const newPassword = String(form.get("password"));
    if (newPassword !== String(form.get("confirm"))) {
      setError(t("Hai lần nhập mật khẩu chưa giống nhau.", "The two passwords do not match."));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await authClient.resetPassword({ newPassword, token });
      if (!result.error) setDone(true);
      else if (result.error.code === "INVALID_TOKEN") setInvalid(true);
      else setError(result.error.status === 429 ? tooMany : t("Chưa đổi được mật khẩu. Mật khẩu cần từ 8 đến 128 ký tự.", "The password was not changed. It needs 8 to 128 characters."));
    } catch {
      setError(offline);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="auth-form-panel">
      <h1>{t("Đặt mật khẩu mới", "Set a new password")}</h1>
      {done ? <>
        <p className="notice" role="status">{t("Đã đổi mật khẩu. Các thiết bị đang đăng nhập đã được đăng xuất.", "Password changed. Signed-in devices have been signed out.")}</p>
        <p className="auth-switch"><Link className="text-link" href="/sign-in">{t("Đăng nhập bằng mật khẩu mới", "Sign in with the new password")}</Link></p>
      </> : invalid ? <>
        <p className="inline-warning" role="alert">{t("Liên kết không hợp lệ, đã dùng hoặc đã hết hạn.", "This link is invalid, already used or expired.")}</p>
        <p className="auth-switch"><Link className="text-link" href="/forgot-password">{t("Yêu cầu liên kết mới", "Request a new link")}</Link></p>
      </> : <form onSubmit={submit}>
        <fieldset disabled={busy}>
          <label className="field-label" htmlFor="password">{t("Mật khẩu mới", "New password")}</label>
          <input id="password" className="input" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required />
          <p className="muted text-sm">{t("Từ 8 đến 128 ký tự.", "8 to 128 characters.")}</p>
          <label className="field-label auth-field" htmlFor="confirm">{t("Nhập lại mật khẩu mới", "Repeat the new password")}</label>
          <input id="confirm" className="input" name="confirm" type="password" autoComplete="new-password" minLength={8} maxLength={128} required />
          <Button className="auth-submit" type="submit" disabled={busy}>{busy ? t("Đang lưu…", "Saving…") : t("Đổi mật khẩu", "Change password")}</Button>
        </fieldset>
      </form>}
      {error && <p className="inline-warning auth-error" role="alert">{error}</p>}
    </section>
  );
}
