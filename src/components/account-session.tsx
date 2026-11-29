"use client";

import type { ReactNode } from "react";
import { SessionGate } from "./session-gate";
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

export interface AccountUser { id: string; name: string; email: string }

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
  return (
    <SessionGate userId={user.id} language={account.profile.language}>
      {({ signOut, signingOut }) => (
        <CatalogProvider catalog={catalog}>
          <SubmissionsProvider key={user.id} initial={submissions}>
            <LearningProvider key={user.id} account={account} practice={practice}>
              <WritingSessionProvider key={user.id} userId={user.id} initial={openSession}>
                <AppShell account={user} googleEnabled={googleEnabled} onSignOut={signOut} signingOut={signingOut}>
                  {children}
                </AppShell>
              </WritingSessionProvider>
            </LearningProvider>
          </SubmissionsProvider>
        </CatalogProvider>
      )}
    </SessionGate>
  );
}
