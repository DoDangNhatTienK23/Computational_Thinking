"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ListeningExercise, TranscriptSegment } from "@/domain/listening";

export type AudioPlaybackStatus = "idle" | "playing" | "paused" | "unsupported";

export const PLAYBACK_RATES = [0.75, 0.9, 1, 1.15, 1.25] as const;
export type PlaybackRate = (typeof PLAYBACK_RATES)[number];

export interface ListeningAudioController {
  status: AudioPlaybackStatus;
  activeSegmentIndex: number | null;
  playingSingle: boolean;
  rate: PlaybackRate;
  hasCustomAudio: boolean;
  play: () => void;
  pause: () => void;
  stop: () => void;
  playFrom: (index: number) => void;
  playSingleSegment: (segmentId: string) => void;
  stepPrev: () => void;
  stepNext: () => void;
  setRate: (rate: PlaybackRate) => void;
}

const FEMALE_NAME = /\b(female|samantha|victoria|karen|moira|tessa|serena|martha|susan|zira|hazel|libby|sonia|aria|jenny|ava|emma)\b/i;
const MALE_NAME = /\b(male|daniel|alex|oliver|george|david|mark|ryan|guy|arthur|thomas|james|brian|andrew)\b/i;

function pickEnglishVoices(voices: SpeechSynthesisVoice[]): {
  primary: SpeechSynthesisVoice | null;
  female: SpeechSynthesisVoice | null;
  male: SpeechSynthesisVoice | null;
} {
  const english = voices.filter((v) => /^en([-_]|$)/i.test(v.lang));
  if (!english.length) return { primary: null, female: null, male: null };

  // Ưu tiên giọng Anh-Anh / Anh-Úc / Anh-Mỹ tự nhiên cho IELTS Listening.
  const rank = (v: SpeechSynthesisVoice) => {
    let score = 0;
    if (/^en[-_]GB/i.test(v.lang)) score += 4;
    else if (/^en[-_]AU/i.test(v.lang)) score += 3;
    else if (/^en[-_]US/i.test(v.lang)) score += 2;
    if (/natural|neural|google|enhanced/i.test(v.name)) score += 3;
    return score;
  };
  const sorted = [...english].sort((a, b) => rank(b) - rank(a));
  const primary = sorted[0] ?? null;
  const female = sorted.find((v) => FEMALE_NAME.test(v.name)) ?? primary;
  const male =
    sorted.find((v) => MALE_NAME.test(v.name) && v !== female) ??
    sorted.find((v) => v !== female) ??
    primary;
  return { primary, female, male };
}

function voiceForSegment(
  segment: TranscriptSegment,
  voices: SpeechSynthesisVoice[],
): { voice: SpeechSynthesisVoice | null; pitch: number } {
  const picked = pickEnglishVoices(voices);
  if (segment.voiceHint === "female") {
    return { voice: picked.female, pitch: picked.female === picked.male ? 1.06 : 1 };
  }
  if (segment.voiceHint === "male") {
    return { voice: picked.male, pitch: picked.female === picked.male ? 0.92 : 1 };
  }
  return { voice: picked.primary, pitch: 1 };
}

/**
 * Điều khiển phát âm thanh bài nghe:
 * - Nếu exercise.audioUrl có sẵn: dùng HTML5 <audio> kèm seek theo startTime/endTime.
 * - Mặc định: dùng Web Speech API (speechSynthesis) đọc từng lượt thoại tiếng Anh.
 */
export function useListeningAudio(exercise: ListeningExercise): ListeningAudioController {
  const hasCustomAudio = Boolean(exercise.audioUrl);
  const [status, setStatus] = useState<AudioPlaybackStatus>("idle");
  const [activeSegmentIndex, setActiveSegmentIndex] = useState<number | null>(null);
  const [playingSingle, setPlayingSingle] = useState(false);
  const [rate, setRateState] = useState<PlaybackRate>(1);

  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const singleStopTimeRef = useRef<number | null>(null);
  const runTokenRef = useRef(0);
  const rateRef = useRef<PlaybackRate>(1);
  const activeIndexRef = useRef<number | null>(null);
  const singleModeRef = useRef(false);
  const statusRef = useRef<AudioPlaybackStatus>("idle");

  rateRef.current = rate;
  activeIndexRef.current = activeSegmentIndex;
  statusRef.current = status;

  const stopInternal = useCallback(() => {
    runTokenRef.current += 1;
    singleModeRef.current = false;
    singleStopTimeRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setPlayingSingle(false);
    setActiveSegmentIndex(null);
    setStatus((prev) => (prev === "unsupported" ? "unsupported" : "idle"));
  }, []);

  // Kiểm tra hỗ trợ Web Speech API hoặc khởi tạo thẻ audio nếu bài có audioUrl.
  useEffect(() => {
    if (hasCustomAudio && exercise.audioUrl) {
      const audio = new Audio(exercise.audioUrl);
      audio.preload = "metadata";
      audio.playbackRate = rateRef.current;
      audioRef.current = audio;

      const onTimeUpdate = () => {
        const t = audio.currentTime;
        if (singleStopTimeRef.current !== null && t >= singleStopTimeRef.current) {
          audio.pause();
          singleStopTimeRef.current = null;
          singleModeRef.current = false;
          setPlayingSingle(false);
          setStatus("idle");
          return;
        }
        const idx = exercise.transcript.findIndex(
          (seg) =>
            seg.startTime !== undefined &&
            t >= seg.startTime &&
            (seg.endTime === undefined || t < seg.endTime),
        );
        if (idx >= 0) setActiveSegmentIndex(idx);
      };
      const onEnded = () => {
        singleModeRef.current = false;
        singleStopTimeRef.current = null;
        setPlayingSingle(false);
        setActiveSegmentIndex(null);
        setStatus("idle");
      };

      audio.addEventListener("timeupdate", onTimeUpdate);
      audio.addEventListener("ended", onEnded);
      setStatus("idle");
      return () => {
        audio.removeEventListener("timeupdate", onTimeUpdate);
        audio.removeEventListener("ended", onEnded);
        audio.pause();
        audioRef.current = null;
      };
    }

    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setStatus("unsupported");
      return;
    }

    const synth = window.speechSynthesis;
    const syncVoices = () => {
      voicesRef.current = synth.getVoices();
    };
    syncVoices();
    synth.addEventListener?.("voiceschanged", syncVoices);
    setStatus("idle");

    return () => {
      synth.removeEventListener?.("voiceschanged", syncVoices);
      runTokenRef.current += 1;
      synth.cancel();
    };
  }, [exercise, hasCustomAudio]);

  const speakSegment = useCallback(
    (index: number, singleOnly: boolean, token: number) => {
      if (token !== runTokenRef.current) return;
      const segment = exercise.transcript[index];
      if (!segment) {
        singleModeRef.current = false;
        setPlayingSingle(false);
        setActiveSegmentIndex(null);
        setStatus("idle");
        return;
      }

      if (hasCustomAudio && audioRef.current) {
        const audio = audioRef.current;
        audio.playbackRate = rateRef.current;
        if (segment.startTime !== undefined) {
          audio.currentTime = segment.startTime;
        }
        singleModeRef.current = singleOnly;
        singleStopTimeRef.current = singleOnly && segment.endTime !== undefined ? segment.endTime : null;
        setPlayingSingle(singleOnly);
        setActiveSegmentIndex(index);
        setStatus("playing");
        void audio.play().catch(() => setStatus("idle"));
        return;
      }

      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        setStatus("unsupported");
        return;
      }

      const synth = window.speechSynthesis;
      if (!voicesRef.current.length) voicesRef.current = synth.getVoices();
      const utterance = new SpeechSynthesisUtterance(segment.text);
      const { voice, pitch } = voiceForSegment(segment, voicesRef.current);
      utterance.lang = voice?.lang ?? "en-GB";
      if (voice) utterance.voice = voice;
      utterance.rate = rateRef.current;
      utterance.pitch = pitch;

      utterance.onend = () => {
        if (token !== runTokenRef.current) return;
        if (singleOnly) {
          singleModeRef.current = false;
          setPlayingSingle(false);
          setStatus("idle");
          return;
        }
        speakSegment(index + 1, false, token);
      };

      utterance.onerror = (event) => {
        if (token !== runTokenRef.current) return;
        if (event.error === "canceled" || event.error === "interrupted") return;
        singleModeRef.current = false;
        setPlayingSingle(false);
        setStatus("idle");
      };

      singleModeRef.current = singleOnly;
      setPlayingSingle(singleOnly);
      setActiveSegmentIndex(index);
      setStatus("playing");
      synth.speak(utterance);
    },
    [exercise.transcript, hasCustomAudio],
  );

  const playFrom = useCallback(
    (index: number) => {
      if (statusRef.current === "unsupported") return;
      const clamped = Math.max(0, Math.min(index, exercise.transcript.length - 1));
      runTokenRef.current += 1;
      const token = runTokenRef.current;
      if (!hasCustomAudio && typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      speakSegment(clamped, false, token);
    },
    [exercise.transcript.length, hasCustomAudio, speakSegment],
  );

  const playSingleSegment = useCallback(
    (segmentId: string) => {
      if (statusRef.current === "unsupported") return;
      const index = exercise.transcript.findIndex((seg) => seg.id === segmentId);
      if (index < 0) return;
      runTokenRef.current += 1;
      const token = runTokenRef.current;
      if (!hasCustomAudio && typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      speakSegment(index, true, token);
    },
    [exercise.transcript, hasCustomAudio, speakSegment],
  );

  const pause = useCallback(() => {
    if (statusRef.current !== "playing") return;
    if (hasCustomAudio && audioRef.current) {
      audioRef.current.pause();
      setStatus("paused");
      return;
    }
    // Hủy utterance hiện tại nhưng giữ activeSegmentIndex để phát lại mạch lạc khi bấm tiếp tục
    // (tránh lỗi treo pause/resume trên một số trình duyệt Chromium).
    runTokenRef.current += 1;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setStatus("paused");
  }, [hasCustomAudio]);

  const play = useCallback(() => {
    if (statusRef.current === "unsupported") return;
    if (statusRef.current === "paused") {
      if (hasCustomAudio && audioRef.current) {
        setStatus("playing");
        void audioRef.current.play().catch(() => setStatus("idle"));
        return;
      }
      const resumeIndex = activeIndexRef.current ?? 0;
      runTokenRef.current += 1;
      speakSegment(resumeIndex, singleModeRef.current, runTokenRef.current);
      return;
    }
    playFrom(activeIndexRef.current ?? 0);
  }, [hasCustomAudio, playFrom, speakSegment]);

  const stepPrev = useCallback(() => {
    const current = activeIndexRef.current ?? 0;
    playFrom(Math.max(0, current - 1));
  }, [playFrom]);

  const stepNext = useCallback(() => {
    const current = activeIndexRef.current ?? -1;
    playFrom(Math.min(exercise.transcript.length - 1, current + 1));
  }, [exercise.transcript.length, playFrom]);

  const setRate = useCallback(
    (nextRate: PlaybackRate) => {
      rateRef.current = nextRate;
      setRateState(nextRate);
      if (hasCustomAudio && audioRef.current) {
        audioRef.current.playbackRate = nextRate;
        return;
      }
      if (statusRef.current === "playing" && activeIndexRef.current !== null) {
        runTokenRef.current += 1;
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
          window.speechSynthesis.cancel();
        }
        speakSegment(activeIndexRef.current, singleModeRef.current, runTokenRef.current);
      }
    },
    [hasCustomAudio, speakSegment],
  );

  return {
    status,
    activeSegmentIndex,
    playingSingle,
    rate,
    hasCustomAudio,
    play,
    pause,
    stop: stopInternal,
    playFrom,
    playSingleSegment,
    stepPrev,
    stepNext,
    setRate,
  };
}
