"use client";

import { ArrowLeft, ArrowRight, CheckCircle2, Clock3, Flag, Send } from "lucide-react";
import type {
  FullTestQuestionDescriptor,
  ListeningExercise,
  ListeningFullTestEvaluation,
} from "@/domain/listening";
import { useLocale } from "./locale";
import { Button } from "./ui";

export function ListeningNavigator({
  variant,
  parts,
  questions,
  activePartIndex,
  activeQuestionId,
  answers,
  flaggedIds,
  evaluation,
  timerLabel,
  timerUrgent,
  onSelectPart,
  onJumpToQuestion,
  onReviewSubmit,
}: {
  variant: "bottom-dock" | "right-rail";
  parts: ListeningExercise[];
  questions: FullTestQuestionDescriptor[];
  activePartIndex: number;
  activeQuestionId: string | null;
  answers: Record<string, string>;
  flaggedIds: Set<string>;
  evaluation: ListeningFullTestEvaluation | null;
  timerLabel?: string;
  timerUrgent?: boolean;
  onSelectPart: (partIndex: number) => void;
  onJumpToQuestion: (partIndex: number, questionId: string) => void;
  onReviewSubmit?: () => void;
}) {
  const { t } = useLocale();
  const graded = evaluation !== null;

  const resultMap = new Map<string, "correct" | "incorrect" | "unanswered">();
  if (evaluation) {
    for (const partEval of evaluation.parts) {
      for (const item of partEval.evaluation.items) {
        resultMap.set(item.question.id, item.check.status);
      }
    }
  }

  function pillClass(qId: string, inActivePart: boolean) {
    const answered = (answers[qId] ?? "").trim().length > 0;
    const flagged = flaggedIds.has(qId);
    const status = resultMap.get(qId);
    const state = graded
      ? status === "correct"
        ? "is-correct"
        : status === "incorrect"
          ? "is-wrong"
          : "is-blank"
      : answered
        ? "is-answered"
        : "";
    return [
      state,
      !graded && flagged ? "is-flagged" : "",
      inActivePart ? "is-current-part" : "",
      activeQuestionId === qId ? "is-selected" : "",
    ]
      .filter(Boolean)
      .join(" ");
  }

  /* --- Study4 IELTS Test v2: Thanh điều hướng cố định phía dưới (Part mở rộng inline) --- */
  if (variant === "bottom-dock") {
    return (
      <footer
        className="s4-bottom-dock"
        aria-label={t("Điều hướng Part và câu hỏi", "Parts and questions dock")}
      >
        <div className="s4-bottom-dock-inner">
          <div className="s4-dock-parts">
            {parts.map((part, idx) => {
              const partQs = questions.filter((q) => q.partIndex === idx);
              const answeredCount = partQs.filter(
                (q) => (answers[q.question.id] ?? "").trim().length > 0,
              ).length;
              const partScore = evaluation?.partScores[idx];
              const isActive = idx === activePartIndex;

              if (!isActive) {
                return (
                  <button
                    key={part.id}
                    type="button"
                    className="s4-dock-collapsed-part"
                    onClick={() => onSelectPart(idx)}
                  >
                    <strong>Part {part.part}</strong>
                    <span>
                      {partScore
                        ? `${partScore.correctCount}/${partScore.totalCount}`
                        : `${answeredCount}/${partQs.length}`}
                    </span>
                  </button>
                );
              }

              return (
                <div key={part.id} className="s4-dock-expanded-part">
                  <span className="s4-dock-active-label">Part {part.part}</span>
                  <div className="s4-dock-q-strip">
                    {partQs.map((d) => {
                      const qId = d.question.id;
                      const flagged = flaggedIds.has(qId);
                      return (
                        <button
                          key={qId}
                          type="button"
                          className={`s4-dock-q-btn ${pillClass(qId, true)}`}
                          onClick={() => onJumpToQuestion(idx, qId)}
                          aria-label={`${t("Câu", "Question")} ${d.globalNumber}`}
                        >
                          {d.globalNumber}
                          {!graded && flagged && (
                            <Flag size={8} className="listening-q-pill-flag" aria-hidden="true" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="s4-dock-arrows">
            <button
              type="button"
              className="s4-dock-arrow-btn"
              disabled={activePartIndex <= 0}
              onClick={() => onSelectPart(activePartIndex - 1)}
              aria-label={t("Part trước", "Previous Part")}
              title={t("Part trước", "Previous Part")}
            >
              <ArrowLeft size={16} />
            </button>
            <button
              type="button"
              className="s4-dock-arrow-btn"
              disabled={activePartIndex >= parts.length - 1}
              onClick={() => onSelectPart(activePartIndex + 1)}
              aria-label={t("Part tiếp theo", "Next Part")}
              title={t("Part tiếp theo", "Next Part")}
            >
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </footer>
    );
  }

  /* --- Study4 Classic (Mặc định): Sidebar dính bên phải với bảng 5×2 theo từng Recording --- */
  return (
    <aside
      className="panel s4-right-rail"
      aria-label={t("Bảng điều hướng câu hỏi bên phải", "Right question navigation sidebar")}
    >
      {!graded && timerLabel && (
        <div className={`s4-rail-timer ${timerUrgent ? "is-urgent" : ""}`}>
          <span className="text-xs muted flex items-center gap-1.5">
            <Clock3 size={13} /> {t("Thời gian:", "Timer:")}
          </span>
          <strong>{timerLabel}</strong>
        </div>
      )}

      {!graded && onReviewSubmit && (
        <Button type="button" className="w-full" onClick={onReviewSubmit}>
          <Send size={14} /> {t("NỘP BÀI", "SUBMIT")}
        </Button>
      )}

      {!graded && (
        <p className="s4-rail-hint">
          {t(
            "Chú ý: click vào số câu hỏi trong bài để đánh dấu xem lại.",
            "Tip: click any question number in the sheet to flag it for review.",
          )}
        </p>
      )}

      <div className="s4-rail-groups">
        {parts.map((part, idx) => {
          const partQs = questions.filter((q) => q.partIndex === idx);
          const partScore = evaluation?.partScores[idx];
          const isActive = idx === activePartIndex;

          return (
            <div key={part.id} className="s4-rail-group">
              <button
                type="button"
                className={`s4-rail-group-title ${isActive ? "is-active" : ""}`}
                onClick={() => onSelectPart(idx)}
              >
                <span>Recording {part.part}</span>
                {partScore && (
                  <span className="text-xs flex items-center gap-1">
                    <CheckCircle2 size={11} /> {partScore.correctCount}/{partScore.totalCount}
                  </span>
                )}
              </button>
              <div className="s4-rail-grid">
                {partQs.map((d) => {
                  const qId = d.question.id;
                  const flagged = flaggedIds.has(qId);
                  return (
                    <button
                      key={qId}
                      type="button"
                      className={`s4-rail-box ${pillClass(qId, isActive)}`}
                      onClick={() => onJumpToQuestion(idx, qId)}
                      aria-label={`${t("Câu", "Question")} ${d.globalNumber}`}
                    >
                      {d.globalNumber}
                      {!graded && flagged && (
                        <Flag size={8} className="listening-q-pill-flag" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
