import { ListeningHistory } from "@/components/listening-history";
import { requestLanguage } from "@/server/language";

export async function generateMetadata() {
  return { title: (await requestLanguage()).t("Lịch sử Listening", "Listening history") };
}

export default function ListeningHistoryPage() {
  return <ListeningHistory />;
}
