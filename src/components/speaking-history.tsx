"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useLocale } from "./locale";
import { Badge, Button } from "./ui";
import { formatDate, formatTime } from "@/domain/models";
import { criterionNames } from "@/domain/skills";
import { speakingErrorText, speakingPronunciation, speakingReport, speakingSentenceRanges } from "@/domain/speaking-result";
import type { SpeakingAttemptView, SpeakingPrompt } from "@/domain/speaking";
import { fetchSpeakingAttempt, removeSpeakingAttempt } from "@/services/speaking-api";
import { useSpeakingAttempts } from "./use-speaking-attempts";
import { clearPronunciationProgress, SpeakingPronunciation } from "./speaking-pronunciation";

const statusLabel = (status: SpeakingAttemptView["status"]): [string, string] =>
  status === "succeeded" ? ["Đã chấm", "Graded"] : status === "failed" ? ["Chấm lỗi", "Failed"] : status === "running" ? ["Đang chấm", "Grading"] : ["Chờ chấm", "Queued"];

/** Lịch sử bản ghi Speaking: trạng thái chấm, nghe lại, bản chép lời, điểm và xóa. */
export function SpeakingHistory({ prompts, practiceEnabled }: { prompts: SpeakingPrompt[]; practiceEnabled: boolean }) {
  const { language, t } = useLocale();
  const { attempts, setAttempts, loaded } = useSpeakingAttempts();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>();
  const openId = expandedId === null || attempts.some((item) => item.id === expandedId)
    ? expandedId : attempts[0]?.id;

  async function remove(id: string) {
    setBusy(true);
    setError("");
    try {
      await removeSpeakingAttempt(id);
      clearPronunciationProgress(id);
      setAttempts((current) => current.filter((item) => item.id !== id));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "");
    } finally {
      setBusy(false);
    }
  }
  const title = (code: string) => prompts.find((item) => item.code === code)?.title ?? code;
  const clock = new Intl.DateTimeFormat(language === "vi" ? "vi-VN" : "en-GB", {
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  });

  return (
    <div className="container page-body">
      <h1>{t("Lịch sử Speaking", "Speaking history")}</h1>
      <p className="muted mt-2">{t(
        "Điểm Speaking chỉ là ước lượng, có thể sai và không phải điểm thi chính thức.",
        "Speaking scores are estimates, may be wrong and are not official exam scores.",
      )}</p>
      <p className="mt-3"><Link className="btn btn-primary" href="/speaking/prompts">{t("Ghi âm bài mới", "Record a new answer")}</Link></p>
      {error && <p className="inline-warning mt-4" role="alert">{error}</p>}
      <section className="panel p-6 mt-5">
        <h2>{t("Bản ghi của bạn", "Your recordings")}</h2>
        {!loaded && <p className="muted mt-3">{t("Đang tải…", "Loading…")}</p>}
        {loaded && !attempts.length && <p className="muted mt-3">{t("Chưa có bản ghi nào.", "No recordings yet.")}</p>}
        {attempts.map((item) => {
          const expanded = openId === item.id;
          const detailId = `speaking-result-${item.id}`;
          return (
            <article key={item.id} className="mt-5 border-t pt-4">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <span>{title(item.promptCode)} · {formatDate(item.createdAt, language)} · {clock.format(new Date(item.createdAt))} · {formatTime(Math.round(item.audioSeconds))}</span>
                <div className="flex items-center flex-wrap gap-2">
                  <Badge tone={item.status === "succeeded" ? "green" : "amber"}>{t(...statusLabel(item.status))}</Badge>
                  <button type="button" className="btn btn-ghost" aria-expanded={expanded} aria-controls={detailId}
                    onClick={() => setExpandedId(expanded ? null : item.id)}>
                    {expanded ? t("Thu gọn báo cáo", "Collapse report") : t("Mở báo cáo", "Open report")}
                  </button>
                </div>
              </div>
              <div id={detailId} hidden={!expanded}>
                {expanded && <>
                  {item.status === "failed" && <p className="inline-warning mt-3" role="alert">{t(...speakingErrorText(item.errorCode))}</p>}
                  {item.status === "succeeded"
                    ? <CompletedRecording id={item.id} practiceEnabled={practiceEnabled} />
                    : <RecordingResult item={item} practiceEnabled={practiceEnabled} />}
                  <Button variant="ghost" className="mt-3" disabled={busy} onClick={() => void remove(item.id)}>{t("Xóa bản ghi", "Delete recording")}</Button>
                </>}
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}

function CompletedRecording({ id, practiceEnabled }: { id: string; practiceEnabled: boolean }) {
  const { t } = useLocale();
  const [item, setItem] = useState<SpeakingAttemptView>();
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetchSpeakingAttempt(id, controller.signal).then((result) => {
      if (!controller.signal.aborted) setItem(result);
    }).catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [id, retry]);

  if (item) return <RecordingResult item={item} practiceEnabled={practiceEnabled} />;
  if (failed) return <div className="mt-3">
    <p role="alert">{t("Chưa tải được báo cáo.", "Could not load the report.")}</p>
    <Button variant="secondary" onClick={() => { setFailed(false); setRetry((count) => count + 1); }}>
      {t("Thử lại", "Try again")}
    </Button>
  </div>;
  return <p className="muted mt-3" role="status">{t("Đang tải báo cáo…", "Loading report…")}</p>;
}

function RecordingResult({ item, practiceEnabled }: { item: SpeakingAttemptView; practiceEnabled: boolean }) {
  const { t } = useLocale();
  const audio = useRef<HTMLAudioElement>(null);
  const segments = speakingPronunciation(item.result);
  const hasWords = segments.some((segment) => segment.words.length > 0);
  const pr = speakingReport(item.result).criteria.find((criterion) => criterion.id === "PR")?.band;
  return <>
    <audio ref={audio} controls preload="none" src={`/api/speaking/${item.id}/audio`} className="mt-3" />
    {item.overallBand !== null && <p className="mt-2">
      <strong>{t("Band ước lượng Part 2", "Estimated Part 2 band")} · {item.overallBand.toFixed(1)}</strong>
      {pr != null && <> · {t("Band PR ước lượng", "Estimated PR band")} {pr.toFixed(1)}</>}
    </p>}
    {hasWords ? <SpeakingPronunciation id={item.id} audio={audio} segments={segments} practiceEnabled={practiceEnabled} />
      : item.transcript && <details className="mt-3" open={item.status === "succeeded"}>
          <summary>{t("Bản chép lời", "Transcript")}</summary>
          {speakingSentenceRanges(item.transcript).map(({ text, start }) =>
            <p key={start} className="essay-font mt-2" lang="en">{text}</p>)}
        </details>}
    {item.status === "succeeded" && <Report result={item.result} hasWords={hasWords} />}
  </>;
}

function Report({ result, hasWords }: { result: unknown; hasWords: boolean }) {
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
              ? <p className="muted mt-2">{item.id === "PR" && hasWords
                ? t("Xem góp ý phát âm ở bản ghi gốc. Cần đủ dữ liệu âm thanh để ước lượng band PR.", "See pronunciation feedback above. Estimating a PR band requires enough speech data.")
                : t("Chưa chấm trong bản thử nghiệm này.", "Not assessed in this experimental version.")}</p>
              : <p className="mt-2"><strong>{item.id === "PR"
                ? t("Band PR ước lượng", "Estimated PR band")
                : t("Band ước lượng", "Estimated band")}: {item.band.toFixed(1)}</strong></p>}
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
