"use client";

import { useLearning } from "./learning-provider";

export function useLocale() {
  const { state } = useLearning();
  const language = state.profile.language;
  return { language, t: (vi: string, en: string) => language === "en" ? en : vi };
}
