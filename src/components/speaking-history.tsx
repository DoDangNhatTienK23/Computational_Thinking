"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useLocale } from "./locale";
import { Badge, Button } from "./ui";
import { formatDate, formatTime } from "@/domain/models";
import { criterionNames } from "@/domain/skills";
import { speakingErrorText, speakingReport } from "@/domain/speaking-result";
import type { SpeakingAttemptView, SpeakingPrompt } from "@/domain/speaking";
import { fetchSpeakingAttempts, removeSpeakingAttempt } from "@/services/speaking-api";

const POLL_MS = 4000;
const statusLabel = (status: SpeakingAttemptView["status"]): [string, string] =>
  status === "succeeded" ? ["Đã chấm", "Graded"] : status === "failed" ? ["Chấm lỗi", "Failed"] : status === "running" ? ["Đang chấm", "Grading"] : ["Chờ chấm", "Queued"];

/** Lịch sử bản ghi Speaking: trạng thái chấm, nghe lại, bản chép lời, điểm và xóa. */
export function SpeakingHistory({ prompts }: { prompts: SpeakingPrompt[] }) {
  const { language, t } = useLocale();
  const [attempts, setAttempts] = useState<SpeakingAttemptView[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setAttempts(await fetchSpeakingAttempts());
    } catch { /* Giữ danh sách cũ; lần hỏi sau sẽ thử lại. */ }
    setLoaded(true);
  }, []);
  useEffect(() => { void load(); }, [load]);
  // Hỏi lại định kỳ khi còn bản ghi đang chờ hoặc đang chấm.
  const pending = attempts.some((item) => item.status === "queued" || item.status === "running");
  useEffect(() => {
    if (!pending) return;
    const timer = setInterval(() => void load(), POLL_MS);
    return () => clearInterval(timer);
  }, [pending, load]);

  async function remove(id: string) {
    setBusy(true);
    setError("");
    try {
      await removeSpeakingAttempt(id);
      setAttempts((current) => current.filter((item) => item.id !== id));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "");
    } finally {
      setBusy(false);
    }
  }
  const title = (code: string) => prompts.find((item) => item.code === code)?.title ?? code;

  return (
    <div className="container page-body">
      <h1>{t("Lịch sử Speaking", "Speaking history")}</h1>
      <p className="muted mt-2">{t(
        "Điểm Speaking chỉ là ước lượng, có thể sai và không phải điểm thi chính thức.",
        "Speaking scores are estimates, may be wrong and are not official exam scores.",
      )}</p>
      <p className="mt-3"><Link className="btn btn-primary" href="/speaking">{t("Ghi âm bài mới", "Record a new answer")}</Link></p>
      {error && <p className="inline-warning mt-4" role="alert">{error}</p>}
      <section className="panel p-6 mt-5">
        <h2>{t("Bản ghi của bạn", "Your recordings")}</h2>
        {!loaded && <p className="muted mt-3">{t("Đang tải…", "Loading…")}</p>}
        {loaded && !attempts.length && <p className="muted mt-3">{t("Chưa có bản ghi nào.", "No recordings yet.")}</p>}
        {attempts.map((item) => {
          return (
            <article key={item.id} className="mt-5 border-t pt-4">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <span>{title(item.promptCode)} · {formatDate(item.createdAt, language)} · {formatTime(Math.round(item.audioSeconds))}</span>
                <Badge tone={item.status === "succeeded" ? "green" : "amber"}>{t(...statusLabel(item.status))}</Badge>
              </div>
              <audio controls preload="none" src={`/api/speaking/${item.id}/audio`} className="mt-3" />
              {item.status === "failed" && <p className="inline-warning mt-3" role="alert">{t(...speakingErrorText(item.errorCode))}</p>}
              {item.transcript && (
                <details className="mt-3" open={item.status === "succeeded"}>
                  <summary>{t("Bản chép lời", "Transcript")}</summary>
                  <p className="essay-font whitespace-pre-wrap mt-2" lang="en">{item.transcript}</p>
                </details>
              )}
              {item.status === "succeeded" && <Report result={item.result} />}
              <Button variant="ghost" className="mt-3" disabled={busy} onClick={() => void remove(item.id)}>{t("Xóa bản ghi", "Delete recording")}</Button>
            </article>
          );
        })}
      </section>
    </div>
  );
}

function Report({ result }: { result: unknown }) {
  const { language, t } = useLocale();
  const { criteria, metrics } = speakingReport(result);
  return (
    <div className="mt-4">
      {metrics && <p className="muted text-sm">
        {metrics.wordCount} {t("từ", "words")} · {metrics.wordsPerMinute} {t("từ/phút", "words per minute")} · {metrics.longPauses} {t("lần ngừng từ 1 giây trở lên", "pauses of 1 second or longer")}
      </p>}
      {language === "en" && <p className="muted text-sm">{t("", "Feedback is currently written in Vietnamese only.")}</p>}
      <div className="skill-grid mt-3">
        {criteria.map((item) => (
          <section key={item.id} className="panel p-4">
            <h3>{item.id} · {t(...criterionNames[item.id])}</h3>
            {item.band === null
              ? <p className="muted mt-2">{t("Chưa chấm trong bản thử nghiệm này.", "Not assessed in this experimental version.")}</p>
              : <p className="mt-2"><strong>{t("Band ước lượng", "Estimated band")}: {item.band.toFixed(1)}</strong></p>}
            {item.feedback && <p className="mt-2" lang="vi">{item.feedback}</p>}
            {item.nextStep && <p className="mt-2"><strong>{t("Luyện tiếp:", "Next step:")}</strong> <span lang="vi">{item.nextStep}</span></p>}
            {item.evidence.map((part) => (
              <blockquote key={part.id} className="muted text-sm mt-2">
                {formatTime(Math.round(part.startSeconds))}–{formatTime(Math.round(part.endSeconds))}: <span lang="en">“{part.text}”</span>
              </blockquote>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
