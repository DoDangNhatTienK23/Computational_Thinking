import { ListeningGuide } from "@/components/listening-guide";
import { requestLanguage } from "@/server/language";

export async function generateMetadata() {
  return { title: (await requestLanguage()).t("Hướng dẫn chấm điểm Listening", "Listening scoring guide") };
}

export default function ListeningGuidePage() {
  return <ListeningGuide />;
}
