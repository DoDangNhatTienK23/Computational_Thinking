import { Suspense } from "react";
import { LoadingText } from "@/components/guest-language";
import { ListeningPage } from "@/components/listening-page";

export default function ListeningRoute() {
  return (
    <Suspense
      fallback={
        <LoadingText vi="Đang mở luyện nghe…" en="Opening listening practice…" />
      }
    >
      <ListeningPage />
    </Suspense>
  );
}
