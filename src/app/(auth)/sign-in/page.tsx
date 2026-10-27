import { redirect } from "next/navigation";
import { getSession, googleEnabled } from "@/auth/server";
import { safeReturnTo } from "@/auth/redirect";
import { AuthForm } from "@/components/auth-form";

export const metadata = { title: "Đăng nhập" };

export default async function SignInPage({ searchParams }: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const returnTo = safeReturnTo(params.next);
  if (await getSession()) redirect(returnTo);
  return <AuthForm mode="sign-in" googleEnabled={googleEnabled()} returnTo={returnTo} oauthError={params.error} />;
}
