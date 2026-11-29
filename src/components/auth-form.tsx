"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { authClient } from "@/auth/client";
import { emailAuthError } from "@/auth/form-errors";
import { googleOAuthError } from "@/auth/oauth-errors";
import { Button, Modal } from "./ui";

function DataPolicy({ id }: { id: string }) {
  return <p id={id} className="muted text-sm mt-2">
    Tài khoản, hồ sơ, đề đã lưu, bản nháp, bài đã nộp và báo cáo chấm nằm trên máy chủ của ứng dụng; bạn có thể xóa từng bài trong lịch sử. Bài luyện và lộ trình lưu trên trình duyệt này theo tài khoản; bạn có thể đặt lại trong Cài đặt.
    Khi chấm, máy chấm của ứng dụng đọc bài và đề, rồi chấm bằng mô hình AI thử nghiệm chạy trên chính máy đó nếu được bật. Không gửi tới nhà cung cấp AI bên ngoài và không dùng để huấn luyện mô hình. Báo lỗi chấm bạn gửi có thể được quản trị viên xem.
    Điểm và nhận xét AI có thể sai. Chức năng xóa tài khoản chưa khả dụng. Không nhập thông tin nhạy cảm vào bài viết.
  </p>;
}

export function AuthForm({ mode, googleEnabled, returnTo, oauthError, resetEnabled }: {
  mode: "sign-in" | "sign-up";
  googleEnabled: boolean;
  returnTo: string;
  oauthError?: string | string[];
  resetEnabled?: boolean;
}) {
  const signingUp = mode === "sign-up";
  const [busy, setBusy] = useState(false);
  const [consent, setConsent] = useState(false);
  const [googleConsentOpen, setGoogleConsentOpen] = useState(false);
  const [error, setError] = useState(googleOAuthError(oauthError));
  // Đăng nhập không có trang đích riêng thì chọn theo vai trò.
  const destination = returnTo === "/" ? "/continue" : returnTo;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim();
    if (signingUp && !consent) {
      setError("Bạn cần đồng ý chính sách dữ liệu để tạo tài khoản.");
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
        setError(emailAuthError(mode, result.error));
        return;
      }
      window.location.assign(signingUp ? "/?setup=profile" : destination);
    } catch {
      setError("Không kết nối được. Hãy kiểm tra kết nối và thử lại.");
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
        setError(googleOAuthError(result.error.message === "Invalid origin" ? "invalid_origin" : result.error.code ?? "google"));
        setBusy(false);
      }
    } catch {
      setError("Không kết nối được Google. Hãy kiểm tra kết nối rồi thử lại.");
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
        {signingUp ? "Đăng ký bằng Google" : "Đăng nhập bằng Google"}
      </Button>
      {!googleEnabled && <p className="muted text-sm">Đăng nhập Google tạm thời chưa khả dụng.</p>}
      {error && <p className="inline-warning auth-error" role="alert">{error}</p>}
      <div className="auth-divider"><span>hoặc dùng tài khoản BandCraft</span></div>
      <form onSubmit={submit}>
        <fieldset disabled={busy}>
          {signingUp && <>
            <label className="field-label" htmlFor="display-name">Tên hiển thị</label>
            <input id="display-name" className="input" name="name" autoComplete="name" required maxLength={60} />
          </>}
          <label className={`field-label ${signingUp ? "auth-field" : ""}`} htmlFor="email">Email</label>
          <input id="email" className="input" name="email" type="email" autoComplete="email" required maxLength={254} autoCapitalize="none" spellCheck={false} />
          <label className="field-label auth-field" htmlFor="password">Mật khẩu</label>
          <input id="password" className="input" name="password" type="password"
            autoComplete={signingUp ? "new-password" : "current-password"}
            minLength={signingUp ? 8 : undefined} maxLength={128} required />
          {!signingUp && resetEnabled && <p className="text-sm mt-2 text-right">
            <Link className="text-link" href="/forgot-password">Quên mật khẩu?</Link>
          </p>}
          {signingUp && <p className="muted text-sm">Từ 8 đến 128 ký tự. Bạn có thể dùng một cụm từ dễ nhớ.</p>}
          {signingUp && <div className="mt-4">
            <label className="flex items-start gap-2">
              <input name="dataPolicyConsent" type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} required aria-describedby="data-policy" />
              <span>Tôi đồng ý với chính sách dữ liệu bên dưới.</span>
            </label>
            <DataPolicy id="data-policy" />
          </div>}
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
      <p className="muted text-sm">Bản nháp và bài nộp được lưu theo tài khoản của bạn.</p>
      <Modal open={googleConsentOpen} onClose={() => setGoogleConsentOpen(false)} title="Đăng ký bằng Google">
        <p>Tài khoản mới được tạo từ email và tên trên Google. Nếu email đã dùng mật khẩu, hãy đăng nhập bằng mật khẩu rồi liên kết Google trong Cài đặt.</p>
        <DataPolicy id="google-data-policy" />
        <label className="flex items-start gap-2 mt-4">
          <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} aria-describedby="google-data-policy" />
          <span>Tôi đồng ý với chính sách dữ liệu.</span>
        </label>
        <div className="flex justify-end flex-wrap gap-3 mt-6">
          <Button variant="secondary" onClick={() => setGoogleConsentOpen(false)}>Hủy</Button>
          <Button disabled={!consent || busy} onClick={signInWithGoogle}>Đồng ý và tiếp tục</Button>
        </div>
      </Modal>
    </section>
  );
}
