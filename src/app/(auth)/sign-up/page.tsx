import { redirect } from "next/navigation";
import { ensureAuthOrigin, getSession, googleEnabled } from "@/auth/server";
import { safeReturnTo } from "@/auth/redirect";
import { AuthForm } from "@/components/auth-form";
import { requestLanguage } from "@/server/language";

export async function generateMetadata() {
  return { title: (await requestLanguage()).t("Đăng ký", "Sign up") };
}

export default async function SignUpPage({ searchParams }: {
  searchParams: Promise<{ next?: string; error?: string | string[] }>;
}) {
  const params = await searchParams;
  await ensureAuthOrigin("/sign-up", params);
  const returnTo = safeReturnTo(params.next);
  if (await getSession()) redirect(returnTo);
  return <AuthForm mode="sign-up" googleEnabled={googleEnabled()} returnTo={returnTo} oauthError={params.error} />;
}
