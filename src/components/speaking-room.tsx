"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Mic, Shuffle, Square } from "lucide-react";
import { useLocale } from "./locale";
import { useWritingSession } from "./writing-session";
import { Badge, Button, EmptyState } from "./ui";
import { formatTime } from "@/domain/models";
import {
  SPEAKING_PART2_MAX_SECONDS, SPEAKING_PART2_PREP_SECONDS, SPEAKING_RECORD_STOP_MS,
  type SpeakingPrompt,
} from "@/domain/speaking";
import { sendSpeakingAttempt } from "@/services/speaking-api";
import { speakingDraft, type SpeakingClip } from "@/services/speaking-draft";

type Phase = "pick" | "prepare" | "recording" | "review";
const MIME_CHOICES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];

/** Phòng nói cho một đề. Đề lấy từ địa chỉ (?prompt=), hoặc đề đang làm dở. */
export function SpeakingRoom({ prompts }: { prompts: SpeakingPrompt[] }) {
  const { t } = useLocale();
  const router = useRouter();
  const requested = useSearchParams().get("prompt");
  // Danh tính người dùng nằm sẵn trong ngữ cảnh chung của phiên đăng nhập.
  const { userId } = useWritingSession();
  const [held, setHeld] = useState<SpeakingClip | null>(() => speakingDraft.clip(userId));
  const code = held?.promptCode ?? requested ?? speakingDraft.prompt(userId);
  const prompt = prompts.find((item) => item.code === code);
  const [phase, setPhase] = useState<Phase>(held ? "review" : "pick");
  const [consent, setConsent] = useState(() => speakingDraft.consent(userId));
  const [seconds, setSeconds] = useState(0);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAt = useRef(0);

  useEffect(() => { if (prompt) speakingDraft.setPrompt(userId, prompt.code); }, [userId, prompt]);
  const keep = (clip: SpeakingClip | null) => { speakingDraft.setClip(userId, clip); setHeld(clip); };

  const stopTimer = () => { if (tick.current) clearInterval(tick.current); tick.current = null; };
  const releaseMic = () => { stream.current?.getTracks().forEach((track) => track.stop()); stream.current = null; };
  useEffect(() => () => {
    stopTimer();
    // Dừng máy ghi trước khi tắt micro: rời trang lúc đang nói vẫn giữ được phần đã ghi.
    if (recorder.current?.state === "recording") recorder.current.stop();
    releaseMic();
  }, []);
  useEffect(() => {
    if (!held) return setUrl("");
    const next = URL.createObjectURL(held.blob);
    setUrl(next);
    // Bản ghi chưa nộp chỉ nằm trong tab này nên nhắc trước khi tải lại hoặc đóng.
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => { window.removeEventListener("beforeunload", warn); URL.revokeObjectURL(next); };
  }, [held]);

  function startRecording() {
    const mic = stream.current;
    if (!mic || !prompt) return;
    const promptCode = prompt.code;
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
      keep({ blob, seconds: elapsed, key: crypto.randomUUID(), promptCode });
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
    keep(null);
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
    if (!held || !prompt) return;
    setBusy(true);
    setError("");
    const form = new FormData();
    form.set("audio", held.blob, "speaking");
    form.set("promptCode", prompt.code);
    form.set("part", "2");
    form.set("seconds", String(held.seconds));
    form.set("idempotencyKey", held.key);
    try {
      await sendSpeakingAttempt(form);
      keep(null);
      router.push("/speaking/history");
    } catch (problem) {
      setError(problem instanceof Error && problem.name !== "TypeError"
        ? problem.message : t("Không kết nối được máy chủ. Hãy thử lại.", "Could not reach the server. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  if (!prompt)
    return (
      <div className="container page-body">
        <div className="panel">
          <EmptyState
            title={t("Một lượt nói mới đang chờ bạn", "A new speaking turn is waiting")}
            description={t("Chọn một đề để mở phòng nói. Bạn sẽ có một phút chuẩn bị.", "Choose a prompt to open the speaking room. You get one minute to prepare.")}
            href="/speaking/prompts"
            label={t("Xem danh sách đề", "Browse the prompts")}
          />
        </div>
      </div>
    );
  function otherPrompt() {
    const others = prompts.filter((item) => item.code !== prompt!.code);
    router.replace(`/speaking/record?prompt=${others[Math.floor(Math.random() * others.length)].code}`);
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
          <PromptCard prompt={prompt} />
          <div className="flex flex-wrap gap-3 mt-3">
            <Button variant="ghost" onClick={otherPrompt}><Shuffle size={15} className="inline mr-2" aria-hidden="true" />{t("Đề khác", "Another prompt")}</Button>
            <Link className="btn btn-ghost" href="/speaking/prompts">{t("Chọn trong danh sách đề", "Choose from the list")}</Link>
          </div>
          <label className="flex items-start gap-3 mt-5">
            <input type="checkbox" checked={consent} onChange={(event) => { setConsent(event.target.checked); speakingDraft.setConsent(userId, event.target.checked); }} className="mt-1" />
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

      {phase === "review" && held && (
        <section className="panel p-6 mt-5">
          <h2>{t("Nghe lại và nộp", "Review and submit")}</h2>
          <PromptCard prompt={prompt} />
          {requested && requested !== held.promptCode && <p className="inline-warning mt-4" role="status">{t("Bạn còn bản ghi chưa nộp của đề này. Nộp hoặc bỏ nó rồi mới làm đề khác.", "You have an unsent recording for this prompt. Submit or discard it before starting another one.")}</p>}
          <p className="muted mt-3">{formatTime(Math.round(held.seconds))}</p>
          {url && <audio controls src={url} className="mt-3" />}
          <div className="flex flex-wrap gap-3 mt-4">
            <Button disabled={busy} onClick={() => void submit()}>{t("Nộp để chấm", "Submit for grading")}</Button>
            <Button variant="secondary" disabled={busy} onClick={() => { keep(null); setPhase("pick"); }}>{t("Bỏ và ghi lại", "Discard and record again")}</Button>
          </div>
        </section>
      )}

      {error && <p className="inline-warning mt-4" role="alert">{error}</p>}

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
