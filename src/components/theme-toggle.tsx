"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { THEME_KEY, type Theme } from "@/domain/theme";
import { useLocale } from "./locale";

const useBrowserLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

function stored(): Theme {
  try {
    return window.localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
  }
}

/** Nút gạt sáng/tối. Lựa chọn nhớ theo trình duyệt. */
export function ThemeToggle() {
  const { t } = useLocale();
  const [theme, setTheme] = useState<Theme>("light");
  useBrowserLayoutEffect(() => {
    const current = stored();
    document.documentElement.dataset.theme = current;
    setTheme(current);
    // Đổi ở tab khác thì tab này đổi theo.
    const sync = (event: StorageEvent) => {
      if (event.key !== THEME_KEY) return;
      const next = stored();
      document.documentElement.dataset.theme = next;
      setTheme(next);
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  const dark = theme === "dark";
  const label = t("Giao diện tối", "Dark mode");
  return (
    <button type="button" role="switch" aria-checked={dark} aria-label={label} title={label} className="theme-toggle"
      onClick={() => {
        const next: Theme = dark ? "light" : "dark";
        document.documentElement.dataset.theme = next;
        setTheme(next);
        try { window.localStorage.setItem(THEME_KEY, next); } catch { /* Trình duyệt chặn lưu: chỉ đổi lần này. */ }
      }}>
      <span className="theme-toggle-knob">{dark ? <Moon size={11} /> : <Sun size={11} />}</span>
    </button>
  );
}
