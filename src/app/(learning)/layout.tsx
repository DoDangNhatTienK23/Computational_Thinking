import { redirect } from "next/navigation";
import { isAdmin } from "@/auth/roles";
import { getSession, googleEnabled } from "@/auth/server";
import { AccountSession } from "@/components/account-session";
import { getPool } from "@/server/db";
import { loadAccount } from "@/server/repositories/account";
import { loadOpenSession } from "@/server/repositories/writing";

/** Chỉ tải dữ liệu dùng chung; dữ liệu của từng kỹ năng nằm ở layout của kỹ năng đó. */
export default async function LearningLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/welcome");
  // Quản trị viên chỉ dùng trang quản trị.
  if (isAdmin(session.user)) redirect("/admin");
  const [account, openSession] = await Promise.all([
    loadAccount(getPool(), session.user.id),
    loadOpenSession(getPool(), session.user.id),
  ]);
  if (!account) redirect("/sign-in");
  return (
    <AccountSession
      key={session.user.id}
      user={{ id: session.user.id, name: session.user.name, email: session.user.email }}
      googleEnabled={googleEnabled()}
      profile={account.profile}
      openSession={openSession}
    >
      {children}
    </AccountSession>
  );
}
