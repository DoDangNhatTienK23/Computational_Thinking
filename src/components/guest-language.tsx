"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Languages } from "lucide-react";
import { languageFromCookies, rememberLanguage, type Language } from "@/domain/language";
import { LanguageContext, useLocale } from "./locale";

/** Ngôn ngữ cho trang chưa đăng nhập, lấy từ cookie đã lưu. */
export function GuestLanguage({ initial, children }: { initial: Language; children: ReactNode }) {
  const [language, setLanguage] = useState(initial);
  useEffect(() => setLanguage(initial), [initial]);
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  return <LanguageContext.Provider value={language}>{children}</LanguageContext.Provider>;
}

export function LanguageSwitch({ className = "" }: { className?: string }) {
  const router = useRouter();
  const { language } = useLocale();
  const next = language === "en" ? "vi" : "en";
  return (
    <button type="button" className={`switch-button ${className}`} lang={next}
      onClick={() => {
        rememberLanguage(next);
        router.refresh(); // máy chủ dựng lại trang theo ngôn ngữ mới
      }}>
      <Languages size={15} aria-hidden="true" />{next === "en" ? "English" : "Tiếng Việt"}
    </button>
  );
}

/** Cho trang lỗi, nằm ngoài mọi khung: đọc cookie sau khi hiện. */
export function CookieLanguage({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>("vi");
  useEffect(() => setLanguage(languageFromCookies(document.cookie)), []);
  return <LanguageContext.Provider value={language}>{children}</LanguageContext.Provider>;
}

export function LoadingText({ vi, en }: { vi: string; en: string }) {
  const { t } = useLocale();
  return <div className="container loading-screen" role="status">{t(vi, en)}</div>;
}
