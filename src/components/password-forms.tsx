"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { authClient } from "@/auth/client";
import { Button } from "./ui";

const tooMany = "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau một phút.";
const offline = "Không kết nối được. Hãy kiểm tra kết nối và thử lại.";

export function ForgotPasswordForm({ enabled }: { enabled: boolean }) {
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
      if (result.error) setError(result.error.status === 429 ? tooMany : "Chưa gửi được yêu cầu. Hãy thử lại sau.");
      else setSent(true);
    } catch {
      setError(offline);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="auth-form-panel">
      <h1>Quên mật khẩu?</h1>
      <p className="muted auth-intro">Nhập email đăng ký để nhận liên kết đặt mật khẩu mới.</p>
      {!enabled ? <p className="inline-warning" role="alert">Chức năng gửi email chưa được cấu hình trên máy chủ.</p>
        : sent ? <p className="notice" role="status">Nếu email này có tài khoản, liên kết đặt lại mật khẩu đã được gửi. Liên kết có hiệu lực trong 1 giờ. Hãy xem cả thư mục thư rác.</p>
        : <form onSubmit={submit}>
          <fieldset disabled={busy}>
            <label className="field-label" htmlFor="email">Email</label>
            <input id="email" className="input" name="email" type="email" autoComplete="email" required maxLength={254} autoCapitalize="none" spellCheck={false} />
            <Button className="auth-submit" type="submit" disabled={busy}>{busy ? "Đang gửi…" : "Gửi liên kết"}</Button>
          </fieldset>
        </form>}
      {error && <p className="inline-warning auth-error" role="alert">{error}</p>}
      <p className="auth-switch"><Link className="text-link" href="/sign-in">Quay lại đăng nhập</Link></p>
    </section>
  );
}

export function ResetPasswordForm({ token }: { token?: string }) {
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
      setError("Hai lần nhập mật khẩu chưa giống nhau.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await authClient.resetPassword({ newPassword, token });
      if (!result.error) setDone(true);
      else if (result.error.code === "INVALID_TOKEN") setInvalid(true);
      else setError(result.error.status === 429 ? tooMany : "Chưa đổi được mật khẩu. Mật khẩu cần từ 8 đến 128 ký tự.");
    } catch {
      setError(offline);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="auth-form-panel">
      <h1>Đặt mật khẩu mới</h1>
      {done ? <>
        <p className="notice" role="status">Đã đổi mật khẩu. Các thiết bị đang đăng nhập đã được đăng xuất.</p>
        <p className="auth-switch"><Link className="text-link" href="/sign-in">Đăng nhập bằng mật khẩu mới</Link></p>
      </> : invalid ? <>
        <p className="inline-warning" role="alert">Liên kết không hợp lệ, đã dùng hoặc đã hết hạn.</p>
        <p className="auth-switch"><Link className="text-link" href="/forgot-password">Yêu cầu liên kết mới</Link></p>
      </> : <form onSubmit={submit}>
        <fieldset disabled={busy}>
          <label className="field-label" htmlFor="password">Mật khẩu mới</label>
          <input id="password" className="input" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required />
          <p className="muted text-sm">Từ 8 đến 128 ký tự.</p>
          <label className="field-label auth-field" htmlFor="confirm">Nhập lại mật khẩu mới</label>
          <input id="confirm" className="input" name="confirm" type="password" autoComplete="new-password" minLength={8} maxLength={128} required />
          <Button className="auth-submit" type="submit" disabled={busy}>{busy ? "Đang lưu…" : "Đổi mật khẩu"}</Button>
        </fieldset>
      </form>}
      {error && <p className="inline-warning auth-error" role="alert">{error}</p>}
    </section>
  );
}
