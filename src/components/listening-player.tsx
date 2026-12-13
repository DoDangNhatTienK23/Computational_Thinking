"use client";

import {
  Headphones,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import type { ListeningExercise, ListeningMode } from "@/domain/listening";
import {
  PLAYBACK_RATES,
  type ListeningAudioController,
} from "@/services/listening-audio";
import { useLocale } from "./locale";
import { Badge, Button } from "./ui";

export function ListeningPlayer({
  exercise,
  audio,
  mode,
  submitted,
}: {
  exercise: ListeningExercise;
  audio: ListeningAudioController;
  mode: ListeningMode;
  submitted: boolean;
}) {
  const { t } = useLocale();
  const total = exercise.transcript.length;
  const activeIndex = audio.activeSegmentIndex;
  const activeSegment = activeIndex !== null ? exercise.transcript[activeIndex] : null;
  const isPlaying = audio.status === "playing";
  const isUnsupported = audio.status === "unsupported";
  const allowSeek = mode === "practice" || submitted;
  const progressPct =
    activeIndex !== null && total > 0 ? Math.round(((activeIndex + 1) / total) * 100) : 0;

  return (
    <section
      className="panel listening-player"
      aria-label={t("Trình phát bài nghe", "Listening audio player")}
    >
      <div className="listening-player-top">
        <div className="listening-player-title">
          <span className="listening-player-icon" aria-hidden="true">
            {isUnsupported ? <VolumeX size={18} /> : <Headphones size={18} />}
          </span>
          <div>
            <p className="eyebrow">
              {audio.hasCustomAudio
                ? t("BẢN GHI ÂM", "AUDIO RECORDING")
                : t("GIỌNG ĐỌC TRÌNH DUYỆT (WEB SPEECH)", "BROWSER AUDIO (WEB SPEECH)")}
            </p>
            <p className="listening-speaker-line">
              {activeSegment ? (
                <>
                  <strong>{activeSegment.speaker}</strong>
                  <span className="muted">
                    {" · "}
                    {t(
                      `Lượt ${activeIndex! + 1}/${total}`,
                      `Turn ${activeIndex! + 1} of ${total}`,
                    )}
                    {audio.playingSingle
                      ? t(" · Đang nghe dẫn chứng", " · Evidence replay")
                      : ""}
                  </span>
                </>
              ) : (
                <span className="muted">
                  {t(
                    `${total} lượt thoại · Bấm Phát để bắt đầu nghe`,
                    `${total} spoken turns · Press Play to start listening`,
                  )}
                </span>
              )}
            </p>
          </div>
        </div>
        <Badge tone={isPlaying ? "green" : "neutral"}>
          <Volume2 size={12} />
          {isUnsupported
            ? t("Không hỗ trợ âm thanh", "Audio unavailable")
            : isPlaying
              ? t("Đang phát", "Playing")
              : audio.status === "paused"
                ? t("Tạm dừng", "Paused")
                : t("Sẵn sàng", "Ready")}
        </Badge>
      </div>

      {isUnsupported ? (
        <p className="inline-warning mt-4" role="status">
          {t(
            "Trình duyệt hiện không hỗ trợ Web Speech API. Bạn vẫn có thể mở phần bản ghi lời thoại (transcript) để luyện đọc hiểu và làm bài.",
            "This browser does not support Web Speech API audio. You can still open the transcript to practise and check your answers.",
          )}
        </p>
      ) : (
        <>
          <div className="listening-progress-track" aria-label={t("Tiến độ lượt thoại", "Segment progress")}>
            {exercise.transcript.map((seg, idx) => {
              const reached = activeIndex !== null && idx <= activeIndex;
              const current = activeIndex === idx;
              return (
                <button
                  key={seg.id}
                  type="button"
                  disabled={!allowSeek}
                  className={`listening-progress-step ${reached ? "is-reached" : ""} ${current ? "is-current" : ""}`}
                  onClick={() => audio.playFrom(idx)}
                  title={
                    allowSeek
                      ? `${seg.speaker} (${idx + 1}/${total})`
                      : t("Chế độ thi thử không cho tua từng lượt", "Seeking is disabled in Exam mode")
                  }
                  aria-label={`${t("Phát từ lượt", "Play from turn")} ${idx + 1}: ${seg.speaker}`}
                />
              );
            })}
          </div>
          <div className="listening-progress-meta">
            <span className="text-xs muted">
              {activeIndex !== null ? `${progressPct}%` : "0%"}
            </span>
            <span className="text-xs muted">
              {allowSeek
                ? t("Bấm vào thanh tiến độ hoặc lời thoại để nhảy đoạn", "Click any segment bar or transcript turn to jump")
                : t("Chế độ thi thử: nghe liền mạch như phòng thi", "Exam mode: continuous playback")}
            </span>
          </div>

          <div className="listening-controls">
            <div className="listening-controls-main">
              {allowSeek && (
                <button
                  type="button"
                  className="icon-button"
                  onClick={audio.stepPrev}
                  disabled={activeIndex === null || activeIndex <= 0}
                  aria-label={t("Lượt thoại trước", "Previous turn")}
                  title={t("Lượt thoại trước", "Previous turn")}
                >
                  <SkipBack size={18} />
                </button>
              )}
              <Button
                type="button"
                onClick={isPlaying ? audio.pause : audio.play}
                aria-label={isPlaying ? t("Tạm dừng", "Pause") : t("Phát bài nghe", "Play audio")}
              >
                {isPlaying ? <Pause size={16} /> : <Play size={16} />}
                {isPlaying
                  ? t("Tạm dừng", "Pause")
                  : audio.status === "paused"
                    ? t("Nghe tiếp", "Resume")
                    : t("Phát bài nghe", "Play audio")}
              </Button>
              {allowSeek && (
                <button
                  type="button"
                  className="icon-button"
                  onClick={audio.stepNext}
                  disabled={activeIndex !== null && activeIndex >= total - 1}
                  aria-label={t("Lượt thoại tiếp theo", "Next turn")}
                  title={t("Lượt thoại tiếp theo", "Next turn")}
                >
                  <SkipForward size={18} />
                </button>
              )}
              <button
                type="button"
                className="icon-button"
                onClick={() => audio.playFrom(0)}
                aria-label={t("Nghe lại từ đầu", "Restart from beginning")}
                title={t("Nghe lại từ đầu", "Restart from beginning")}
              >
                <RotateCcw size={17} />
              </button>
            </div>

            <div className="listening-speed" role="group" aria-label={t("Tốc độ đọc", "Playback speed")}>
              <span className="text-xs muted">{t("Tốc độ", "Speed")}</span>
              {PLAYBACK_RATES.map((speed) => (
                <button
                  key={speed}
                  type="button"
                  disabled={!allowSeek && speed !== 1}
                  className={`listening-speed-btn ${audio.rate === speed ? "is-active" : ""}`}
                  aria-pressed={audio.rate === speed}
                  onClick={() => audio.setRate(speed)}
                >
                  {speed}×
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
