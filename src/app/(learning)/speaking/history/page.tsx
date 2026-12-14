import { SpeakingHistory } from "@/components/speaking-history";
import { speakingPrompts } from "@/data/speaking-prompts";
import { requestLanguage } from "@/server/language";
import { speakingPracticeConfig } from "@/server/speaking/practice-config";

export async function generateMetadata() {
  return { title: (await requestLanguage()).t("Lịch sử Speaking", "Speaking history") };
}
export default function SpeakingHistoryPage() {
  return <SpeakingHistory prompts={speakingPrompts} practiceEnabled={speakingPracticeConfig() !== null} />;
}
