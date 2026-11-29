import { Suspense } from "react";
import { LoadingText } from "@/components/guest-language";
import { PracticeSession } from "@/components/practice-session";
export default function PracticePage() {
  return (
    <Suspense
      fallback={
        <LoadingText vi="Đang mở bài luyện…" en="Opening practice…" />
      }
    >
      <PracticeSession />
    </Suspense>
  );
}
