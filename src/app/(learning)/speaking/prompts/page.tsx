import { SpeakingPromptList } from "@/components/speaking-prompt-list";
import { speakingPrompts } from "@/data/speaking-prompts";
import { requestLanguage } from "@/server/language";

export async function generateMetadata() {
  return { title: (await requestLanguage()).t("Đề Speaking", "Speaking prompts") };
}
export default function SpeakingPromptsPage() {
  return <SpeakingPromptList prompts={speakingPrompts} />;
}
