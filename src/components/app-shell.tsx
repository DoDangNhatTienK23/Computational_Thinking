"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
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

const nav = [
  { href: "/", label: "Tổng quan" },
  { href: "/workspace", label: "Phòng viết" },
  { href: "/reports", label: "Phản hồi" },
  { href: "/library", label: "Thư viện đề" },
  { href: "/plan", label: "Lộ trình" },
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
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  return (
    <>
      <a className="skip-link" href="#main-content">
        Chuyển đến nội dung chính
      </a>
      <header className="site-header">
        <div className="header-inner">
          <Link href="/" className="brand" aria-label="BandCraft — Trang chủ">
            <span className="brand-mark">
              <Feather size={21} strokeWidth={1.8} />
            </span>
            <span>
              BandCraft<span className="brand-dot">.</span>
            </span>
            <span className="brand-tag">TASK 2</span>
          </Link>
          <nav className="desktop-nav" aria-label="Điều hướng chính">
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
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="header-actions">
            <button
              className="target-chip"
              onClick={() => setSettingsOpen(true)}
              aria-label="Đổi band mục tiêu"
            >
              <span>Mục tiêu</span>
              <strong>{state.profile.targetBand.toFixed(1)}</strong>
            </button>
            <Link href="/library" className="btn btn-primary header-write">
              <Plus size={16} /> Bài viết mới
            </Link>
            <span className="header-divider" />
            <button
              className="avatar"
              onClick={() => setSettingsOpen(true)}
              aria-label="Cài đặt hồ sơ"
            >
              {state.profile.name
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
              aria-label="Mở điều hướng"
            >
              {mobileOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
            <button
              className="icon-button"
              aria-label="Đăng xuất"
              title="Đăng xuất"
              disabled={signingOut}
              onClick={() => {
                if (storageError && !window.confirm("Có thay đổi chưa lưu. Hãy hủy và xuất bản sao nếu cần giữ. Bạn vẫn muốn đăng xuất?")) return;
                void onSignOut();
              }}
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
        {mobileOpen && (
          <nav className="mobile-nav" aria-label="Điều hướng trên điện thoại">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={pathname === item.href ? "active" : ""}
              >
                {item.label}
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
              ? "Không gian giáo viên · Xem trước"
              : "Không gian tự học"}{" "}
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
              ? "Về không gian tự học"
              : "Không gian giáo viên"}{" "}
            <ArrowUpRight size={12} />
          </Link>
        </div>
      </div>
      {storageError && (
        <div className="storage-alert" role="alert">
          <AlertTriangle size={20} />
          <p>{storageError}</p>
          <button onClick={() => setSettingsOpen(true)}>Mở cài đặt</button>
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
            <p>Đang mở góc học tập của bạn…</p>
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
            <p>Mỗi lần viết, một bước tiến.</p>
          </div>
          <div className="footer-links">
            <Link href="/guide">
              <CircleHelp size={14} /> Hướng dẫn rubric
            </Link>
            <button onClick={() => setSettingsOpen(true)}>
              <Settings2 size={14} /> Cài đặt & dữ liệu
            </button>
            <span>
              <ShieldCheck size={14} /> POC · Không phải điểm thi chính thức
            </span>
          </div>
        </div>
      </footer>
      <SettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        account={account}
        googleEnabled={googleEnabled}
      />
    </>
  );
}
