import { Suspense } from "react";
import { Workspace } from "@/components/workspace";
export default function WorkspacePage() {
  return (
    <Suspense
      fallback={
        <div className="container loading-screen">Đang mở phòng viết…</div>
      }
    >
      <Workspace />
    </Suspense>
  );
}
