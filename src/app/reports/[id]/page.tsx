import { Suspense } from "react";
import { ReportDetail } from "@/components/report-detail";
export default async function ReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense
      fallback={
        <div className="container loading-screen">Đang mở phản hồi…</div>
      }
    >
      <ReportDetail key={id} id={id} />
    </Suspense>
  );
}
