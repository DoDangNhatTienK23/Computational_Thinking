import { SkillTabs } from "@/components/skill-tabs";

export default function ListeningLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SkillTabs skill="listening" />
      {children}
    </>
  );
}
