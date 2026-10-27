import { redirect } from "next/navigation";
import { getSession, googleEnabled } from "@/auth/server";
import { safeReturnTo } from "@/auth/redirect";
import { AuthForm } from "@/components/auth-form";

export const metadata = { title: "Đăng ký" };

export default async function SignUpPage({ searchParams }: {
  searchParams: Promise<{ next?: string }>;
}) {
  const returnTo = safeReturnTo((await searchParams).next);
  if (await getSession()) redirect(returnTo);
  return <AuthForm mode="sign-up" googleEnabled={googleEnabled()} returnTo={returnTo} />;
}
