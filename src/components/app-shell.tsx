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
  AlertTriangle,
  LogOut,
} from "lucide-react";
import { useLearning } from "./learning-provider";
import { SettingsDialog } from "./settings-dialog";
import type { AccountUser } from "./account-session";
import { useLocale } from "./locale";
import { googleOAuthError } from "@/auth/oauth-errors";

const nav = [
  { href: "/", label: "Tổng quan", en: "Overview" },
  { href: "/workspace", label: "Phòng viết", en: "Writing room" },
  { href: "/reports", label: "Phản hồi", en: "Feedback" },
  { href: "/library", label: "Thư viện đề", en: "Prompt library" },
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
  const { state, ready, storageError } = useLearning();
  const { language, t } = useLocale();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [googleResult, setGoogleResult] = useState<{ linked: boolean; errors: string[] } | null>(null);
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  useEffect(() => {
    if (!ready) return;
    const url = new URL(window.location.href);
    const google = url.searchParams.get("google");
    if (google === "linked" || google === "link-error") {
      setGoogleResult({ linked: google === "linked", errors: url.searchParams.getAll("error") });
      setSettingsOpen(true);
      url.searchParams.delete("google");
      url.searchParams.delete("error");
    }
    if (url.searchParams.get("setup") === "profile") {
      setSettingsOpen(true);
      url.searchParams.delete("setup");
    }
    window.history.replaceState(window.history.state, "", url);
  }, [ready]);
  const googleNotice = googleResult
    ? googleResult.linked
      ? t("Xem trạng thái liên kết Google trong Cài đặt.", "Check your Google linking status in Settings.")
      : googleOAuthError(googleResult.errors.length ? googleResult.errors : "google", language)
    : undefined;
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
            <span className="brand-tag">TASK 2</span>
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
            <button
              className="target-chip"
              onClick={() => setSettingsOpen(true)}
              aria-label={t("Đổi band mục tiêu", "Change target band")}
            >
              <span>{t("Mục tiêu", "Target")}</span>
              <strong>{state.profile.targetBand.toFixed(1)}</strong>
            </button>
            <Link href="/library" className="btn btn-primary header-write">
              <Plus size={16} /> {t("Bài viết mới", "New essay")}
            </Link>
            <span className="header-divider" />
            <button
              className="avatar"
              onClick={() => setSettingsOpen(true)}
              aria-label={t("Cài đặt hồ sơ", "Profile settings")}
              title={state.profile.privateProfile ? undefined : state.profile.name}
            >
              {state.profile.privateProfile ? "BC" : state.profile.name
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
                if (storageError) {
                  if (!window.confirm(t("Có thay đổi chưa lưu. Hãy hủy và xuất bản sao nếu cần giữ. Bạn vẫn muốn đăng xuất?", "Some changes could not be saved. Cancel and export a backup to keep them. Sign out anyway?"))) return;
                } else if (state.draft && !window.confirm(t("Bài đang viết đã được lưu trên trình duyệt này. Bạn có thể tiếp tục sau khi đăng nhập lại. Đồng hồ thi thử vẫn chạy. Đăng xuất?", "Your draft is saved in this browser. You can resume after signing in again. The exam timer keeps running. Sign out?"))) return;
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
                className={pathname === item.href ? "active" : ""}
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
            {pathname === "/classroom"
              ? t("Không gian giáo viên · Xem trước", "Teacher space · Preview")
              : pathname.startsWith("/prototype/admin")
                ? t("Quản trị · Nguyên mẫu", "Administration · Prototype")
                : t("Không gian tự học", "Independent learning")}{" "}
            <span className="context-slash">/</span>
            <span className="context-detail">
              IELTS Academic · Writing Task 2
            </span>
          </span>
          <Link
            href={pathname === "/classroom" ? "/" : "/classroom"}
            className="flex items-center gap-1.5"
          >
            {pathname === "/classroom"
              ? t("Về không gian tự học", "Back to learning")
              : t("Không gian giáo viên", "Teacher space")}{" "}
            <ArrowUpRight size={12} />
          </Link>
        </div>
      </div>
      {googleResult && !settingsOpen && <div className="storage-alert" role="status">
        <p>{googleNotice}</p>
        <button onClick={() => setGoogleResult(null)}>{t("Đóng", "Dismiss")}</button>
      </div>}
      {storageError && (
        <div className="storage-alert" role="alert">
          <AlertTriangle size={20} />
          <p>{storageError}</p>
          <button onClick={() => setSettingsOpen(true)}>{t("Mở cài đặt", "Open settings")}</button>
        </div>
      )}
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
            <p>{t("Mỗi lần viết, một bước tiến.", "Every essay, a step forward.")}</p>
          </div>
          <div className="footer-links">
            <Link href="/guide">
              <CircleHelp size={14} /> {t("Hướng dẫn rubric", "Rubric guide")}
            </Link>
            <button onClick={() => setSettingsOpen(true)}>
              <Settings2 size={14} /> {t("Cài đặt & dữ liệu", "Settings & data")}
            </button>
            <Link href="/prototype/admin">{t("Quản trị · Nguyên mẫu", "Administration · Prototype")}</Link>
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
