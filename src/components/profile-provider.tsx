"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { Profile } from "@/domain/models";
import { rememberLanguage } from "@/domain/language";
import { sendProfile } from "@/services/account-api";
import { LanguageContext } from "./locale";

interface ProfileContextValue {
  profile: Profile;
  saveProfile: (profile: Profile) => Promise<boolean>;
}
const ProfileContext = createContext<ProfileContextValue | null>(null);

/** Hồ sơ người học (tên, band mục tiêu, ngày thi, ngôn ngữ): dùng chung cho mọi kỹ năng. */
export function ProfileProvider({ initial, children }: { initial: Profile; children: ReactNode }) {
  const [profile, setProfile] = useState(initial);
  // Trang đăng nhập sau khi đăng xuất vẫn dùng ngôn ngữ này.
  useEffect(() => rememberLanguage(profile.language), [profile.language]);
  const saveProfile = useCallback(async (next: Profile) => {
    try {
      setProfile(await sendProfile(next));
      return true;
    } catch {
      return false;
    }
  }, []);
  return (
    <ProfileContext.Provider value={{ profile, saveProfile }}>
      <LanguageContext.Provider value={profile.language}>{children}</LanguageContext.Provider>
    </ProfileContext.Provider>
  );
}

export function useProfile() {
  const context = useContext(ProfileContext);
  if (!context) throw new Error("ProfileProvider is required");
  return context;
}
