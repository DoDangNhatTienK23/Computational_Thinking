"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { authClient } from "@/auth/client";
import { useLocale } from "./locale";
import { Button } from "./ui";

/** Xóa hồ sơ và toàn bộ dữ liệu cá nhân (UC-LRN-13). */
export function DeleteAccount({ isAdmin, userId }: { isAdmin: boolean; userId: string }) {
  const { t } = useLocale();
  const [confirming, setConfirming] = useState(false);
  const [hasPassword, setHasPassword] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!confirming) return;
    let cancelled = false;
    void authClient.listAccounts().then((result) => {
      if (!cancelled && result.data) setHasPassword(result.data.some((item) => item.providerId === "credential"));
    }).catch(() => { if (!cancelled) setError(t("Chưa kiểm tra được tài khoản. Hãy thử lại.", "Could not check your account. Try again.")); });
    return () => { cancelled = true; };
  }, [confirming, t]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const password = new FormData(event.currentTarget).get("password");
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/me", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: true, password: password ? String(password) : undefined }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        setError(body?.error?.message ?? t("Chưa xóa được hồ sơ. Hãy thử lại.", "The account was not deleted. Please try again."));
        setBusy(false);
        return;
      }
      // Xóa bản nháp tạm còn trong trình duyệt của tài khoản này.
      try {
        const mine = encodeURIComponent(userId);
        for (const key of Object.keys(window.localStorage))
          if (key.startsWith("bandcraft.") && key.includes(mine)) window.localStorage.removeItem(key);
      } catch { /* Trình duyệt chặn lưu trữ. */ }
      window.location.replace("/sign-in");
    } catch {
      setError(t("Không kết nối được máy chủ. Hãy thử lại.", "Could not reach the server. Please try again."));
      setBusy(false);
    }
  }

  return (
    <div className="danger-zone">
      <div className="flex items-center gap-2"><Trash2 size={16} /><h3>{t("Xóa hồ sơ", "Delete account")}</h3></div>
      {isAdmin ? <p className="muted mt-2">{t("Tài khoản quản trị không tự xóa được.", "Administrator accounts cannot delete themselves.")}</p> : <>
        <p className="muted mt-2">{t(
          "Xóa vĩnh viễn tài khoản cùng mọi bài viết, bản nháp, báo cáo, phản hồi, bài luyện và lộ trình. Không thể hoàn tác. Bản sao lưu của nhà cung cấp database có thể còn giữ dữ liệu cho đến khi hết hạn.",
          "Permanently deletes your account with every essay, draft, report, rating, practice and plan. This cannot be undone. The database provider's backups may keep data until they expire.",
        )}</p>
        {!confirming ? <Button variant="ghost" className="mt-3 danger-text" onClick={() => { setConfirming(true); setError(""); }}>{t("Xóa hồ sơ của tôi", "Delete my account")}</Button> : (
          <form className="mt-4" onSubmit={submit}>
            {hasPassword && <>
              <label className="field-label" htmlFor="delete-password">{t("Nhập mật khẩu để xác nhận", "Enter your password to confirm")}</label>
              <input id="delete-password" name="password" className="input" type="password" autoComplete="current-password" required maxLength={128} />
            </>}
            {hasPassword === false && <p className="text-sm">{t("Tài khoản Google: cần đăng nhập lại trong vòng 10 phút trước khi xóa.", "Google account: you must have signed in within the last 10 minutes.")}</p>}
            {error && <p role="alert" className="inline-warning mt-3">{error}</p>}
            <div className="flex gap-2 mt-4">
              <Button type="submit" variant="danger" disabled={busy || hasPassword === null}>{t("Xóa vĩnh viễn", "Delete permanently")}</Button>
              <Button type="button" variant="ghost" onClick={() => setConfirming(false)}>{t("Hủy", "Cancel")}</Button>
            </div>
          </form>
        )}
      </>}
    </div>
  );
}
