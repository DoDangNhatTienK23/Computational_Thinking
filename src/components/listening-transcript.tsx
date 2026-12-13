"use client";

import { useEffect, useRef } from "react";
import { Eye, EyeOff, Lock, Play, Volume2 } from "lucide-react";
import type {
  EvaluatedListeningQuestion,
  ListeningExercise,
  ListeningMode,
} from "@/domain/listening";
import { useLocale } from "./locale";
import { Badge } from "./ui";

function renderHighlightedText(text: string, quotes: string[]) {
  const valid = quotes
    .map((q) => q.trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  if (!valid.length) return text;

  const lower = text.toLowerCase();
  for (const quote of valid) {
    const start = lower.indexOf(quote.toLowerCase());
    if (start >= 0) {
      const end = start + quote.length;
      return (
        <>
          {text.slice(0, start)}
          <mark>{text.slice(start, end)}</mark>
          {text.slice(end)}
        </>
      );
    }
  }
  return text;
}

export function ListeningTranscript({
  exercise,
  mode,
  submitted,
  visible,
  onToggleVisible,
  activeSegmentIndex,
  focusedSegmentId,
  evaluatedItems,
  audioSupported,
  onPlaySegment,
  numberOffset = 0,
}: {
  exercise: ListeningExercise;
  mode: ListeningMode;
  submitted: boolean;
  visible: boolean;
  onToggleVisible: () => void;
  activeSegmentIndex: number | null;
  focusedSegmentId: string | null;
  evaluatedItems: EvaluatedListeningQuestion[] | null;
  audioSupported: boolean;
  onPlaySegment: (index: number) => void;
  numberOffset?: number;
}) {
  const { t } = useLocale();
  const locked = mode === "exam" && !submitted && audioSupported;
  const turnRefs = useRef<Record<string, HTMLLIElement | null>>({});

  // Cuộn mượt tới lượt thoại đang được chọn làm dẫn chứng.
  useEffect(() => {
    if (!focusedSegmentId || !visible || locked) return;
    turnRefs.current[focusedSegmentId]?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  }, [focusedSegmentId, visible, locked]);

  // Gom các câu hỏi gắn với từng đoạn thoại để hiện chip Q1, Q2 sau khi nộp bài.
  const linkedBySegment = new Map<
    string,
    { number: number; isCorrect: boolean; quote?: string }[]
  >();
  if (submitted && evaluatedItems) {
    for (const item of evaluatedItems) {
      if (!item.evidence.segmentId) continue;
      const list = linkedBySegment.get(item.evidence.segmentId) ?? [];
      list.push({
        number: item.question.number + numberOffset,
        isCorrect: item.check.isCorrect,
        quote: item.evidence.evidenceQuote,
      });
      linkedBySegment.set(item.evidence.segmentId, list);
    }
  }

  return (
    <section
      className="panel listening-transcript"
      aria-label={t("Bản ghi lời thoại", "Interactive transcript")}
    >
      <div className="listening-transcript-header">
        <div>
          <p className="eyebrow">{t("LỜI THOẠI", "TRANSCRIPT")}</p>
          <h3>{t("Bản ghi theo từng lượt nói", "Turn-by-turn transcript")}</h3>
        </div>
        {locked ? (
          <Badge>
            <Lock size={12} /> {t("Mở sau khi nộp bài", "Unlocks after submit")}
          </Badge>
        ) : (
          <button
            type="button"
            className="text-link text-xs"
            onClick={onToggleVisible}
            aria-expanded={visible}
          >
            {visible ? <EyeOff size={15} /> : <Eye size={15} />}
            {visible ? t("Ẩn lời thoại", "Hide transcript") : t("Hiện lời thoại", "Show transcript")}
          </button>
        )}
      </div>

      {locked ? (
        <p className="muted text-sm mt-3">
          {t(
            "Ở chế độ Thi thử, lời thoại được ẩn để mô phỏng phòng thi thật. Nộp bài để xem toàn bộ lời thoại có tô sáng dẫn chứng.",
            "In Exam mode, the transcript stays hidden until you submit. Submit your answers to inspect the highlighted evidence.",
          )}
        </p>
      ) : !visible ? (
        <p className="muted text-sm mt-3">
          {t(
            "Lời thoại đang ẩn để bạn tập trung nghe trước. Bấm “Hiện lời thoại” bất cứ lúc nào khi cần đối chiếu.",
            "The transcript is hidden so you can focus on listening first. Select “Show transcript” anytime to check along.",
          )}
        </p>
      ) : (
        <ol className="listening-turns">
          {exercise.transcript.map((seg, idx) => {
            const isActive = activeSegmentIndex === idx;
            const isFocused = focusedSegmentId === seg.id;
            const links = linkedBySegment.get(seg.id) ?? [];
            const quotes = links.flatMap((link) => (link.quote ? [link.quote] : []));

            return (
              <li
                key={seg.id}
                ref={(el) => {
                  turnRefs.current[seg.id] = el;
                }}
                className={`listening-turn ${isActive ? "is-active" : ""} ${isFocused ? "is-evidence" : ""}`}
              >
                <div className="listening-turn-meta">
                  <span className="listening-turn-speaker">
                    {isActive && <Volume2 size={13} aria-hidden="true" />}
                    <strong>{seg.speaker}</strong>
                    <span className="text-xs muted">#{idx + 1}</span>
                  </span>
                  <div className="listening-turn-actions">
                    {links.map((link) => (
                      <Badge
                        key={link.number}
                        tone={link.isCorrect ? "green" : "amber"}
                      >
                        Q{link.number}
                      </Badge>
                    ))}
                    {audioSupported && (
                      <button
                        type="button"
                        className="listening-turn-play"
                        onClick={() => onPlaySegment(idx)}
                        aria-label={`${t("Phát từ lượt", "Play from turn")} ${idx + 1}`}
                        title={t("Phát từ lượt này", "Play from this turn")}
                      >
                        <Play size={12} /> {t("Nghe", "Play")}
                      </button>
                    )}
                  </div>
                </div>
                <p lang="en">
                  {submitted && quotes.length
                    ? renderHighlightedText(seg.text, quotes)
                    : seg.text}
                </p>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
