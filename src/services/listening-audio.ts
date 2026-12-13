"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ListeningExercise, TranscriptSegment } from "@/domain/listening";

export type AudioPlaybackStatus = "idle" | "playing" | "paused" | "unsupported";
export type AudioSourceType = "youtube" | "audio" | "tts";

export const PLAYBACK_RATES = [0.75, 0.9, 1, 1.15, 1.25] as const;
export type PlaybackRate = (typeof PLAYBACK_RATES)[number];

export interface ListeningAudioController {
  status: AudioPlaybackStatus;
  sourceType: AudioSourceType;
  activeSegmentIndex: number | null;
  playingSingle: boolean;
  rate: PlaybackRate;
  hasCustomAudio: boolean;
  youtubeContainerRef: (node: HTMLDivElement | null) => void;
  youtubeReady: boolean;
  youtubeError: boolean;
  currentTimeSec: number | null;
  preferTts: boolean;
  setPreferTts: (prefer: boolean) => void;
  play: () => void;
  pause: () => void;
  stop: () => void;
  playFrom: (index: number) => void;
  playSingleSegment: (segmentId: string) => void;
  stepPrev: () => void;
  stepNext: () => void;
  setRate: (rate: PlaybackRate) => void;
}

interface YTPlayer {
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  getCurrentTime: () => number;
  getPlaybackRate: () => number;
  getAvailablePlaybackRates?: () => number[];
  setPlaybackRate: (rate: number) => void;
  cueVideoById: (args: { videoId: string; startSeconds?: number; endSeconds?: number }) => void;
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    element: HTMLElement,
    options: {
      videoId: string;
      width?: string | number;
      height?: string | number;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YTPlayer }) => void;
        onStateChange?: (event: { data: number; target: YTPlayer }) => void;
        onError?: () => void;
      };
    },
  ) => YTPlayer;
  PlayerState: {
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeIframeApi(): Promise<YTNamespace> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("SSR"));
  }
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      ytApiPromise = null;
      reject(new Error("YouTube IFrame API timeout"));
    }, 12000);

    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timeout);
      prevReady?.();
      if (window.YT?.Player) resolve(window.YT);
      else reject(new Error("YouTube API unavailable"));
    };

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]',
    );
    if (!existing) {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      script.onerror = () => {
        window.clearTimeout(timeout);
        ytApiPromise = null;
        reject(new Error("Failed to load YouTube IFrame API"));
      };
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

const FEMALE_NAME =
  /\b(female|samantha|victoria|karen|moira|tessa|serena|martha|susan|zira|hazel|libby|sonia|aria|jenny|ava|emma)\b/i;
const MALE_NAME =
  /\b(male|daniel|alex|oliver|george|david|mark|ryan|guy|arthur|thomas|james|brian|andrew)\b/i;

function pickEnglishVoices(voices: SpeechSynthesisVoice[]): {
  primary: SpeechSynthesisVoice | null;
  female: SpeechSynthesisVoice | null;
  male: SpeechSynthesisVoice | null;
} {
  const english = voices.filter((v) => /^en([-_]|$)/i.test(v.lang));
  if (!english.length) return { primary: null, female: null, male: null };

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

function findSegmentAtTime(transcript: TranscriptSegment[], seconds: number): number {
  const exact = transcript.findIndex(
    (seg) =>
      seg.startTime !== undefined &&
      seconds >= seg.startTime - 0.25 &&
      (seg.endTime === undefined || seconds < seg.endTime),
  );
  if (exact >= 0) return exact;
  // Nếu ở cuối đoạn cuối cùng thì chọn đoạn cuối.
  for (let i = transcript.length - 1; i >= 0; i--) {
    const start = transcript[i]?.startTime;
    if (start !== undefined && seconds >= start) return i;
  }
  return -1;
}

function closestAvailableRate(player: YTPlayer, desired: number): number {
  const available = player.getAvailablePlaybackRates?.();
  if (!available?.length) return desired;
  return available.reduce((best, candidate) =>
    Math.abs(candidate - desired) < Math.abs(best - desired) ? candidate : best,
  );
}

/**
 * Điều khiển phát âm thanh bài nghe (3 nguồn theo thứ tự ưu tiên):
 * 1. YouTube IFrame Player khi bài có youtubeVideoId (trừ khi người học chọn chuyển sang TTS).
 * 2. HTML5 <audio> khi bài có audioUrl.
 * 3. Web Speech API (speechSynthesis) đọc từng lượt thoại tiếng Anh.
 */
export function useListeningAudio(exercise: ListeningExercise): ListeningAudioController {
  const [preferTts, setPreferTtsState] = useState(false);
  const sourceType: AudioSourceType =
    exercise.youtubeVideoId && !preferTts
      ? "youtube"
      : exercise.audioUrl
        ? "audio"
        : "tts";
  const hasCustomAudio = sourceType !== "tts";

  const [status, setStatus] = useState<AudioPlaybackStatus>("idle");
  const [activeSegmentIndex, setActiveSegmentIndex] = useState<number | null>(null);
  const [playingSingle, setPlayingSingle] = useState(false);
  const [rate, setRateState] = useState<PlaybackRate>(1);
  const [youtubeReady, setYoutubeReady] = useState(false);
  const [youtubeError, setYoutubeError] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState<number | null>(null);

  const [youtubeContainer, setYoutubeContainer] = useState<HTMLDivElement | null>(null);
  const ytMountedContainerRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayer | null>(null);
  const ytVideoIdRef = useRef<string | null>(null);
  const ytPollRef = useRef<number | null>(null);
  const exerciseRef = useRef(exercise);
  exerciseRef.current = exercise;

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

  const clearYtPoll = useCallback(() => {
    if (ytPollRef.current !== null) {
      window.clearInterval(ytPollRef.current);
      ytPollRef.current = null;
    }
  }, []);

  const stopInternal = useCallback(() => {
    runTokenRef.current += 1;
    singleModeRef.current = false;
    singleStopTimeRef.current = null;
    clearYtPoll();
    if (ytPlayerRef.current) {
      try {
        ytPlayerRef.current.pauseVideo();
      } catch {
        /* Bỏ qua nếu iframe chưa sẵn sàng. */
      }
    }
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
  }, [clearYtPoll]);

  const setPreferTts = useCallback(
    (prefer: boolean) => {
      stopInternal();
      setPreferTtsState(prefer);
    },
    [stopInternal],
  );

  // Khởi tạo / cập nhật YouTube IFrame Player khi bài có youtubeVideoId và container đang gắn trên DOM.
  useEffect(() => {
    if (sourceType !== "youtube" || !exercise.youtubeVideoId || !youtubeContainer) {
      clearYtPoll();
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          /* ignore */
        }
        ytPlayerRef.current = null;
        ytVideoIdRef.current = null;
        ytMountedContainerRef.current = null;
      }
      setYoutubeReady(false);
      setYoutubeError(false);
      if (sourceType !== "youtube") setCurrentTimeSec(null);
      return;
    }

    const videoId = exercise.youtubeVideoId;
    const startSec = Math.floor(exercise.audioStartTime ?? 0);

    // Nếu cùng videoId và cùng container DOM (chuyển Part 1 -> 2 -> 3 -> 4), chỉ cue sang mốc giây mới.
    if (
      ytPlayerRef.current &&
      ytVideoIdRef.current === videoId &&
      ytMountedContainerRef.current === youtubeContainer
    ) {
      clearYtPoll();
      singleModeRef.current = false;
      singleStopTimeRef.current = null;
      setPlayingSingle(false);
      setActiveSegmentIndex(null);
      setStatus("idle");
      setCurrentTimeSec(startSec);
      try {
        ytPlayerRef.current.pauseVideo();
        ytPlayerRef.current.cueVideoById({
          videoId,
          startSeconds: startSec,
        });
      } catch {
        /* ignore */
      }
      return;
    }

    // Nếu container vừa re-mount (ví dụ rời màn Review quay lại Test/Graded), dọn player cũ trước.
    if (ytPlayerRef.current) {
      clearYtPoll();
      try {
        ytPlayerRef.current.destroy();
      } catch {
        /* ignore */
      }
      ytPlayerRef.current = null;
      ytVideoIdRef.current = null;
      ytMountedContainerRef.current = null;
    }

    let cancelled = false;
    setYoutubeReady(false);
    setYoutubeError(false);
    setStatus("idle");
    setCurrentTimeSec(startSec);

    loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled || !youtubeContainer.isConnected) return;
        youtubeContainer.innerHTML = "";
        const mount = document.createElement("div");
        youtubeContainer.appendChild(mount);

        const player = new YT.Player(mount, {
          videoId,
          width: "100%",
          height: "100%",
          playerVars: {
            playsinline: 1,
            rel: 0,
            modestbranding: 1,
            start: startSec,
            origin: window.location.origin,
          },
          events: {
            onReady: (event) => {
              if (cancelled) return;
              ytPlayerRef.current = event.target;
              ytVideoIdRef.current = videoId;
              ytMountedContainerRef.current = youtubeContainer;
              setYoutubeReady(true);
            },
            onStateChange: (event) => {
              if (cancelled) return;
              const state = event.data;
              if (state === YT.PlayerState.PLAYING) {
                setStatus("playing");
                clearYtPoll();
                ytPollRef.current = window.setInterval(() => {
                  const p = ytPlayerRef.current;
                  const curEx = exerciseRef.current;
                  if (!p) return;
                  let t = 0;
                  try {
                    t = p.getCurrentTime();
                  } catch {
                    return;
                  }
                  setCurrentTimeSec(t);
                  const segIdx = findSegmentAtTime(curEx.transcript, t);
                  if (segIdx >= 0) setActiveSegmentIndex(segIdx);

                  // Dừng đúng cuối câu dẫn chứng nếu đang nghe đoạn dẫn chứng.
                  if (singleStopTimeRef.current !== null && t >= singleStopTimeRef.current) {
                    singleStopTimeRef.current = null;
                    singleModeRef.current = false;
                    setPlayingSingle(false);
                    clearYtPoll();
                    try {
                      p.pauseVideo();
                    } catch {
                      /* ignore */
                    }
                    setStatus("idle");
                    return;
                  }
                  // Dừng đúng cuối Part (tránh phát lấn sang quảng cáo hoặc Part sau).
                  if (curEx.audioEndTime !== undefined && t >= curEx.audioEndTime) {
                    singleStopTimeRef.current = null;
                    singleModeRef.current = false;
                    setPlayingSingle(false);
                    clearYtPoll();
                    try {
                      p.pauseVideo();
                    } catch {
                      /* ignore */
                    }
                    setStatus("idle");
                  }
                }, 250);
              } else if (state === YT.PlayerState.PAUSED) {
                clearYtPoll();
                setStatus((prev) => (prev === "idle" ? "idle" : "paused"));
              } else if (state === YT.PlayerState.ENDED) {
                clearYtPoll();
                singleModeRef.current = false;
                singleStopTimeRef.current = null;
                setPlayingSingle(false);
                setActiveSegmentIndex(null);
                setStatus("idle");
              }
            },
            onError: () => {
              if (cancelled) return;
              clearYtPoll();
              setYoutubeError(true);
              setStatus("idle");
            },
          },
        });
        ytPlayerRef.current = player;
        ytVideoIdRef.current = videoId;
        ytMountedContainerRef.current = youtubeContainer;
      })
      .catch(() => {
        if (!cancelled) {
          setYoutubeError(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    sourceType,
    youtubeContainer,
    exercise.id,
    exercise.youtubeVideoId,
    exercise.audioStartTime,
    clearYtPoll,
  ]);

  // Hủy YouTube player khi rời trang (unmount hoàn toàn).
  useEffect(() => {
    return () => {
      clearYtPoll();
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          /* ignore */
        }
        ytPlayerRef.current = null;
        ytVideoIdRef.current = null;
      }
    };
  }, [clearYtPoll]);

  // HTML5 <audio> hoặc Web Speech API khi không dùng YouTube.
  useEffect(() => {
    if (sourceType === "youtube") return;

    if (sourceType === "audio" && exercise.audioUrl) {
      const audio = new Audio(exercise.audioUrl);
      audio.preload = "metadata";
      audio.playbackRate = rateRef.current;
      audioRef.current = audio;

      const onTimeUpdate = () => {
        const t = audio.currentTime;
        setCurrentTimeSec(t);
        if (singleStopTimeRef.current !== null && t >= singleStopTimeRef.current) {
          audio.pause();
          singleStopTimeRef.current = null;
          singleModeRef.current = false;
          setPlayingSingle(false);
          setStatus("idle");
          return;
        }
        const idx = findSegmentAtTime(exercise.transcript, t);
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
  }, [exercise, sourceType]);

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

      if (sourceType === "youtube" && ytPlayerRef.current) {
        const player = ytPlayerRef.current;
        const seekSec = segment.startTime ?? exercise.audioStartTime ?? 0;
        singleModeRef.current = singleOnly;
        singleStopTimeRef.current =
          singleOnly && segment.endTime !== undefined ? segment.endTime : null;
        setPlayingSingle(singleOnly);
        setActiveSegmentIndex(index);
        setCurrentTimeSec(seekSec);
        try {
          player.setPlaybackRate(closestAvailableRate(player, rateRef.current));
          player.seekTo(seekSec, true);
          player.playVideo();
          setStatus("playing");
        } catch {
          setStatus("idle");
        }
        return;
      }

      if (sourceType === "audio" && audioRef.current) {
        const audio = audioRef.current;
        audio.playbackRate = rateRef.current;
        if (segment.startTime !== undefined) {
          audio.currentTime = segment.startTime;
        }
        singleModeRef.current = singleOnly;
        singleStopTimeRef.current =
          singleOnly && segment.endTime !== undefined ? segment.endTime : null;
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
    [exercise.transcript, exercise.audioStartTime, sourceType],
  );

  const playFrom = useCallback(
    (index: number) => {
      if (statusRef.current === "unsupported") return;
      const clamped = Math.max(0, Math.min(index, exercise.transcript.length - 1));
      runTokenRef.current += 1;
      const token = runTokenRef.current;
      if (sourceType === "tts" && typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      speakSegment(clamped, false, token);
    },
    [exercise.transcript.length, sourceType, speakSegment],
  );

  const playSingleSegment = useCallback(
    (segmentId: string) => {
      if (statusRef.current === "unsupported") return;
      const index = exercise.transcript.findIndex((seg) => seg.id === segmentId);
      if (index < 0) return;
      runTokenRef.current += 1;
      const token = runTokenRef.current;
      if (sourceType === "tts" && typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      speakSegment(index, true, token);
    },
    [exercise.transcript, sourceType, speakSegment],
  );

  const pause = useCallback(() => {
    if (statusRef.current !== "playing") return;
    if (sourceType === "youtube" && ytPlayerRef.current) {
      clearYtPoll();
      try {
        ytPlayerRef.current.pauseVideo();
      } catch {
        /* ignore */
      }
      setStatus("paused");
      return;
    }
    if (sourceType === "audio" && audioRef.current) {
      audioRef.current.pause();
      setStatus("paused");
      return;
    }
    runTokenRef.current += 1;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setStatus("paused");
  }, [clearYtPoll, sourceType]);

  const play = useCallback(() => {
    if (statusRef.current === "unsupported") return;
    if (sourceType === "youtube" && ytPlayerRef.current) {
      const player = ytPlayerRef.current;
      try {
        const start = exercise.audioStartTime ?? 0;
        const end = exercise.audioEndTime;
        const cur = player.getCurrentTime();
        if (
          statusRef.current !== "paused" &&
          (cur < start - 1 || (end !== undefined && cur >= end - 1))
        ) {
          player.seekTo(start, true);
        }
        player.setPlaybackRate(closestAvailableRate(player, rateRef.current));
        player.playVideo();
        setStatus("playing");
      } catch {
        setStatus("idle");
      }
      return;
    }

    if (statusRef.current === "paused") {
      if (sourceType === "audio" && audioRef.current) {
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
  }, [exercise.audioStartTime, exercise.audioEndTime, playFrom, sourceType, speakSegment]);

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
      if (sourceType === "youtube" && ytPlayerRef.current) {
        try {
          ytPlayerRef.current.setPlaybackRate(closestAvailableRate(ytPlayerRef.current, nextRate));
        } catch {
          /* ignore */
        }
        return;
      }
      if (sourceType === "audio" && audioRef.current) {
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
    [sourceType, speakSegment],
  );

  return {
    status,
    sourceType,
    activeSegmentIndex,
    playingSingle,
    rate,
    hasCustomAudio,
    youtubeContainerRef: setYoutubeContainer,
    youtubeReady,
    youtubeError,
    currentTimeSec,
    preferTts,
    setPreferTts,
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
