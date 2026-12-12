import { SkillTabs } from "@/components/skill-tabs";

export default function SpeakingLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SkillTabs skill="speaking" />
      {children}
    </>
  );
}
