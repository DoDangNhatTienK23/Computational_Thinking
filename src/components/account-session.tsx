"use client";

import type { ReactNode } from "react";
import { SessionGate } from "./session-gate";
import { ProfileProvider } from "./profile-provider";
import { AppShell } from "./app-shell";
import type { Profile } from "@/domain/models";
import type { SessionView } from "@/domain/writing";
import { WritingSessionProvider } from "./writing-session";

export interface AccountUser { id: string; name: string; email: string }

/**
 * Phần dùng chung cho mọi kỹ năng: phiên đăng nhập, hồ sơ, khung điều hướng.
 * Dữ liệu riêng của từng kỹ năng được tải ở layout của kỹ năng đó.
 * Phiên viết đang mở nằm ở đây vì đồng hồ vẫn chạy khi người học sang kỹ năng khác.
 */
export function AccountSession({ user, profile, openSession, googleEnabled, children }: {
  user: AccountUser;
  profile: Profile;
  openSession: SessionView | null;
  googleEnabled: boolean;
  children: ReactNode;
}) {
  return (
    <SessionGate userId={user.id} language={profile.language}>
      {({ signOut, signingOut }) => (
        <ProfileProvider key={user.id} initial={profile}>
          <WritingSessionProvider key={user.id} userId={user.id} initial={openSession}>
            <AppShell account={user} googleEnabled={googleEnabled} onSignOut={signOut} signingOut={signingOut}>
              {children}
            </AppShell>
          </WritingSessionProvider>
        </ProfileProvider>
      )}
    </SessionGate>
  );
}
