"use client";

import { useEffect, useState, type ReactNode } from "react";
import { authClient } from "@/auth/client";
import { LearningProvider } from "./learning-provider";
import { SubmissionsProvider } from "./submissions-provider";
import type { SubmissionRecord } from "@/domain/submissions";
import type { PracticeData } from "@/domain/practice";
import { AppShell } from "./app-shell";
import { CatalogProvider } from "./catalog-provider";
import type { Catalog } from "@/domain/content";
import type { SessionView } from "@/domain/writing";
import { WritingSessionProvider } from "./writing-session";
import type { AccountData } from "@/server/repositories/account";

export interface AccountUser { id: string; name: string; email: string; isAdmin: boolean }

export function AccountSession({ user, account, catalog, openSession, submissions, practice, googleEnabled, children }: {
  user: AccountUser;
  account: AccountData;
  catalog: Catalog;
  openSession: SessionView | null;
  submissions: SubmissionRecord[];
  practice: PracticeData;
  googleEnabled: boolean;
  children: ReactNode;
}) {
  const { data, isPending, error } = authClient.useSession();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");
  useEffect(() => {
    if (!isPending && !error && (!data || data.user.id !== user.id))
      window.location.replace(data ? "/" : "/sign-in");
  }, [data, isPending, error, user.id]);

  async function signOut() {
    setSigningOut(true);
    setSignOutError("");
    try {
      const result = await authClient.signOut();
      if (result.error) throw new Error("Sign out failed");
      window.location.replace("/sign-in");
    } catch {
      setSigningOut(false);
      setSignOutError("Chưa đăng xuất được. Hãy kiểm tra kết nối và thử lại.");
    }
  }

  const sessionReady = !isPending && !error && data?.user.id === user.id;
  return (
    <>
      {!sessionReady && <main className="container loading-screen" role={error ? "alert" : "status"}>
        {error ? "Chưa kiểm tra được phiên đăng nhập. Đang chờ kết nối để thử lại…" : "Đang kiểm tra đăng nhập…"}
      </main>}
      {/* Keep unsaved edits mounted while a temporary session check fails. */}
      <div hidden={!sessionReady} inert={!sessionReady}>
        <CatalogProvider catalog={catalog}>
          <SubmissionsProvider key={user.id} initial={submissions}>
          <LearningProvider key={user.id} account={account} practice={practice}>
            <WritingSessionProvider key={user.id} userId={user.id} initial={openSession}>
            {signOutError && <p className="storage-alert" role="alert">{signOutError}</p>}
            <AppShell account={user} googleEnabled={googleEnabled} onSignOut={signOut} signingOut={signingOut}>
              {children}
            </AppShell>
            </WritingSessionProvider>
          </LearningProvider>
          </SubmissionsProvider>
        </CatalogProvider>
      </div>
    </>
  );
}
