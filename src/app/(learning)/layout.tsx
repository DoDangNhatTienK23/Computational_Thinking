import { redirect } from "next/navigation";
import { isAdmin } from "@/auth/roles";
import { getSession, googleEnabled } from "@/auth/server";
import { AccountSession } from "@/components/account-session";
import { getPool } from "@/server/db";
import { loadAccount } from "@/server/repositories/account";
import { loadCatalog } from "@/server/repositories/catalog";

export default async function LearningLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  const [account, catalog] = await Promise.all([
    loadAccount(getPool(), session.user.id),
    loadCatalog(getPool()),
  ]);
  if (!account) redirect("/sign-in");
  return (
    <AccountSession
      key={session.user.id}
      user={{ id: session.user.id, name: session.user.name, email: session.user.email, isAdmin: isAdmin(session.user) }}
      googleEnabled={googleEnabled()}
      account={account}
      catalog={catalog}
    >
      {children}
    </AccountSession>
  );
}
