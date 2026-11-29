import { ExportView } from "@/components/export-view";
import { requestLanguage } from "@/server/language";

export async function generateMetadata() {
  return { title: (await requestLanguage()).t("Xuất hồ sơ học tập", "Export learning record") };
}
export default function ExportPage() {
  return <ExportView />;
}
