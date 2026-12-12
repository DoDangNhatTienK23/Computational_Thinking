"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Mic, Shuffle, Square } from "lucide-react";
import { useLocale } from "./locale";
import { Badge, Button } from "./ui";
import { formatTime } from "@/domain/models";
import {
  SPEAKING_PART2_MAX_SECONDS, SPEAKING_PART2_PREP_SECONDS, SPEAKING_RECORD_STOP_MS, suggestPromptCode,
  type SpeakingAttemptView, type SpeakingPrompt,
} from "@/domain/speaking";
import { fetchSpeakingAttempts, sendSpeakingAttempt } from "@/services/speaking-api";

type Phase = "pick" | "prepare" | "recording" | "review";
const MIME_CHOICES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];

export function SpeakingRoom({ prompts }: { prompts: SpeakingPrompt[] }) {
  const { t } = useLocale();
  const router = useRouter();
  const [prompt, setPrompt] = useState<SpeakingPrompt>(prompts[0]);
  const [phase, setPhase] = useState<Phase>("pick");
  const [consent, setConsent] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [clip, setClip] = useState<{ blob: Blob; url: string; seconds: number; key: string } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [attempts, setAttempts] = useState<SpeakingAttemptView[]>([]);

  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAt = useRef(0);

  // Lịch sử chỉ để gợi ý đề chưa làm; lỗi mạng thì bỏ qua, vẫn chọn đề thủ công được.
  useEffect(() => {
    let live = true;
    fetchSpeakingAttempts().then((list) => {
      if (!live) return;
      setAttempts(list);
      const suggested = suggestPromptCode(prompts.map((item) => item.code), list);
      const found = prompts.find((item) => item.code === suggested);
      if (found) setPrompt(found);
    }).catch(() => {});
    return () => { live = false; };
  }, [prompts]);
  const done = new Set(attempts.filter((item) => item.status !== "failed").map((item) => item.promptCode));
  const suggested = suggestPromptCode(prompts.map((item) => item.code), attempts);
  function randomPrompt(onlyNew: boolean) {
    const pool = prompts.filter((item) => item.code !== prompt.code && (!onlyNew || !done.has(item.code)));
    const choices = pool.length ? pool : prompts;
    setPrompt(choices[Math.floor(Math.random() * choices.length)]);
  }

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
      if (performance.now() - startedAt.current >= SPEAKING_RECORD_STOP_MS) stopRecording();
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
      await sendSpeakingAttempt(form);
      setClip(null);
      router.push("/speaking/history");
    } catch (problem) {
      setError(problem instanceof Error && problem.name !== "TypeError"
        ? problem.message : t("Không kết nối được máy chủ. Hãy thử lại.", "Could not reach the server. Please try again."));
    } finally {
      setBusy(false);
    }
  }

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
              <Button key={item.code} variant={item.code === prompt.code ? "primary" : "secondary"} onClick={() => setPrompt(item)}>
                {item.title}{done.has(item.code) ? " ✓" : ""}
              </Button>
            ))}
          </div>
          <div className="flex flex-wrap gap-3 mt-3 items-center">
            <Button variant="ghost" onClick={() => randomPrompt(false)}><Shuffle size={15} className="inline mr-2" aria-hidden="true" />{t("Đề ngẫu nhiên", "Random prompt")}</Button>
            <Button variant="ghost" onClick={() => randomPrompt(true)}>{t("Đề chưa làm", "Not done yet")}</Button>
            {suggested === prompt.code && <Badge tone="green">{done.has(prompt.code) ? t("Gợi ý: lâu rồi bạn chưa làm đề này", "Suggested: you have not done this one for a while") : t("Gợi ý cho bạn: đề chưa làm", "Suggested for you: not done yet")}</Badge>}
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

      <p className="mt-6"><Link className="text-link" href="/speaking/history">{t("Xem các bản ghi và phản hồi của bạn", "See your recordings and feedback")}</Link></p>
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
