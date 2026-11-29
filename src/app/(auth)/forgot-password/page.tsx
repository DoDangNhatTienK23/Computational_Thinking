import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ensureAuthOrigin, getSession, passwordResetEnabled } from "@/auth/server";
import { ForgotPasswordForm } from "@/components/password-forms";
import { requestLanguage } from "@/server/language";

export async function generateMetadata() {
  return { title: (await requestLanguage()).t("Quên mật khẩu", "Forgot password") };
}

export default async function ForgotPasswordPage() {
  await connection(); // phụ thuộc phiên và biến môi trường: không dựng sẵn lúc build
  await ensureAuthOrigin("/forgot-password", {});
  if (await getSession()) redirect("/");
  return <ForgotPasswordForm enabled={passwordResetEnabled()} />;
}
