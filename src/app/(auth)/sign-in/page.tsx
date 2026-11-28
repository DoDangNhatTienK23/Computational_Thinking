import { redirect } from "next/navigation";
import { ensureAuthOrigin, getSession, googleEnabled, passwordResetEnabled } from "@/auth/server";
import { safeReturnTo } from "@/auth/redirect";
import { AuthForm } from "@/components/auth-form";

export const metadata = { title: "Đăng nhập" };

export default async function SignInPage({ searchParams }: {
  searchParams: Promise<{ next?: string; error?: string | string[] }>;
}) {
  const params = await searchParams;
  await ensureAuthOrigin("/sign-in", params);
  const returnTo = safeReturnTo(params.next);
  if (await getSession()) {
    if (params.error) {
      const query = new URLSearchParams({ google: "link-error" });
      for (const error of Array.isArray(params.error) ? params.error : [params.error]) query.append("error", error);
      redirect(`/?${query}`);
    }
    redirect(returnTo);
  }
  // Google chưa có tài khoản: chuyển sang đăng ký, không tạo ngầm.
  if ([params.error].flat().includes("signup_disabled"))
    redirect(`/sign-up?${new URLSearchParams({ next: returnTo, error: "signup_disabled" })}`);
  return <AuthForm mode="sign-in" resetEnabled={passwordResetEnabled()} googleEnabled={googleEnabled()} returnTo={returnTo} oauthError={params.error} />;
}
