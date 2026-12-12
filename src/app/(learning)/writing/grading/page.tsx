"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { GradingStatus, LoadFailed } from "@/components/grading-status";
import { useLocale } from "@/components/locale";
import { useSubmissions } from "@/components/submissions-provider";
import { EmptyState } from "@/components/ui";
import { isPending } from "@/domain/submissions";

function Grading() {
  const { records, open } = useSubmissions();
  const { t } = useLocale();
  const router = useRouter();
  const requested = useSearchParams().get("id");
  const record = requested ? records.find((item) => item.id === requested) : records.find(isPending);
  const [looked, setLooked] = useState("");
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const missing = !!requested && !record;

  useEffect(() => {
    if (!missing) return;
    setFailed(false);
    void open(requested!).catch(() => setFailed(true)).finally(() => setLooked(requested!));
  }, [missing, requested, open, attempt]);
  const done = record?.report ? record.id : "";
  useEffect(() => {
    if (done) router.replace(`/writing/history/${done}`);
  }, [done, router]);

  if (done || (missing && looked !== requested))
    return <div className="container loading-screen" role="status">{t("Đang mở kết quả…", "Opening your result…")}</div>;
  if (!record && failed) return <LoadFailed onRetry={() => { setLooked(""); setAttempt((value) => value + 1); }} />;
  if (!record) return (
    <div className="container page-body">
      <div className="panel">
        <EmptyState title={t("Không có bài chờ chấm", "No essay awaiting grading")} description={t("Nộp bài từ phòng viết, hoặc xem các bài đã nộp trong lịch sử.", "Submit an essay from the writing room, or check your essay history.")} href="/writing/history" label={t("Xem lịch sử bài viết", "View essay history")} />
      </div>
    </div>
  );
  return <GradingStatus key={record.id} record={record} />;
}

export default function GradingPage() {
  return <Suspense><Grading /></Suspense>;
}
