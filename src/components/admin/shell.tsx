"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Feather, LogOut, Menu, Settings2, X } from "lucide-react";
import type { Profile } from "@/domain/models";
import { GoogleLink, useAccountReturn } from "@/components/google-link";
import { LanguageContext, useLocale } from "@/components/locale";
import { PasswordSection } from "@/components/password-section";
import { SessionGate, type SessionControls } from "@/components/session-gate";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button, Modal } from "@/components/ui";
import { rememberLanguage } from "@/domain/language";
import { sendProfile } from "@/services/account-api";
import { adminPanels, adminPath } from "./panels";

interface AdminUser { id: string; email: string }
interface Account { user: AdminUser; profile: Profile; googleEnabled: boolean; onProfile: (profile: Profile) => void }

/** Khung riêng của quản trị viên: không có mục viết bài, mục tiêu hay lộ trình. */
export function AdminSession({ user, profile: initial, googleEnabled, children }: {
  user: AdminUser;
  profile: Profile;
  googleEnabled: boolean;
  children: ReactNode;
}) {
  const [profile, setProfile] = useState(initial);
  useEffect(() => rememberLanguage(profile.language), [profile.language]);
  return (
    <SessionGate userId={user.id} language={profile.language}>
      {(controls) => (
        <LanguageContext.Provider value={profile.language}>
          <AdminShell {...controls} user={user} profile={profile} googleEnabled={googleEnabled} onProfile={setProfile}>
            {children}
          </AdminShell>
        </LanguageContext.Provider>
      )}
    </SessionGate>
  );
}

function AdminShell({ children, signOut, signingOut, ...account }: Account & SessionControls & { children: ReactNode }) {
  const pathname = usePathname();
  const { language, t } = useLocale();
  const { settingsOpen, setSettingsOpen, googleNotice, dismissNotice } = useAccountReturn();
  const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  const links = adminPanels.map((panel) => {
    const href = adminPath(panel.slug);
    return (
      <Link key={href} href={href} onClick={() => setMobileOpen(false)}
        className={pathname === href ? "active" : ""} aria-current={pathname === href ? "page" : undefined}>
        {t(...panel.nav)}
      </Link>
    );
  });
  return (
    <>
      <a className="skip-link" href="#main-content">{t("Chuyển đến nội dung chính", "Skip to main content")}</a>
      <header className="site-header admin-header">
        <div className="header-inner">
          <Link href="/admin" className="brand" aria-label={t("BandCraft — Trang quản trị", "BandCraft — Administration")}>
            <span className="brand-mark"><Feather size={21} strokeWidth={1.8} /></span>
            <span>BandCraft<span className="brand-dot">.</span></span>
            <span className="brand-tag">ADMIN</span>
          </Link>
          <nav className="desktop-nav" aria-label={t("Các màn hình quản trị", "Admin panels")}>{links}</nav>
          <div className="header-actions">
            <ThemeToggle />
            <button className="icon-button" onClick={() => setSettingsOpen(true)}
              aria-label={t("Cài đặt tài khoản", "Account settings")} title={t("Cài đặt tài khoản", "Account settings")}>
              <Settings2 size={18} />
            </button>
            <button className="icon-button mobile-menu-toggle" onClick={() => setMobileOpen((open) => !open)}
              aria-expanded={mobileOpen} aria-label={t("Mở điều hướng", "Open navigation")}>
              {mobileOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
            <button className="icon-button" aria-label={t("Đăng xuất", "Sign out")} title={t("Đăng xuất", "Sign out")}
              disabled={signingOut} onClick={() => void signOut()}>
              <LogOut size={18} />
            </button>
          </div>
        </div>
        {mobileOpen && <nav className="mobile-nav" aria-label={t("Điều hướng trên điện thoại", "Mobile navigation")}>{links}</nav>}
      </header>
      {googleNotice && !settingsOpen && <div className="storage-alert" role="status">
        <p>{googleNotice}</p>
        <button onClick={dismissNotice}>{t("Đóng", "Dismiss")}</button>
      </div>}
      <main id="main-content">{children}</main>
      <AdminSettings {...account} open={settingsOpen} onClose={() => setSettingsOpen(false)} googleNotice={googleNotice} />
    </>
  );
}

function AdminSettings({ open, onClose, user, profile, googleEnabled, googleNotice, onProfile }: Account & {
  open: boolean;
  onClose: () => void;
  googleNotice?: string;
}) {
  const { t } = useLocale();
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  return (
    <Modal open={open} onClose={onClose} title={t("Cài đặt tài khoản", "Account settings")}>
      {googleEnabled && <div className="settings-section">
        <GoogleLink open={open} returnPath="/admin" onError={setMessage} />
        {googleNotice && <p className="notice mt-3" role="status">{googleNotice}</p>}
      </div>}
      <form key={JSON.stringify(profile)} onSubmit={async (event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const name = String(data.get("name")).trim();
        if (!name) {
          setMessage(t("Tên hiển thị không được để trống.", "Display name cannot be blank."));
          return;
        }
        const language = data.get("language") === "en" ? "en" : "vi";
        setSaving(true);
        try {
          onProfile(await sendProfile({ ...profile, name, language }));
          setMessage(language === "en" ? "Saved." : "Đã lưu.");
        } catch {
          setMessage(language === "en" ? "Not saved. Check your connection and try again." : "Chưa lưu được. Hãy kiểm tra kết nối và thử lại.");
        }
        setSaving(false);
      }}>
        <label className="field-label" htmlFor="admin-email">Email</label>
        <input id="admin-email" className="input" type="email" value={user.email} readOnly />
        <label className="field-label mt-4" htmlFor="admin-name">{t("Tên hiển thị", "Display name")}</label>
        <input id="admin-name" className="input" name="name" defaultValue={profile.name} maxLength={60} required />
        <label className="field-label mt-4" htmlFor="admin-language">{t("Ngôn ngữ giao diện", "Interface language")}</label>
        <select id="admin-language" name="language" className="input" defaultValue={profile.language}>
          <option value="vi">Tiếng Việt</option><option value="en">English</option>
        </select>
        <Button type="submit" className="mt-5" disabled={saving}>{t("Lưu", "Save")}</Button>
      </form>
      <PasswordSection open={open} />
      {message && <p role="status" className="notice mt-4">{message}</p>}
    </Modal>
  );
}
