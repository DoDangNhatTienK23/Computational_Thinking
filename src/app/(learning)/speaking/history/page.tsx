import { SpeakingHistory } from "@/components/speaking-history";
import { speakingPrompts } from "@/data/speaking-prompts";
import { requestLanguage } from "@/server/language";

export async function generateMetadata() {
  return { title: (await requestLanguage()).t("Lịch sử Speaking", "Speaking history") };
}
export default function SpeakingHistoryPage() {
  return <SpeakingHistory prompts={speakingPrompts} practiceEnabled={process.env.SPEAKING_PRACTICE_LOCAL === "1"} />;
}
