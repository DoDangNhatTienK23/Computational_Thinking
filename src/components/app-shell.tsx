"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  Feather,
  Plus,
  ArrowUpRight,
  Menu,
  X,
  Settings2,
  CircleHelp,
  ShieldCheck,
  LogOut,
} from "lucide-react";
import { useProfile } from "./profile-provider";
import { useWritingSession } from "./writing-session";
import { SettingsDialog } from "./settings-dialog";
import type { AccountUser } from "./account-session";
import { useLocale } from "./locale";
import { useAccountReturn } from "./google-link";
import { ThemeToggle } from "./theme-toggle";

const nav = [
  { href: "/", label: "Tổng quan", en: "Overview" },
  { href: "/writing", label: "Viết", en: "Writing" },
  { href: "/speaking", label: "Nói", en: "Speaking" },
  { href: "/listening", label: "Nghe", en: "Listening" },
  { href: "/plan", label: "Lộ trình", en: "Learning plan" },
];
export function AppShell({ children, account, googleEnabled, onSignOut, signingOut }: {
  children: ReactNode;
  account: AccountUser;
  googleEnabled: boolean;
  onSignOut: () => Promise<void>;
  signingOut: boolean;
}) {
  const pathname = usePathname();
  const { profile } = useProfile();
  const inSpeaking = pathname.startsWith("/speaking");
  const inListening = pathname.startsWith("/listening");
  const { language, t } = useLocale();
  const { session: writing } = useWritingSession();
  const { settingsOpen, setSettingsOpen, googleNotice, dismissNotice } = useAccountReturn();
  // Nội dung chỉ vẽ ở trình duyệt: ngày giờ theo múi giờ và định dạng của người học, không lệch với máy chủ.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  return (
    <>
      <a className="skip-link" href="#main-content">
        {t("Chuyển đến nội dung chính", "Skip to main content")}
      </a>
      <header className="site-header">
        <div className="header-inner">
          <Link href="/" className="brand" aria-label={t("BandCraft — Trang chủ", "BandCraft — Home")}>
            <span className="brand-mark">
              <Feather size={21} strokeWidth={1.8} />
            </span>
            <span>
              BandCraft<span className="brand-dot">.</span>
            </span>
            <span className="brand-tag">IELTS</span>
          </Link>
          <nav className="desktop-nav" aria-label={t("Điều hướng chính", "Main navigation")}>
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={
                  pathname === item.href ||
                  (item.href !== "/" && pathname.startsWith(item.href))
                    ? "active"
                    : ""
                }
                aria-current={pathname === item.href ? "page" : undefined}
              >
                {t(item.label, item.en)}
              </Link>
            ))}
          </nav>
          <div className="header-actions">
            <ThemeToggle />
            <button
              className="target-chip"
              onClick={() => setSettingsOpen(true)}
              aria-label={t("Đổi band mục tiêu", "Change target band")}
            >
              <span>{t("Mục tiêu", "Target")}</span>
              <strong>{profile.targetBand.toFixed(1)}</strong>
            </button>
            <Link
              href={inSpeaking ? "/speaking/prompts" : inListening ? "/listening/prompts" : "/writing/prompts"}
              className="btn btn-primary header-write"
            >
              <Plus size={16} />{" "}
              {inSpeaking
                ? t("Bài nói mới", "New recording")
                : inListening
                  ? t("Bài nghe mới", "New listening")
                  : t("Bài viết mới", "New essay")}
            </Link>
            <span className="header-divider" />
            <button
              className="avatar"
              onClick={() => setSettingsOpen(true)}
              aria-label={t("Cài đặt hồ sơ", "Profile settings")}
              title={profile.privateProfile ? undefined : profile.name}
            >
              {profile.privateProfile ? "BC" : profile.name
                .split(" ")
                .filter(Boolean)
                .slice(-2)
                .map((w) => w[0])
                .join("")
                .toUpperCase()}
            </button>
            <button
              className="icon-button mobile-menu-toggle"
              onClick={() => setMobileOpen((v) => !v)}
              aria-expanded={mobileOpen}
              aria-label={t("Mở điều hướng", "Open navigation")}
            >
              {mobileOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
            <button
              className="icon-button"
              aria-label={t("Đăng xuất", "Sign out")}
              title={t("Đăng xuất", "Sign out")}
              disabled={signingOut}
              onClick={() => {
                if (writing && !window.confirm(t("Bạn đang có bài viết dở. Đăng nhập lại để viết tiếp; đồng hồ đang chạy sẽ không dừng. Đăng xuất?", "You have an unfinished essay. Sign in again to continue; a running timer does not stop. Sign out?"))) return;
                void onSignOut();
              }}
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
        {mobileOpen && (
          <nav className="mobile-nav" aria-label={t("Điều hướng trên điện thoại", "Mobile navigation")}>
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href)) ? "active" : ""}
              >
                {t(item.label, item.en)}
                <ArrowUpRight size={16} />
              </Link>
            ))}
          </nav>
        )}
      </header>
      <div className="context-strip">
        <div className="container flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <span className="status-dot" />{" "}
            {t("Không gian tự học", "Independent learning")}{" "}
            <span className="context-slash">/</span>
            <span className="context-detail">
              {inListening
                ? t("IELTS Academic · Luyện nghe", "IELTS Academic · Listening Practice")
                : "IELTS Academic · Writing, Speaking & Listening"}
            </span>
          </span>
        </div>
      </div>
      {googleNotice && !settingsOpen && <div className="storage-alert" role="status">
        <p>{googleNotice}</p>
        <button onClick={dismissNotice}>{t("Đóng", "Dismiss")}</button>
      </div>}
      <main id="main-content">
        {ready ? (
          children
        ) : (
          <div className="container loading-screen" role="status">
            <span className="loading-mark">
              <Feather size={28} />
            </span>
            <p>{t("Đang mở góc học tập của bạn…", "Opening your learning space…")}</p>
          </div>
        )}
      </main>
      <footer className="site-footer">
        <div className="container footer-inner">
          <div>
            <Link href="/" className="footer-brand">
              <Feather size={18} />
              BandCraft.
            </Link>
            <p>{t("Mỗi lần luyện, một bước tiến.", "Every practice, a step forward.")}</p>
          </div>
          <div className="footer-links">
            <Link href={inSpeaking ? "/speaking/guide" : "/writing/guide"}>
              <CircleHelp size={14} /> {t("Hướng dẫn rubric", "Rubric guide")}
            </Link>
            <button onClick={() => setSettingsOpen(true)}>
              <Settings2 size={14} /> {t("Cài đặt & dữ liệu", "Settings & data")}
            </button>
            <span>
              <ShieldCheck size={14} /> {t("POC · Không phải điểm thi chính thức", "POC · Not an official exam score")}
            </span>
          </div>
        </div>
      </footer>
      <SettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        account={account}
        googleEnabled={googleEnabled}
        googleNotice={googleNotice}
      />
    </>
  );
}
