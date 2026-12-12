import { SkillTabs } from "@/components/skill-tabs";
import { WritingData } from "@/components/writing-data";

export default function WritingLayout({ children }: { children: React.ReactNode }) {
  return (
    <WritingData>
      <SkillTabs skill="writing" />
      {children}
    </WritingData>
  );
}
