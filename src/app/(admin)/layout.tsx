import { redirect } from "next/navigation";
import { isAdmin } from "@/auth/roles";
import { getSession, googleEnabled } from "@/auth/server";
import { AdminSession } from "@/components/admin/shell";
import { getPool } from "@/server/db";
import { loadAccount } from "@/server/repositories/account";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/welcome");
  // Học viên, hoặc tài khoản đã bị khóa, được trang chủ xử lý tiếp.
  if (!isAdmin(session.user)) redirect("/");
  const account = await loadAccount(getPool(), session.user.id);
  if (!account) redirect("/sign-in");
  return (
    <AdminSession
      key={session.user.id}
      user={{ id: session.user.id, email: session.user.email }}
      profile={account.profile}
      googleEnabled={googleEnabled()}
    >
      {children}
    </AdminSession>
  );
}
