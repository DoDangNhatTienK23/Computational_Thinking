import "server-only";

import { cookies } from "next/headers";
import { LANGUAGE_COOKIE, toLanguage, translator } from "@/domain/language";

export async function requestLanguage() {
  const language = toLanguage((await cookies()).get(LANGUAGE_COOKIE)?.value);
  return { language, t: translator(language) };
}
