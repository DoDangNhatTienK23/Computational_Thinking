import { redirect } from "next/navigation";
import { isAdmin } from "@/auth/roles";
import { getSession, googleEnabled } from "@/auth/server";
import { AccountSession } from "@/components/account-session";
import { getPool } from "@/server/db";
import { loadAccount } from "@/server/repositories/account";
import { loadCatalog } from "@/server/repositories/catalog";
import { ensureSuggestions, loadPractice } from "@/server/repositories/practice";
import { loadSubmissions } from "@/server/repositories/submissions";
import { loadOpenSession } from "@/server/repositories/writing";

export default async function LearningLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  const account = await loadAccount(getPool(), session.user.id);
  if (!account) redirect("/sign-in");
  // Bù gợi ý bài luyện cho báo cáo mới nhất; lỗi ở đây không chặn việc mở trang.
  await ensureSuggestions(getPool(), session.user.id).catch((error) => console.error("Practice suggestions failed", error));
  const [catalog, openSession, submissions, practice] = await Promise.all([
    loadCatalog(getPool()),
    loadOpenSession(getPool(), session.user.id),
    loadSubmissions(getPool(), session.user.id),
    loadPractice(getPool(), session.user.id),
  ]);
  return (
    <AccountSession
      key={session.user.id}
      user={{ id: session.user.id, name: session.user.name, email: session.user.email, isAdmin: isAdmin(session.user) }}
      googleEnabled={googleEnabled()}
      account={account}
      catalog={catalog}
      openSession={openSession}
      submissions={submissions}
      practice={practice}
    >
      {children}
    </AccountSession>
  );
}
