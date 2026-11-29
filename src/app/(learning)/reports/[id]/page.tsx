import { Suspense } from "react";
import { LoadingText } from "@/components/guest-language";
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
        <LoadingText vi="Đang mở phản hồi…" en="Opening feedback…" />
      }
    >
      <ReportDetail key={id} id={id} />
    </Suspense>
  );
}
