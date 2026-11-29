"use client";

import { useLearning } from "./learning-provider";

export function useLocale() {
  const language = useLearning().profile.language;
  return { language, t: (vi: string, en: string) => language === "en" ? en : vi };
}
