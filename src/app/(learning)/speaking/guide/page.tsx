import { SpeakingGuide } from "@/components/speaking-guide";
import { requestLanguage } from "@/server/language";

export async function generateMetadata() {
  return { title: (await requestLanguage()).t("Tiêu chí chấm Speaking", "Speaking criteria") };
}
export default function SpeakingGuidePage() {
  return <SpeakingGuide />;
}
