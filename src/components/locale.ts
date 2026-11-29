"use client";

import { createContext, useContext, useMemo } from "react";
import { translator, type Language } from "@/domain/language";

export type { Language };
/** Do khung học viên, khung quản trị hoặc trang chưa đăng nhập cung cấp. */
export const LanguageContext = createContext<Language>("vi");

export function useLocale() {
  const language = useContext(LanguageContext);
  return useMemo(() => ({ language, t: translator(language) }), [language]);
}
