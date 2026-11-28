"use client";

import { useEffect, useState, type FormEvent } from "react";
import { authClient } from "@/auth/client";
import { useLocale } from "./locale";
import { Button } from "./ui";

/** Đổi mật khẩu, hoặc đặt mật khẩu lần đầu cho tài khoản chỉ dùng Google. */
export function PasswordSection({ open }: { open: boolean }) {
  const { t } = useLocale();
  const [hasPassword, setHasPassword] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setMessage(null);
    void authClient.listAccounts().then((result) => {
      if (!cancelled && result.data) setHasPassword(result.data.some((item) => item.providerId === "credential"));
    }).catch(() => { /* Chưa đọc được thì giữ trạng thái đang tải. */ });
    return () => { cancelled = true; };
  }, [open]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const element = event.currentTarget;
    const form = new FormData(element);
    const newPassword = String(form.get("newPassword"));
    if (newPassword !== String(form.get("confirmPassword"))) {
      setMessage({ ok: false, text: t("Hai lần nhập mật khẩu mới chưa giống nhau.", "The new passwords do not match.") });
      return;
    }
    setBusy(true);
    setMessage(null);
    const failed = t("Chưa lưu được mật khẩu. Hãy thử lại.", "The password was not saved. Please try again.");
    try {
      let problem = "";
      if (hasPassword) {
        const result = await authClient.changePassword({ currentPassword: String(form.get("currentPassword")), newPassword, revokeOtherSessions: true });
        if (result.error) problem = result.error.code === "INVALID_PASSWORD"
          ? t("Mật khẩu hiện tại không đúng.", "The current password is incorrect.")
          : result.error.status === 429 ? t("Bạn đã thử quá nhiều lần. Vui lòng đợi một chút.", "Too many attempts. Please wait a moment.") : failed;
      } else {
        const response = await fetch("/api/me/password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ newPassword }) });
        if (!response.ok) {
          const body = await response.json().catch(() => null);
          problem = body?.error?.code === "reauth_required"
            ? t("Hãy đăng xuất, đăng nhập lại bằng Google rồi đặt mật khẩu trong vòng 10 phút.", "Sign out, sign in with Google again, then set a password within 10 minutes.")
            : failed;
        }
      }
      if (problem) setMessage({ ok: false, text: problem });
      else {
        element.reset();
        setHasPassword(true);
        setMessage({ ok: true, text: t("Đã lưu mật khẩu mới. Các thiết bị khác đã được đăng xuất.", "New password saved. Other devices have been signed out.") });
      }
    } catch {
      setMessage({ ok: false, text: failed });
    } finally {
      setBusy(false);
    }
  }

  if (hasPassword === null) return null;
  const field = (name: string, label: string, autoComplete: string) => <>
    <label className="field-label mt-4" htmlFor={`password-${name}`}>{label}</label>
    <input id={`password-${name}`} name={name} className="input" type="password" autoComplete={autoComplete} required minLength={name === "currentPassword" ? undefined : 8} maxLength={128} />
  </>;
  return (
    <div className="settings-section">
      <h3>{hasPassword ? t("Đổi mật khẩu", "Change password") : t("Đặt mật khẩu", "Set a password")}</h3>
      <p className="muted mt-2">{hasPassword
        ? t("Đổi xong, các thiết bị khác sẽ bị đăng xuất.", "Other devices will be signed out afterwards.")
        : t("Tài khoản đang đăng nhập bằng Google. Đặt mật khẩu để đăng nhập được bằng email.", "This account signs in with Google. Set a password to also sign in with email.")}</p>
      <form onSubmit={submit}>
        {hasPassword && field("currentPassword", t("Mật khẩu hiện tại", "Current password"), "current-password")}
        {field("newPassword", t("Mật khẩu mới (8–128 ký tự)", "New password (8–128 characters)"), "new-password")}
        {field("confirmPassword", t("Nhập lại mật khẩu mới", "Repeat the new password"), "new-password")}
        <Button type="submit" variant="secondary" className="mt-4" disabled={busy}>{hasPassword ? t("Đổi mật khẩu", "Change password") : t("Đặt mật khẩu", "Set password")}</Button>
      </form>
      {message && <p role={message.ok ? "status" : "alert"} className={`${message.ok ? "notice" : "inline-warning"} mt-3`}>{message.text}</p>}
    </div>
  );
}
