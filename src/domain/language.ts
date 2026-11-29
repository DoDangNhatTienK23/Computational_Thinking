export type Language = "vi" | "en";
/** Ngôn ngữ đang chọn trên trình duyệt này, để máy chủ và trang chưa đăng nhập dùng đúng. */
export const LANGUAGE_COOKIE = "bc-lang";

export const toLanguage = (value: unknown): Language => value === "en" ? "en" : "vi";
export const translator = (language: Language) => (vi: string, en: string) => language === "en" ? en : vi;

export function languageFromCookies(header: string | null | undefined): Language {
  return toLanguage(header?.match(new RegExp(`(?:^|;\\s*)${LANGUAGE_COOKIE}=(\\w+)`))?.[1]);
}

/** Chỉ gọi ở trình duyệt. */
export function rememberLanguage(language: Language) {
  document.cookie = `${LANGUAGE_COOKIE}=${language}; path=/; max-age=31536000; samesite=lax`;
}
