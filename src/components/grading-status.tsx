"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Clock3, FileText } from "lucide-react";
import { useCatalog } from "./catalog-provider";
import { useLocale } from "./locale";
import { useSubmissions } from "./submissions-provider";
import { Badge, Button } from "./ui";
import { countWords, formatDate, formatTime } from "@/domain/models";
import { UNGRADABLE_INPUT, type SubmissionRecord } from "@/domain/submissions";

/** Chờ lâu hơn mức này mà chưa có máy chấm nhận bài thì giải thích cho học viên. */
const SLOW_MS = 60000;

const failureTexts: Record<string, [string, string]> = {
  timeout: ["Dịch vụ chấm phản hồi quá lâu.", "The grading service took too long."],
  unavailable: ["Không kết nối được dịch vụ chấm.", "The grading service could not be reached."],
  invalid_schema: ["AI trả kết quả không đúng định dạng nên không được lưu.", "The AI returned an invalid result, so nothing was saved."],
  no_evidence: ["Nhận xét của AI không trích đúng đoạn nào trong bài nên không được lưu.", "The AI feedback did not quote your essay correctly, so nothing was saved."],
  rejected: ["Dịch vụ chấm không nhận bài này, có thể do bài quá dài.", "The grading service rejected this essay; it may be too long."],
  [UNGRADABLE_INPUT]: ["BandCraft chưa đọc được đủ nội dung tiếng Anh có nghĩa để chấm. Hãy viết lại bằng các câu tiếng Anh rõ ý rồi nộp bài mới.", "BandCraft could not identify enough intelligible English writing to grade. Rewrite it in clear English sentences and submit it again."],
};
const otherFailure: [string, string] = ["Có lỗi khi chấm hoặc lưu kết quả.", "Something went wrong while grading or saving the result."];

/** Trạng thái của một bài chưa có báo cáo. */
export function GradingStatus({ record }: { record: SubmissionRecord }) {
  const { getPrompt } = useCatalog();
  const { t } = useLocale();
  const { reassess, remove } = useSubmissions();
  const [slow, setSlow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  useEffect(() => {
    setSlow(false);
    if (record.status !== "queued") return;
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(timer);
  }, [record.id, record.status]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (problem) {
      setError(problem instanceof Error && problem.name !== "TypeError" && problem.name !== "TimeoutError"
        ? problem.message : t("Không kết nối được máy chủ. Hãy thử lại.", "Could not reach the server. Please try again."));
    } finally {
      setBusy(false);
    }
  }
  const failed = record.status === "failed";
  const ungradable = failed && record.errorCode === UNGRADABLE_INPUT;
  const reason = failureTexts[record.errorCode ?? ""] ?? otherFailure;

  return (
    <div className="container page-body">
      <section className="panel mx-auto max-w-xl p-6 sm:p-10">
        <FileText size={24} aria-hidden="true" />
        <p className="muted mt-3">{getPrompt(record.promptCode)?.title ?? t("Bài viết của bạn", "Your essay")}</p>
        <h1 className="mt-2" role="status">{failed
          ? ungradable ? t("Chưa thể chấm band", "Band score unavailable") : t("Chấm chưa thành công", "Grading did not succeed")
          : record.status === "running" ? t("Đang chấm bài của bạn", "Your essay is being graded") : t("Đã nộp bài, đang chờ chấm", "Essay submitted, waiting to be graded")}</h1>
        <p className="muted mt-3"><Clock3 size={16} className="inline mr-2" aria-hidden="true" />{t("Thời gian làm bài", "Writing time")} {formatTime(record.elapsedSeconds)} · {countWords(record.content)} {t("từ", "words")}</p>
        {failed ? (
          <p className="inline-warning mt-5" role="alert">{t(...reason)}</p>
        ) : (
          <p className="mt-5 border-t pt-4">{t("Chấm bài có thể mất vài phút. Bạn có thể đóng trang; báo cáo sẽ nằm trong lịch sử bài viết.", "Grading may take a few minutes. You can close this page; the report will appear in your essay history.")}</p>
        )}
        {slow && <p className="notice mt-4" role="status">{t("Máy chấm chưa nhận bài. Có thể máy chấm đang tắt hoặc đang bận; bài vẫn nằm trong hàng chờ.", "No grading machine has picked this up yet. It may be offline or busy; your essay stays in the queue.")}</p>}
        {failed && !record.canRetry && !ungradable && <p className="muted mt-3">{t("Bài này đã dùng hết số lượt chấm.", "This essay has used all its grading attempts.")}</p>}
        <details className="mt-4"><summary>{t("Xem bài đã nộp", "View the submitted essay")}</summary><p className="essay-font whitespace-pre-wrap mt-3" lang="en">{record.content}</p></details>
        {error && <p className="inline-warning mt-4" role="alert">{error}</p>}
        <div className="flex flex-wrap gap-3 mt-6">
          {ungradable && <Link className="btn btn-primary" href={`/writing/write?${new URLSearchParams({ prompt: record.promptCode, revision: record.id })}`}>{t("Tự sửa bài", "Revise your essay")}</Link>}
          {record.canRetry && <Button disabled={busy} onClick={() => void run(() => reassess(record.id))}>{t("Chấm lại", "Grade again")}</Button>}
          <Link className="btn btn-secondary" href="/writing/history">{t("Về danh sách bài viết", "Back to essay history")}</Link>
          {confirming
            ? <Button variant="danger" disabled={busy} onClick={() => void run(() => remove(record.id))}>{t("Xác nhận xóa vĩnh viễn", "Confirm permanent deletion")}</Button>
            : <Button variant="ghost" disabled={busy} onClick={() => setConfirming(true)}>{t("Xóa bài", "Delete essay")}</Button>}
        </div>
      </section>
    </div>
  );
}

/** Không hỏi được máy chủ về một bài: chưa thể kết luận bài đó có tồn tại hay không. */
export function LoadFailed({ onRetry }: { onRetry: () => void }) {
  const { t } = useLocale();
  return (
    <div className="container page-body">
      <div className="panel p-6">
        <p className="inline-warning" role="alert">{t("Chưa tải được bài viết vì không kết nối được máy chủ.", "The essay could not be loaded because the server is unreachable.")}</p>
        <Button className="mt-4" onClick={onRetry}>{t("Thử lại", "Retry")}</Button>
      </div>
    </div>
  );
}

/** Các bài đã nộp nhưng chưa có báo cáo. */
export function AwaitingEssays() {
  const { records } = useSubmissions();
  const { getPrompt } = useCatalog();
  const { language, t } = useLocale();
  const waiting = records.filter((record) => !record.report);
  if (!waiting.length) return null;
  return (
    <section className="panel p-6 my-5">
      <h2>{t("Bài đã nộp chưa có báo cáo", "Submitted essays without a report")}</h2>
      {waiting.map((record) => (
        <div key={record.id} className="flex items-center justify-between flex-wrap gap-3 mt-4">
          <span>{getPrompt(record.promptCode)?.title ?? record.promptCode} · {countWords(record.content)} {t("từ", "words")} · {formatDate(record.submittedAt, language)}</span>
          <span className="flex items-center gap-3">
            <Badge tone="amber">{record.errorCode === UNGRADABLE_INPUT ? t("Chưa thể chấm band", "Band score unavailable") : record.status === "failed" ? t("Chấm lỗi", "Failed") : record.status === "running" ? t("Đang chấm", "Grading") : t("Chờ chấm", "Queued")}</Badge>
            <Link className="text-link" href={`/writing/grading?id=${record.id}`}>{t("Xem trạng thái", "View status")}</Link>
          </span>
        </div>
      ))}
    </section>
  );
}
