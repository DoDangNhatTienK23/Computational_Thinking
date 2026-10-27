"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { authClient } from "@/auth/client";
import { Button } from "./ui";

export function AuthForm({ mode, googleEnabled, returnTo, oauthError }: {
  mode: "sign-in" | "sign-up";
  googleEnabled: boolean;
  returnTo: string;
  oauthError?: string;
}) {
  const signingUp = mode === "sign-up";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(oauthError
    ? "Không đăng nhập Google được. Nếu email đã có tài khoản, hãy đăng nhập bằng phương thức cũ rồi liên kết Google trong Cài đặt."
    : "");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const username = String(form.get("username")).trim();
    const password = String(form.get("password"));
    setBusy(true);
    setError("");
    try {
      const result = signingUp
        ? await authClient.signUp.email({
            username,
            name: username,
            email: String(form.get("email")).trim(),
            password,
          })
        : await authClient.signIn.username({ username, password });
      if (result.error) {
        setError(signingUp
          ? "Không tạo được tài khoản. Kiểm tra username, email hoặc thử thông tin khác."
          : "Tên đăng nhập hoặc mật khẩu không đúng. Nếu đã thử nhiều lần, hãy đợi một phút rồi thử lại.");
        return;
      }
      window.location.assign(returnTo);
    } catch {
      setError("Không kết nối được. Hãy kiểm tra kết nối và thử lại.");
    } finally {
      setBusy(false);
    }
  }

  async function signInWithGoogle() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL: returnTo,
        errorCallbackURL: "/sign-in?error=google",
      });
      if (result.error) throw new Error("Google sign in failed");
    } catch {
      setError("Đăng nhập Google chưa khả dụng. Hãy thử lại sau hoặc dùng username và mật khẩu.");
      setBusy(false);
    }
  }

  return (
    <section className="auth-form-panel">
      <h1>{signingUp ? "Bắt đầu hành trình viết của bạn." : "Tiếp tục từ trang viết của bạn."}</h1>
      <p className="muted auth-intro">{signingUp
        ? "Tạo tài khoản để có góc học tập riêng."
        : "Đăng nhập để quay lại bài viết và bài luyện."}</p>
      <Button variant="secondary" className="auth-google" disabled={busy || !googleEnabled} onClick={signInWithGoogle}>
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24"><path fill="currentColor" d="M21.8 12.2c0-.7-.1-1.5-.2-2.2H12v4.2h5.5a4.7 4.7 0 0 1-2 3v2.5h3.3c1.9-1.8 3-4.3 3-7.5ZM12 22c2.7 0 5-.9 6.8-2.3l-3.3-2.5c-.9.6-2.1 1-3.5 1-2.7 0-5-1.8-5.8-4.2H2.8v2.6A10 10 0 0 0 12 22ZM6.2 14a6 6 0 0 1 0-4V7.4H2.8a10 10 0 0 0 0 9.2L6.2 14ZM12 5.8c1.5 0 2.8.5 3.8 1.5l2.9-2.9A9.6 9.6 0 0 0 12 2a10 10 0 0 0-9.2 5.4L6.2 10c.8-2.4 3.1-4.2 5.8-4.2Z"/></svg>
        Tiếp tục với Google
      </Button>
      {!googleEnabled && <p className="muted text-sm">Đăng nhập Google tạm thời chưa khả dụng.</p>}
      <div className="auth-divider"><span>hoặc dùng tài khoản BandCraft</span></div>
      <form onSubmit={submit}>
        <fieldset disabled={busy}>
          <label className="field-label" htmlFor="username">Tên đăng nhập</label>
          <input id="username" className="input" name="username" autoComplete="username"
            minLength={3} maxLength={30} pattern="[a-zA-Z0-9_.]+" required autoCapitalize="none" spellCheck={false} />
          {signingUp && <>
            <p className="muted text-sm">3–30 ký tự: chữ không dấu, số, dấu chấm hoặc gạch dưới.</p>
            <label className="field-label auth-field" htmlFor="email">Email</label>
            <input id="email" className="input" name="email" type="email" autoComplete="email" required maxLength={254} />
          </>}
          <label className="field-label auth-field" htmlFor="password">Mật khẩu</label>
          <input id="password" className="input" name="password" type="password"
            autoComplete={signingUp ? "new-password" : "current-password"}
            minLength={signingUp ? 12 : undefined} maxLength={128} required />
          {signingUp && <p className="muted text-sm">Từ 12 đến 128 ký tự. Bạn có thể dùng một cụm từ dễ nhớ.</p>}
          {error && <p className="inline-warning auth-error" role="alert">{error}</p>}
          <Button className="auth-submit" type="submit" disabled={busy}>
            {busy ? "Đang xử lý…" : signingUp ? "Tạo tài khoản" : "Đăng nhập"}
          </Button>
        </fieldset>
      </form>
      <p className="auth-switch">{signingUp ? "Đã có tài khoản?" : "Chưa có tài khoản?"}{" "}
        <Link className="text-link" href={`${signingUp ? "/sign-in" : "/sign-up"}?next=${encodeURIComponent(returnTo)}`}>
          {signingUp ? "Đăng nhập" : "Tạo tài khoản"}
        </Link>
      </p>
      <p className="muted text-sm">Bài học hiện được lưu riêng cho tài khoản trên trình duyệt này.</p>
    </section>
  );
}
