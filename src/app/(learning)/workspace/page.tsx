import { Suspense } from "react";
import { LoadingText } from "@/components/guest-language";
import { Workspace } from "@/components/workspace";
export default function WorkspacePage() {
  return (
    <Suspense
      fallback={
        <LoadingText vi="Đang mở phòng viết…" en="Opening the writing room…" />
      }
    >
      <Workspace />
    </Suspense>
  );
}
