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
  if (!session) redirect("/welcome");
  // Quản trị viên chỉ dùng trang quản trị.
  if (isAdmin(session.user)) redirect("/admin");
  const account = await loadAccount(getPool(), session.user.id);
  if (!account) redirect("/sign-in");
  const [catalog, openSession, submissions, practice] = await Promise.all([
    loadCatalog(getPool()),
    loadOpenSession(getPool(), session.user.id),
    loadSubmissions(getPool(), session.user.id),
    // Bù gợi ý bài luyện cho báo cáo mới nhất rồi mới đọc; lỗi khi bù không chặn việc mở trang.
    ensureSuggestions(getPool(), session.user.id)
      .catch((error) => console.error("Practice suggestions failed", error))
      .then(() => loadPractice(getPool(), session.user.id)),
  ]);
  return (
    <AccountSession
      key={session.user.id}
      user={{ id: session.user.id, name: session.user.name, email: session.user.email }}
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
