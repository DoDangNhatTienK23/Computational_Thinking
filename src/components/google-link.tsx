"use client";

import { useEffect, useState } from "react";
import { authClient } from "@/auth/client";
import { googleOAuthError } from "@/auth/oauth-errors";
import { useLocale } from "./locale";
import { Button } from "./ui";

/**
 * Đọc kết quả sau khi quay về từ Google (và yêu cầu mở cài đặt cho tài khoản mới),
 * rồi xóa các tham số đó khỏi địa chỉ.
 */
export function useAccountReturn() {
  const { language, t } = useLocale();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [result, setResult] = useState<{ linked: boolean; errors: string[] } | null>(null);
  useEffect(() => {
    const url = new URL(window.location.href);
    const google = url.searchParams.get("google");
    if (google === "linked" || google === "link-error") {
      setResult({ linked: google === "linked", errors: url.searchParams.getAll("error") });
      setSettingsOpen(true);
      url.searchParams.delete("google");
      url.searchParams.delete("error");
    }
    if (url.searchParams.get("setup") === "profile") {
      setSettingsOpen(true);
      url.searchParams.delete("setup");
    }
    window.history.replaceState(window.history.state, "", url);
  }, []);
  const googleNotice = result
    ? result.linked
      ? t("Xem trạng thái liên kết Google trong Cài đặt.", "Check your Google linking status in Settings.")
      : googleOAuthError(result.errors.length ? result.errors : "google", language)
    : undefined;
  return { settingsOpen, setSettingsOpen, googleNotice, dismissNotice: () => setResult(null) };
}

export function GoogleLink({ open, returnPath, onError }: { open: boolean; returnPath: string; onError: (message: string) => void }) {
  const { t } = useLocale();
  const [linking, setLinking] = useState(false);
  const [linked, setLinked] = useState(false);
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    void authClient.listAccounts().then((result) => {
      if (!cancelled && result.data) setLinked(result.data.some((item) => item.providerId === "google"));
    }).catch(() => { /* Linking remains available when account status cannot be loaded. */ });
    return () => { cancelled = true; };
  }, [open]);

  async function link() {
    setLinking(true);
    onError("");
    try {
      const result = await authClient.linkSocial({ provider: "google", callbackURL: `${returnPath}?google=linked`, errorCallbackURL: `${returnPath}?google=link-error` });
      if (result.error) throw new Error("Google linking failed");
    } catch {
      onError(t("Chưa liên kết được Google. Hãy dùng Google có cùng email và thử lại.", "Could not link Google. Use a Google account with the same email and try again."));
      setLinking(false);
    }
  }

  return <Button variant="secondary" className="mt-3" disabled={linking || linked} onClick={link}>
    {linked ? t("Google đã liên kết", "Google linked") : linking ? t("Đang liên kết…", "Linking…") : t("Liên kết tài khoản Google", "Link Google account")}
  </Button>;
}
