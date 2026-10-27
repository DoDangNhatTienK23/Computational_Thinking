import { Suspense } from "react";
import { PracticeSession } from "@/components/practice-session";
export default function PracticePage() {
  return (
    <Suspense
      fallback={
        <div className="container loading-screen">Đang mở bài luyện…</div>
      }
    >
      <PracticeSession />
    </Suspense>
  );
}
