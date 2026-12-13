"use client";

import { useState } from "react";
import {
  ExternalLink,
  Eye,
  EyeOff,
  Headphones,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Youtube,
} from "lucide-react";
import type { ListeningExercise, ListeningMode } from "@/domain/listening";
import {
  PLAYBACK_RATES,
  type ListeningAudioController,
} from "@/services/listening-audio";
import { useLocale } from "./locale";
import { Badge, Button } from "./ui";

function formatClock(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return "0:00";
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${String(rem).padStart(2, "0")}`;
}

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
  const [showVideo, setShowVideo] = useState(false);

  const total = exercise.transcript.length;
  const activeIndex = audio.activeSegmentIndex;
  const activeSegment = activeIndex !== null ? exercise.transcript[activeIndex] : null;
  const isPlaying = audio.status === "playing";
  const isUnsupported = audio.status === "unsupported";
  const isYouTube = audio.sourceType === "youtube";
  const allowSeek = mode === "practice" || submitted;

  const partStart = exercise.audioStartTime ?? 0;
  const partEnd = exercise.audioEndTime;
  const timeProgressPct =
    isYouTube && partEnd && partEnd > partStart && audio.currentTimeSec !== null
      ? Math.max(
          0,
          Math.min(100, Math.round(((audio.currentTimeSec - partStart) / (partEnd - partStart)) * 100)),
        )
      : activeIndex !== null && total > 0
        ? Math.round(((activeIndex + 1) / total) * 100)
        : 0;

  return (
    <section
      className="panel listening-player"
      aria-label={t("Trình phát bài nghe", "Listening audio player")}
    >
      <div className="listening-player-top">
        <div className="listening-player-title">
          <span className="listening-player-icon" aria-hidden="true">
            {isUnsupported ? (
              <VolumeX size={18} />
            ) : isYouTube ? (
              <Youtube size={18} />
            ) : (
              <Headphones size={18} />
            )}
          </span>
          <div>
            <p className="eyebrow">
              {isYouTube
                ? t(
                    `ÂM THANH YOUTUBE GỐC (${formatClock(partStart)}–${formatClock(partEnd)})`,
                    `ORIGINAL YOUTUBE AUDIO (${formatClock(partStart)}–${formatClock(partEnd)})`,
                  )
                : audio.sourceType === "audio"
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
                      `Đoạn ${activeIndex! + 1}/${total}`,
                      `Segment ${activeIndex! + 1} of ${total}`,
                    )}
                    {isYouTube && audio.currentTimeSec !== null
                      ? ` · ${formatClock(audio.currentTimeSec)}`
                      : ""}
                    {audio.playingSingle
                      ? t(" · Đang nghe dẫn chứng", " · Evidence replay")
                      : ""}
                  </span>
                </>
              ) : (
                <span className="muted">
                  {isYouTube && !audio.youtubeReady && !audio.youtubeError
                    ? t("Đang kết nối trình phát YouTube…", "Connecting to YouTube player…")
                    : t(
                        `${total} đoạn thoại · Bấm Phát để bắt đầu nghe`,
                        `${total} segments · Press Play to start listening`,
                      )}
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          {isYouTube && exercise.youtubeVideoId && (
            <button
              type="button"
              className="listening-speed-btn listening-yt-toggle-btn"
              aria-expanded={showVideo}
              onClick={() => setShowVideo((v) => !v)}
            >
              {showVideo ? <EyeOff size={13} /> : <Eye size={13} />}
              {showVideo ? t("Ẩn video", "Hide video") : t("Hiện video", "Show video")}
            </button>
          )}
          {exercise.youtubeVideoId && (
            <button
              type="button"
              className="listening-speed-btn"
              onClick={() => audio.setPreferTts(!audio.preferTts)}
              title={
                audio.preferTts
                  ? t("Chuyển về âm thanh gốc từ YouTube", "Switch back to original YouTube audio")
                  : t("Dùng giọng đọc trình duyệt nếu YouTube bị chặn", "Use browser TTS fallback if YouTube is blocked")
              }
            >
              {audio.preferTts
                ? t("Dùng audio YouTube", "Use YouTube audio")
                : t("Dự phòng TTS", "TTS fallback")}
            </button>
          )}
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
      </div>

      {/* Giữ iframe YouTube luôn gắn ẩn 1×1px khi mặc định để phát audio gốc mượt mà; bật Hiện video sẽ mở rộng ngay mà không ngắt tiếng */}
      {isYouTube && exercise.youtubeVideoId && (
        <div
          className={showVideo ? "listening-yt-bar" : "listening-yt-hidden-host"}
          aria-hidden={!showVideo}
        >
          <div className={`listening-yt-frame-wrap ${showVideo ? "is-expanded" : "is-hidden"}`}>
            <div ref={audio.youtubeContainerRef} className="listening-yt-mount" />
          </div>
          {showVideo && (
            <div className="listening-yt-links">
              <button
                type="button"
                className="text-link text-xs"
                onClick={() => setShowVideo(false)}
              >
                <EyeOff size={14} /> {t("Ẩn video", "Hide video")}
              </button>
              <a
                href={`https://www.youtube.com/watch?v=${exercise.youtubeVideoId}&t=${Math.floor(partStart)}s`}
                target="_blank"
                rel="noreferrer"
                className="text-link text-xs"
              >
                <ExternalLink size={13} />
                {t("Mở trên YouTube", "Open on YouTube")}
              </a>
            </div>
          )}
        </div>
      )}

      {isYouTube && audio.youtubeError && (
        <p className="inline-warning mt-3" role="status">
          {t(
            "Không tải được trình phát YouTube (có thể do mạng hoặc trình chặn quảng cáo). Hãy bấm “Dự phòng TTS” ở góc trên để nghe bằng giọng đọc trình duyệt.",
            "Could not load the YouTube player (network or ad-blocker restriction). Click “TTS fallback” above to listen using browser speech.",
          )}
        </p>
      )}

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
                  disabled={!allowSeek || (isYouTube && !audio.youtubeReady)}
                  className={`listening-progress-step ${reached ? "is-reached" : ""} ${current ? "is-current" : ""}`}
                  onClick={() => audio.playFrom(idx)}
                  title={
                    allowSeek
                      ? `${seg.speaker} (${idx + 1}/${total})${seg.startTime !== undefined ? ` · ${formatClock(seg.startTime)}` : ""}`
                      : t("Chế độ thi thử không cho tua từng đoạn", "Seeking is disabled in Exam mode")
                  }
                  aria-label={`${t("Phát từ đoạn", "Play from segment")} ${idx + 1}: ${seg.speaker}`}
                />
              );
            })}
          </div>
          <div className="listening-progress-meta">
            <span className="text-xs muted">
              {timeProgressPct}%
              {isYouTube && partEnd
                ? ` · ${formatClock(audio.currentTimeSec ?? partStart)} / ${formatClock(partEnd)}`
                : ""}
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
                  disabled={(isYouTube && !audio.youtubeReady) || activeIndex === null || activeIndex <= 0}
                  aria-label={t("Đoạn trước", "Previous segment")}
                  title={t("Đoạn trước", "Previous segment")}
                >
                  <SkipBack size={18} />
                </button>
              )}
              <Button
                type="button"
                disabled={isYouTube && !audio.youtubeReady && !audio.youtubeError}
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
                  disabled={(isYouTube && !audio.youtubeReady) || (activeIndex !== null && activeIndex >= total - 1)}
                  aria-label={t("Đoạn tiếp theo", "Next segment")}
                  title={t("Đoạn tiếp theo", "Next segment")}
                >
                  <SkipForward size={18} />
                </button>
              )}
              <button
                type="button"
                className="icon-button"
                disabled={isYouTube && !audio.youtubeReady}
                onClick={() => audio.playFrom(0)}
                aria-label={t("Nghe lại từ đầu Part", "Restart this Part")}
                title={t("Nghe lại từ đầu Part", "Restart this Part")}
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
                  disabled={(!allowSeek && speed !== 1) || (isYouTube && !audio.youtubeReady)}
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
