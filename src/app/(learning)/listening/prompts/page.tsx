import { ListeningLibrary } from "@/components/listening-library";
import { requestLanguage } from "@/server/language";

export async function generateMetadata() {
  return { title: (await requestLanguage()).t("Đề Listening", "Listening tests") };
}

export default function ListeningPromptsPage() {
  return <ListeningLibrary />;
}
