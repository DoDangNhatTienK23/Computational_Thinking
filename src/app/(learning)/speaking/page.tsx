import { SpeakingHome } from "@/components/speaking-home";
import { speakingPrompts } from "@/data/speaking-prompts";
import { requestLanguage } from "@/server/language";

export async function generateMetadata() {
  return { title: (await requestLanguage()).t("Tổng quan Speaking", "Speaking overview") };
}
export default function SpeakingPage() {
  return <SpeakingHome prompts={speakingPrompts} />;
}
