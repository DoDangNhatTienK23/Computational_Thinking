import { RubricGuide } from "@/components/rubric-guide";
import { requestLanguage } from "@/server/language";

export async function generateMetadata() {
  return { title: (await requestLanguage()).t("Hiểu rubric Task 2", "The Task 2 rubric") };
}
export default function GuidePage() {
  return <RubricGuide />;
}
