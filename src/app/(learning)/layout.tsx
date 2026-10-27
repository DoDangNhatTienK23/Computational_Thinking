import { redirect } from "next/navigation";
import { getSession, googleEnabled } from "@/auth/server";
import { AccountSession } from "@/components/account-session";

export default async function LearningLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/sign-in");
  return (
    <AccountSession
      key={session.user.id}
      user={{ id: session.user.id, name: session.user.name, email: session.user.email }}
      googleEnabled={googleEnabled()}
    >
      {children}
    </AccountSession>
  );
}
