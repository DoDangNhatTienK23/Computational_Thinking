import { Suspense } from "react";
import { LoadingText } from "@/components/guest-language";
import { ListeningPage } from "@/components/listening-page";
import { requestLanguage } from "@/server/language";

export async function generateMetadata() {
  return { title: (await requestLanguage()).t("Làm bài Listening", "Listening test") };
}

export default function ListeningTestPage() {
  return (
    <Suspense fallback={<LoadingText vi="Đang mở bài nghe…" en="Opening the listening test…" />}>
      <ListeningPage />
    </Suspense>
  );
}
