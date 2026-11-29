"use client";

import { useEffect, useState, type ReactNode } from "react";
import { authClient } from "@/auth/client";
import { translator, type Language } from "@/domain/language";

export interface SessionControls { signingOut: boolean; signOut: () => Promise<void> }

/** Chỉ hiện nội dung khi phiên trên trình duyệt đúng là của tài khoản mà máy chủ đã dựng trang. */
export function SessionGate({ userId, language, children }: {
  userId: string;
  language: Language;
  children: (controls: SessionControls) => ReactNode;
}) {
  const t = translator(language);
  const { data, isPending, error } = authClient.useSession();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutFailed, setSignOutFailed] = useState(false);
  useEffect(() => {
    if (!isPending && !error && (!data || data.user.id !== userId))
      window.location.replace(data ? "/" : "/sign-in");
  }, [data, isPending, error, userId]);

  async function signOut() {
    setSigningOut(true);
    setSignOutFailed(false);
    try {
      const result = await authClient.signOut();
      if (result.error) throw new Error("Sign out failed");
      window.location.replace("/sign-in");
    } catch {
      setSigningOut(false);
      setSignOutFailed(true);
    }
  }

  const sessionReady = !isPending && !error && data?.user.id === userId;
  return (
    <>
      {!sessionReady && <main className="container loading-screen" role={error ? "alert" : "status"}>
        {error
          ? t("Chưa kiểm tra được phiên đăng nhập. Đang chờ kết nối để thử lại…", "Could not check your session. Waiting for the connection…")
          : t("Đang kiểm tra đăng nhập…", "Checking your session…")}
      </main>}
      {/* Keep unsaved edits mounted while a temporary session check fails. */}
      <div hidden={!sessionReady} inert={!sessionReady}>
        {signOutFailed && <p className="storage-alert" role="alert">{t("Chưa đăng xuất được. Hãy kiểm tra kết nối và thử lại.", "Could not sign out. Check your connection and try again.")}</p>}
        {children({ signingOut, signOut })}
      </div>
    </>
  );
}
