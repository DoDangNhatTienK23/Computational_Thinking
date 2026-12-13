"use client";

import { Fragment, useEffect, useRef, useState, type RefObject } from "react";
import { useLocale } from "./locale";
import { Button } from "./ui";
import {
  pronunciationWords, type PronunciationStatus, type PronunciationWord, type SpeakingSegment,
  type PronunciationSyllable,
} from "@/domain/speaking-result";

type Segment = SpeakingSegment & { words: PronunciationWord[] };

const labels: Record<PronunciationStatus, [string, string]> = {
  clear: ["Rõ", "Clear"],
  review: ["Nên nghe lại", "Review"],
  focus: ["Ưu tiên luyện", "Practise first"],
  unscored: ["Chưa đánh giá", "Unscored"],
};

const progressKey = (id: string) => `speaking-practice-v1:${id}`;

export function clearPronunciationProgress(id: string) {
  try { sessionStorage.removeItem(progressKey(id)); } catch { /* The browser can deny storage. */ }
}

function previousPractice(id: string, target: PronunciationWord): {
  text: string; words: PronunciationWord[]; tries: number; streak: number;
} | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(progressKey(id)) ?? "null");
    if (saved?.target === target.id && typeof saved.text === "string" &&
        Number.isInteger(saved.tries) && Number.isInteger(saved.streak))
      return { text: saved.text, words: pronunciationWords(saved.words), tries: saved.tries, streak: saved.streak };
  } catch { /* The saved progress is optional. */ }
  return null;
}

type AudioRange = Pick<PronunciationSyllable, "startSeconds" | "endSeconds">;

function syllableIpa(syllable: PronunciationSyllable) {
  return `/${syllable.stress === 1 ? "ˈ" : syllable.stress === 2 ? "ˌ" : ""}${syllable.ipa}/`;
}

function WordFeedback({ word, play }: { word: PronunciationWord; play?: (range: AudioRange) => void }) {
  const { t } = useLocale();
  return <>
    <p><strong lang="en">{word.text}</strong> · {t(...labels[word.status])}</p>
    {word.targetPhone && <p>{t("Âm cần chú ý", "Sound to focus on")} <span lang="en">/{word.targetPhone}/</span></p>}
    {word.reason === "stress" && <p>{t("Nghe lại vị trí nhấn trong từ này.", "Listen to the stress in this word.")}</p>}
    {word.status === "review" && word.syllables.length > 0 && word.syllables.every((part) => part.status === "clear") &&
      <p className="muted">{t("Gợi ý nghe lại áp dụng cho cả từ. Từng âm tiết đã đạt ngưỡng rõ.",
        "The review flag applies to the whole word. Each syllable reached the clear threshold.")}</p>}
    {word.syllables.length > 0 && <>
      <p className="muted mt-2">{t("Âm tiết và trọng âm", "Syllables and stress")}</p>
      <ol className="pronunciation-syllables">
        {word.syllables.map((syllable, index) => {
          const ipa = syllableIpa(syllable);
          const label = t(`Âm tiết ${index + 1}`, `Syllable ${index + 1}`);
          return <li key={index}>
            <p className="pronunciation-syllable-number">{label}</p>
            <div className="pronunciation-word" data-status={syllable.status}>
              {play && syllable.startSeconds !== null ? <button type="button" className="pronunciation-syllable-play"
                aria-label={`${t("Nghe", "Hear")} ${label.toLocaleLowerCase()} ${ipa}`}
                onClick={() => play(syllable)}>{ipa}</button> : <strong>{ipa}</strong>}
              <span>{t(...labels[syllable.status])}</span>
            </div>
            {syllable.phones.length > 0 && <div className="pronunciation-sounds"
              aria-label={t("Từng âm", "Individual sounds")}>
              {syllable.phones.map((phone, index) => <span key={index} className="pronunciation-word"
                data-status={phone.status} title={t(...labels[phone.status])}>
                /{phone.ipa}/<span className="sr-only"> {t(...labels[phone.status])}</span>
              </span>)}
            </div>}
            {syllable.stress === 1 && <small>{syllable.weakStress
              ? t("Luyện nhấn âm này", "Practise stressing this syllable")
              : t("Trọng âm chính", "Primary stress")}</small>}
          </li>;
        })}
      </ol>
    </>}
  </>;
}

function HighlightedWords({ text, words, select }: {
  text: string;
  words: PronunciationWord[];
  select?: (word: PronunciationWord) => void;
}) {
  let cursor = 0;
  const { t } = useLocale();
  return <p className="pronunciation-text" lang="en">
    {words.map((word) => {
      if (word.startChar < cursor || text.slice(word.startChar, word.endChar) !== word.text) return null;
      const before = text.slice(cursor, word.startChar);
      const meaning = t(...labels[word.status]);
      cursor = word.endChar;
      return <Fragment key={word.id}>
        {before}
        {select && word.status !== "unscored"
          ? <button type="button" className="pronunciation-word" data-status={word.status}
              title={meaning} aria-label={`${word.text} · ${meaning}`} onClick={() => select(word)}>{word.text}</button>
          : <span className="pronunciation-word" data-status={word.status} title={meaning}>{word.text}</span>}
      </Fragment>;
    })}
    {text.slice(cursor)}
  </p>;
}

function useExcerptPlayback(audio: RefObject<HTMLAudioElement | null>, source?: string) {
  const playbackUntil = useRef<number | null>(null);
  const frame = useRef<number | null>(null);

  useEffect(() => {
    const player = audio.current;
    if (!player) return;
    const stopAtEnd = () => {
      if (playbackUntil.current !== null && player.currentTime >= playbackUntil.current) {
        playbackUntil.current = null;
        player.pause();
      }
    };
    const clearRange = () => {
      playbackUntil.current = null;
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
    };
    player.addEventListener("timeupdate", stopAtEnd);
    player.addEventListener("pause", clearRange);
    return () => {
      clearRange();
      player.removeEventListener("timeupdate", stopAtEnd);
      player.removeEventListener("pause", clearRange);
    };
  }, [audio, source]);

  return (range: AudioRange) => {
    const player = audio.current;
    if (!player || range.startSeconds === null || range.endSeconds === null) return;
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    player.currentTime = range.startSeconds;
    playbackUntil.current = range.endSeconds;
    const tick = () => {
      if (playbackUntil.current === null) return;
      if (player.currentTime >= playbackUntil.current) { player.pause(); return; }
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    void player.play().catch(() => { playbackUntil.current = null; });
  };
}

export function SpeakingPronunciation({ id, segments, audio, practiceEnabled }: {
  id: string; segments: Segment[]; audio: RefObject<HTMLAudioElement | null>; practiceEnabled: boolean;
}) {
  const { t } = useLocale();
  const [selection, setSelection] = useState<{ word: PronunciationWord; jump: boolean } | null>(null);
  const [practice, setPractice] = useState(false);
  const detail = useRef<HTMLDivElement>(null);
  const playWord = useExcerptPlayback(audio);
  const selected = selection?.word;
  const hasSyllables = segments.some((part) => part.words.some((word) => word.syllables.length));
  const flagged = segments.flatMap((part) => part.words.flatMap((word) =>
    word.syllables.flatMap((syllable, index) => syllable.status === "review" || syllable.status === "focus"
      ? [{ word, syllable, index }] : []),
  )).sort((a, b) => Number(b.syllable.status === "focus") - Number(a.syllable.status === "focus"));

  useEffect(() => {
    if (selection?.jump) {
      detail.current?.scrollIntoView({ block: "center" });
      detail.current?.focus({ preventScroll: true });
    }
  }, [selection]);

  return <section className="pronunciation-review mt-4">
    <h3>{t("Phát âm trong bản ghi gốc", "Pronunciation in your recording")}</h3>
    {hasSyllables && <section className="pronunciation-attention">
      <h4>{t("Âm tiết cần chú ý", "Syllables to review")}</h4>
      {flagged.length ? <ul>
        {flagged.map(({ word, syllable, index }) => <li key={`${word.id}:${index}`}>
          <button type="button" className="pronunciation-issue" onClick={() => {
            setSelection({ word, jump: true });
            setPractice(false);
            playWord(syllable.startSeconds !== null ? syllable : word);
          }}>
            <strong lang="en">{word.text}</strong>
            <span className="pronunciation-word" data-status={syllable.status}>
              {t(`Âm tiết ${index + 1}`, `Syllable ${index + 1}`)} {syllableIpa(syllable)}
            </span>
            <span>{syllable.weakStress ? t("Luyện nhấn trọng âm", "Practise word stress")
              : t(...labels[syllable.status])}</span>
          </button>
        </li>)}
      </ul> : <p>{t("Chưa có âm tiết nào được đánh dấu trong các từ đã chấm.",
        "No syllables were flagged in the assessed words.")}</p>}
    </section>}
    <ul className="pronunciation-legend" aria-label={t("Chú giải", "Legend")}>
      {Object.entries(labels).map(([status, label]) =>
        <li className="pronunciation-word" data-status={status} key={status}>{t(...label)}</li>)}
    </ul>
    {segments.map((part) => <Fragment key={part.id}>
      <HighlightedWords text={part.text} words={part.words} select={(word) => {
        setSelection({ word, jump: false });
        setPractice(false);
        playWord(word);
      }} />
      {selected?.segmentId === part.id && <div ref={detail} tabIndex={-1} className="pronunciation-detail mt-3">
        <WordFeedback word={selected} play={playWord} />
        <div className="flex flex-wrap gap-2 mt-2">
          <Button variant="secondary" onClick={() => playWord(selected)}>{t("Nghe từ trong bài gốc", "Hear word in original")}</Button>
          {practiceEnabled && <Button onClick={() => setPractice(true)}>{t("Luyện đoạn này", "Practise this excerpt")}</Button>}
        </div>
        {practice && <Practice key={selected.id} id={id} segment={part} target={selected} />}
      </div>}
    </Fragment>)}
  </section>;
}

function Practice({ id, segment, target }: { id: string; segment: Segment; target: PronunciationWord }) {
  const { t } = useLocale();
  const [saved] = useState(() => previousPractice(id, target));
  const [text, setText] = useState(saved?.text ?? segment.text);
  const [words, setWords] = useState<PronunciationWord[]>(saved?.words ?? []);
  const [retryWord, setRetryWord] = useState<PronunciationWord | null>(null);
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [streak, setStreak] = useState(saved?.streak ?? 0);
  const [tries, setTries] = useState(saved?.tries ?? 0);
  const [error, setError] = useState("");
  const [referenceUrl, setReferenceUrl] = useState("");
  const [retryUrl, setRetryUrl] = useState("");
  const retryAudio = useRef<HTMLAudioElement>(null);
  const playRetry = useExcerptPlayback(retryAudio, retryUrl);
  const recorder = useRef<MediaRecorder | null>(null);
  const mic = useRef<MediaStream | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const active = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      if (timer.current) clearTimeout(timer.current);
      if (recorder.current?.state === "recording") {
        recorder.current.onstop = null;
        recorder.current.stop();
      }
      mic.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);
  useEffect(() => () => { if (referenceUrl) URL.revokeObjectURL(referenceUrl); }, [referenceUrl]);
  useEffect(() => () => { if (retryUrl) URL.revokeObjectURL(retryUrl); }, [retryUrl]);
  useEffect(() => {
    if (!words.length) return;
    try {
      sessionStorage.setItem(progressKey(id), JSON.stringify({ target: target.id, text, words, tries, streak }));
    } catch { /* Practice remains usable without browser storage. */ }
  }, [id, target.id, text, words, tries, streak]);

  async function send(recorded?: Blob) {
    setBusy(true);
    setError("");
    const body = new FormData();
    body.set("segmentId", String(segment.id));
    const targetText = text.trim().replace(/\s+/g, " ");
    body.set("text", targetText);
    if (recorded) body.set("audio", recorded, "practice");
    try {
      const response = await fetch(`/api/speaking/${id}/practice`, { method: "POST", body });
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        const code = result?.error?.code;
        throw new Error(code === "text_mismatch" ? t("Hãy đọc lại đúng đoạn mẫu.", "Read the reference excerpt again.")
          : code === "audio_quality" ? t("Hãy thu lại ở nơi yên tĩnh.", "Try recording again in a quieter place.")
            : t("Chưa xử lý được đoạn luyện. Hãy thử lại.", "This excerpt could not be processed. Try again."));
      }
      if (!active.current) return;
      if (!recorded) {
        const blob = await response.blob();
        if (active.current) setReferenceUrl(URL.createObjectURL(blob));
        return;
      }
      const result = await response.json();
      if (!active.current) return;
      const next = pronunciationWords(result.words);
      const goals = targetText === segment.text
        ? next.filter((word) => word.startChar === target.startChar && word.text === target.text)
        : next;
      setWords(next);
      setRetryWord(null);
      setRetryUrl(URL.createObjectURL(recorded));
      setTries((count) => count + 1);
      setStreak((count) => goals.length && goals.every((word) => word.status === "clear") ? count + 1 : 0);
    } catch (problem) {
      if (recorded) setStreak(0);
      setError(problem instanceof Error ? problem.message : t("Hãy thử lại.", "Try again."));
    } finally {
      setBusy(false);
    }
  }

  async function startRecording() {
    setBusy(true);
    setError("");
    try {
      const input = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!active.current) { input.getTracks().forEach((track) => track.stop()); return; }
      mic.current = input;
      const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((mime) => MediaRecorder.isTypeSupported(mime));
      const current = new MediaRecorder(input, mimeType ? { mimeType } : undefined);
      const chunks: Blob[] = [];
      recorder.current = current;
      current.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      current.onstop = () => {
        if (timer.current) clearTimeout(timer.current);
        input.getTracks().forEach((track) => track.stop());
        setRecording(false);
        void send(new Blob(chunks, { type: current.mimeType }));
      };
      current.start();
      timer.current = setTimeout(() => { if (current.state === "recording") current.stop(); }, 14_900);
      setRecording(true);
    } catch {
      mic.current?.getTracks().forEach((track) => track.stop());
      setError(t("Không mở được micro. Bạn có thể chọn file ghi âm.", "Could not open your microphone. You can choose an audio file."));
    } finally {
      setBusy(false);
    }
  }

  return <section className="mt-4">
    <label>
      <strong>{t("Đoạn luyện", "Practice excerpt")}</strong>
      <textarea className="pronunciation-input" lang="en" rows={2} maxLength={240}
        value={text} disabled={busy || recording} onChange={(event) => {
          if (words.length) clearPronunciationProgress(id);
          setText(event.target.value);
          setReferenceUrl("");
          setRetryUrl("");
          setRetryWord(null);
          setWords([]);
          setStreak(0);
          setTries(0);
        }} />
    </label>
    <div className="flex flex-wrap gap-2 mt-2">
      <Button variant="secondary" disabled={busy || recording || !text.trim()} onClick={() => void send()}>
        {t("Tạo giọng đọc mẫu", "Generate model reading")}
      </Button>
      {recording ? <Button onClick={() => recorder.current?.stop()}>{t("Dừng và chấm", "Stop and score")}</Button>
        : <Button disabled={busy || !text.trim()} onClick={() => void startRecording()}>{t("Thu lại", "Record again")}</Button>}
      <label className="pronunciation-upload">{t("Hoặc chọn file âm thanh", "Or choose an audio file")}
        <input type="file" accept="audio/*,.webm,.mp4,.wav" disabled={busy || recording || !text.trim()}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void send(file);
            event.target.value = "";
          }} />
      </label>
    </div>
    {referenceUrl && <audio className="mt-2" controls src={referenceUrl} aria-label={t("Giọng đọc mẫu", "Model reading")} />}
    {busy && <p role="status">{t("Đang xử lý…", "Processing…")}</p>}
    {error && <p className="inline-warning mt-2" role="alert">{error}</p>}
    {words.length > 0 && <div className="mt-3" aria-live="polite">
      {text.trim().replace(/\s+/g, " ") === segment.text && <>
        <p className="muted">{t("Bản gốc", "Original")}</p>
        <HighlightedWords text={segment.text} words={segment.words} />
      </>}
      <p className="muted">{t("Lượt mới nhất", "Latest attempt")}</p>
      <HighlightedWords text={text.trim().replace(/\s+/g, " ")} words={words} select={setRetryWord} />
      {retryUrl && <audio ref={retryAudio} controls src={retryUrl} aria-label={t("Nghe lượt đọc lại", "Hear your retry")} />}
      {retryWord && <WordFeedback word={retryWord} play={retryUrl ? playRetry : undefined} />}
      {streak >= 2 && <p><strong>{t("Đạt đoạn này", "Excerpt passed")}</strong></p>}
      {streak < 2 && tries >= 3 && <p>{t("Thử luyện riêng từ được đánh dấu rồi đọc lại cả câu.", "Practise the marked word on its own, then read the whole excerpt again.")}</p>}
    </div>}
  </section>;
}
