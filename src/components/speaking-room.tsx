"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { useLocale } from "./locale";
import { Badge, Button } from "./ui";
import { formatDate, formatTime } from "@/domain/models";
import {
  SPEAKING_PART2_MAX_SECONDS, SPEAKING_PART2_PREP_SECONDS,
  type SpeakingAttemptView, type SpeakingPrompt,
} from "@/domain/speaking";

type Phase = "pick" | "prepare" | "recording" | "review";
const MIME_CHOICES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
const POLL_MS = 4000;

async function call(url: string, init?: RequestInit) {
  const response = await fetch(url, init);
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.error?.message ?? "Request failed");
  return body;
}

/** Điểm từng tiêu chí nếu dịch vụ AI trả về; giao diện chỉ dùng trường nào hợp lệ. */
function criterionScores(result: unknown) {
  const scores = (result as { scores?: Record<string, unknown> } | null)?.scores;
  if (!scores || typeof scores !== "object") return [];
  return ["FC", "LR", "GRA", "PR"].flatMap((id) => (typeof scores[id] === "number" ? [[id, scores[id] as number] as const] : []));
}

export function SpeakingRoom({ prompts }: { prompts: SpeakingPrompt[] }) {
  const { language, t } = useLocale();
  const [prompt, setPrompt] = useState<SpeakingPrompt>(prompts[0]);
  const [phase, setPhase] = useState<Phase>("pick");
  const [consent, setConsent] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [clip, setClip] = useState<{ blob: Blob; url: string; seconds: number; key: string } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [attempts, setAttempts] = useState<SpeakingAttemptView[]>([]);
  const [loaded, setLoaded] = useState(false);

  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAt = useRef(0);

  const loadAttempts = useCallback(async () => {
    try {
      setAttempts((await call("/api/speaking")).attempts);
    } catch { /* Giữ danh sách cũ; lần hỏi sau sẽ thử lại. */ }
    setLoaded(true);
  }, []);
  useEffect(() => { void loadAttempts(); }, [loadAttempts]);

  // Hỏi lại định kỳ khi còn bản ghi đang chờ hoặc đang chấm.
  const pending = attempts.some((item) => item.status === "queued" || item.status === "running");
  useEffect(() => {
    if (!pending) return;
    const timer = setInterval(() => void loadAttempts(), POLL_MS);
    return () => clearInterval(timer);
  }, [pending, loadAttempts]);

  const stopTimer = () => { if (tick.current) clearInterval(tick.current); tick.current = null; };
  const releaseMic = () => { stream.current?.getTracks().forEach((track) => track.stop()); stream.current = null; };
  useEffect(() => () => {
    stopTimer();
    releaseMic();
    if (recorder.current?.state === "recording") recorder.current.stop();
  }, []);
  useEffect(() => () => { if (clip) URL.revokeObjectURL(clip.url); }, [clip]);

  function startRecording() {
    const mic = stream.current;
    if (!mic) return;
    stopTimer();
    chunks.current = [];
    const mimeType = MIME_CHOICES.find((type) => MediaRecorder.isTypeSupported(type));
    const rec = new MediaRecorder(mic, mimeType ? { mimeType } : undefined);
    recorder.current = rec;
    rec.ondataavailable = (event) => { if (event.data.size) chunks.current.push(event.data); };
    rec.onstop = () => {
      const elapsed = Math.round(((performance.now() - startedAt.current) / 1000) * 10) / 10;
      const blob = new Blob(chunks.current, { type: rec.mimeType || mimeType || "audio/webm" });
      releaseMic();
      setClip({ blob, url: URL.createObjectURL(blob), seconds: elapsed, key: crypto.randomUUID() });
      setPhase("review");
    };
    startedAt.current = performance.now();
    rec.start();
    setSeconds(0);
    setPhase("recording");
    tick.current = setInterval(() => {
      const elapsed = Math.floor((performance.now() - startedAt.current) / 1000);
      setSeconds(elapsed);
      if (elapsed >= SPEAKING_PART2_MAX_SECONDS) stopRecording();
    }, 250);
  }
  function stopRecording() {
    stopTimer();
    if (recorder.current?.state === "recording") recorder.current.stop();
  }

  async function begin() {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError(t("Trình duyệt này không hỗ trợ ghi âm. Hãy dùng Chrome, Edge hoặc Safari bản mới.", "This browser cannot record audio. Please use a recent Chrome, Edge or Safari."));
      return;
    }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setError(t("Không mở được micro. Hãy cho phép dùng micro trong trình duyệt rồi thử lại.", "The microphone could not be opened. Allow microphone access in your browser and try again."));
      return;
    }
    setClip(null);
    setSeconds(SPEAKING_PART2_PREP_SECONDS);
    setPhase("prepare");
    const end = performance.now() + SPEAKING_PART2_PREP_SECONDS * 1000;
    tick.current = setInterval(() => {
      const left = Math.max(0, Math.ceil((end - performance.now()) / 1000));
      setSeconds(left);
      if (left === 0) startRecording();
    }, 250);
  }

  function cancel() {
    stopTimer();
    if (recorder.current?.state === "recording") { recorder.current.onstop = null; recorder.current.stop(); }
    releaseMic();
    setPhase("pick");
  }

  async function submit() {
    if (!clip) return;
    setBusy(true);
    setError("");
    const form = new FormData();
    form.set("audio", clip.blob, "speaking");
    form.set("promptCode", prompt.code);
    form.set("part", "2");
    form.set("seconds", String(clip.seconds));
    form.set("idempotencyKey", clip.key);
    try {
      await call("/api/speaking", { method: "POST", body: form });
      setClip(null);
      setPhase("pick");
      await loadAttempts();
    } catch (problem) {
      setError(problem instanceof Error && problem.name !== "TypeError"
        ? problem.message : t("Không kết nối được máy chủ. Hãy thử lại.", "Could not reach the server. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    try {
      await call(`/api/speaking/${id}`, { method: "DELETE" });
      setAttempts((current) => current.filter((item) => item.id !== id));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "");
    } finally {
      setBusy(false);
    }
  }

  const title = (code: string) => prompts.find((item) => item.code === code)?.title ?? code;
  const statusLabel = (status: SpeakingAttemptView["status"]): [string, string] =>
    status === "succeeded" ? ["Đã chấm", "Graded"] : status === "failed" ? ["Chấm lỗi", "Failed"] : status === "running" ? ["Đang chấm", "Grading"] : ["Chờ chấm", "Queued"];

  return (
    <div className="container page-body">
      <h1>{t("Phòng nói: IELTS Speaking Part 2", "Speaking room: IELTS Speaking Part 2")}</h1>
      <p className="muted mt-2">{t(
        "Bản thử nghiệm. Điểm Speaking chỉ là ước lượng, không phải điểm thi chính thức.",
        "Experimental version. Speaking scores are estimates, not official exam scores.",
      )}</p>

      {phase === "pick" && (
        <section className="panel p-6 mt-5">
          <h2>{t("Chọn đề", "Choose a topic")}</h2>
          <div className="flex flex-wrap gap-3 mt-4">
            {prompts.map((item) => (
              <Button key={item.code} variant={item.code === prompt.code ? "primary" : "secondary"} onClick={() => setPrompt(item)}>{item.title}</Button>
            ))}
          </div>
          <PromptCard prompt={prompt} />
          <label className="flex items-start gap-3 mt-5">
            <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} className="mt-1" />
            <span>{t(
              "Tôi đồng ý để BandCraft ghi âm, chuyển giọng nói thành văn bản và lưu cả file âm thanh lẫn bản chép lời trong tài khoản của tôi. Tôi có thể xóa từng bản ghi bất cứ lúc nào.",
              "I agree that BandCraft records my voice, converts it to text, and stores both the audio file and the transcript in my account. I can delete any recording at any time.",
            )}</span>
          </label>
          <p className="muted mt-3">{t(
            `Bạn có ${SPEAKING_PART2_PREP_SECONDS} giây chuẩn bị, sau đó nói tối đa ${SPEAKING_PART2_MAX_SECONDS / 60} phút. Micro được mở ngay khi bắt đầu chuẩn bị.`,
            `You get ${SPEAKING_PART2_PREP_SECONDS} seconds to prepare, then speak for up to ${SPEAKING_PART2_MAX_SECONDS / 60} minutes. The microphone opens when preparation starts.`,
          )}</p>
          <Button className="mt-4" disabled={!consent} onClick={() => void begin()}><Mic size={16} className="inline mr-2" aria-hidden="true" />{t("Bắt đầu chuẩn bị", "Start preparing")}</Button>
        </section>
      )}

      {phase === "prepare" && (
        <section className="panel p-6 mt-5" aria-live="polite">
          <PromptCard prompt={prompt} />
          <p className="mt-5"><strong>{t("Chuẩn bị", "Preparation")}: {formatTime(seconds)}</strong></p>
          <div className="flex flex-wrap gap-3 mt-4">
            <Button onClick={startRecording}>{t("Bắt đầu nói ngay", "Start speaking now")}</Button>
            <Button variant="ghost" onClick={cancel}>{t("Hủy", "Cancel")}</Button>
          </div>
        </section>
      )}

      {phase === "recording" && (
        <section className="panel p-6 mt-5" aria-live="polite">
          <PromptCard prompt={prompt} />
          <p className="mt-5" role="status"><Badge tone="amber">{t("Đang ghi âm", "Recording")}</Badge> <strong>{formatTime(seconds)}</strong> / {formatTime(SPEAKING_PART2_MAX_SECONDS)}</p>
          <div className="flex flex-wrap gap-3 mt-4">
            <Button onClick={stopRecording}><Square size={16} className="inline mr-2" aria-hidden="true" />{t("Dừng", "Stop")}</Button>
            <Button variant="ghost" onClick={cancel}>{t("Hủy", "Cancel")}</Button>
          </div>
        </section>
      )}

      {phase === "review" && clip && (
        <section className="panel p-6 mt-5">
          <h2>{t("Nghe lại và nộp", "Review and submit")}</h2>
          <p className="muted mt-2">{formatTime(Math.round(clip.seconds))}</p>
          <audio controls src={clip.url} className="mt-3" />
          <div className="flex flex-wrap gap-3 mt-4">
            <Button disabled={busy} onClick={() => void submit()}>{t("Nộp để chấm", "Submit for grading")}</Button>
            <Button variant="secondary" disabled={busy} onClick={() => { setClip(null); setPhase("pick"); }}>{t("Ghi lại", "Record again")}</Button>
          </div>
        </section>
      )}

      {error && <p className="inline-warning mt-4" role="alert">{error}</p>}

      <section className="panel p-6 mt-6">
        <h2>{t("Bản ghi của bạn", "Your recordings")}</h2>
        {!loaded && <p className="muted mt-3">{t("Đang tải…", "Loading…")}</p>}
        {loaded && !attempts.length && <p className="muted mt-3">{t("Chưa có bản ghi nào.", "No recordings yet.")}</p>}
        {attempts.map((item) => (
          <article key={item.id} className="mt-5 border-t pt-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <span>{title(item.promptCode)} · {formatDate(item.createdAt, language)} · {formatTime(Math.round(item.audioSeconds))}</span>
              <Badge tone={item.status === "succeeded" ? "green" : "amber"}>{t(...statusLabel(item.status))}</Badge>
            </div>
            <audio controls preload="none" src={`/api/speaking/${item.id}/audio`} className="mt-3" />
            {item.status === "failed" && <p className="inline-warning mt-3" role="alert">{t("Chưa chấm được bản ghi này.", "This recording could not be graded.")}</p>}
            {item.transcript && (
              <details className="mt-3" open={item.status === "succeeded"}>
                <summary>{t("Bản chép lời", "Transcript")}</summary>
                <p className="essay-font whitespace-pre-wrap mt-2" lang="en">{item.transcript}</p>
              </details>
            )}
            {item.overallBand !== null && (
              <p className="mt-3"><strong>{t("Band ước lượng", "Estimated band")}: {item.overallBand.toFixed(1)}</strong>
                {criterionScores(item.result).map(([id, band]) => <span key={id} className="ml-3">{id} {band.toFixed(1)}</span>)}</p>
            )}
            <Button variant="ghost" className="mt-3" disabled={busy} onClick={() => void remove(item.id)}>{t("Xóa bản ghi", "Delete recording")}</Button>
          </article>
        ))}
      </section>
    </div>
  );
}

function PromptCard({ prompt }: { prompt: SpeakingPrompt }) {
  const { t } = useLocale();
  return (
    <div className="prompt-card mt-4">
      <p className="muted">{prompt.topic} · Part {prompt.part}</p>
      <p className="mt-2" lang="en"><strong>{prompt.text}</strong></p>
      <p className="mt-2">{t("Bạn nên nói về:", "You should say:")}</p>
      <ul lang="en">{prompt.points.map((point) => <li key={point}>{point}</li>)}</ul>
    </div>
  );
}
