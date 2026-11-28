import { ResetPasswordForm } from "@/components/password-forms";

export const metadata = { title: "Đặt mật khẩu mới" };

export default async function ResetPasswordPage({ searchParams }: {
  searchParams: Promise<{ token?: string | string[]; error?: string }>;
}) {
  const { token, error } = await searchParams;
  return <ResetPasswordForm token={!error && typeof token === "string" ? token : undefined} />;
}
