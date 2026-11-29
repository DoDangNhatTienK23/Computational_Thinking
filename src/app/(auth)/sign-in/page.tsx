import { redirect } from "next/navigation";
import { ensureAuthOrigin, getSession, googleEnabled, passwordResetEnabled } from "@/auth/server";
import { safeReturnTo } from "@/auth/redirect";
import { isActive, isAdmin } from "@/auth/roles";
import { AuthForm } from "@/components/auth-form";
import { requestLanguage } from "@/server/language";

export async function generateMetadata() {
  return { title: (await requestLanguage()).t("Đăng nhập", "Sign in") };
}

export default async function SignInPage({ searchParams }: {
  searchParams: Promise<{ next?: string; error?: string | string[] }>;
}) {
  const params = await searchParams;
  await ensureAuthOrigin("/sign-in", params);
  const returnTo = safeReturnTo(params.next);
  const session = await getSession();
  // Còn phiên nhưng tài khoản đã bị khóa thì ở lại đây: chuyển về trang học sẽ lặp vô hạn.
  const blocked = Boolean(session) && !isActive(session?.user);
  if (session && !blocked) {
    if (params.error) {
      const query = new URLSearchParams({ google: "link-error" });
      for (const error of Array.isArray(params.error) ? params.error : [params.error]) query.append("error", error);
      redirect(`${isAdmin(session.user) ? "/admin" : "/"}?${query}`);
    }
    redirect(returnTo);
  }
  // Google chưa có tài khoản: chuyển sang đăng ký, không tạo ngầm.
  if ([params.error].flat().includes("signup_disabled"))
    redirect(`/sign-up?${new URLSearchParams({ next: returnTo, error: "signup_disabled" })}`);
  return <AuthForm mode="sign-in" resetEnabled={passwordResetEnabled()} googleEnabled={googleEnabled()} returnTo={returnTo} oauthError={blocked ? "account_unavailable" : params.error} />;
}
