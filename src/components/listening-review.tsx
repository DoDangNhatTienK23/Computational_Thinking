"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Headphones,
  Info,
  Quote,
  RotateCcw,
  Sparkles,
  XCircle,
} from "lucide-react";
import type {
  EvaluatedListeningQuestion,
  ListeningEvaluation,
  ListeningExercise,
} from "@/domain/listening";
import { useLocale } from "./locale";
import { Badge, Button } from "./ui";

function highlightQuote(sentence: string, quote?: string) {
  if (!quote) return sentence;
  const idx = sentence.toLowerCase().indexOf(quote.toLowerCase());
  if (idx < 0) return quote;
  return (
    <>
      {sentence.slice(0, idx)}
      <mark>{sentence.slice(idx, idx + quote.length)}</mark>
      {sentence.slice(idx + quote.length)}
    </>
  );
}

function questionSummary(item: EvaluatedListeningQuestion) {
  const q = item.question;
  if (q.kind === "gap_fill") {
    return `${q.promptBefore ? `${q.promptBefore} ` : ""}______${q.promptAfter ? ` ${q.promptAfter}` : ""}`;
  }
  return q.prompt;
}

function formatUserAnswer(item: EvaluatedListeningQuestion, emptyLabel: string) {
  const raw = item.check.userAnswer;
  if (!raw) return emptyLabel;
  if (item.question.kind === "mcq" || item.question.kind === "matching") {
    const found = item.question.options.find(
      (opt) => opt.key.toUpperCase() === raw.toUpperCase(),
    );
    return found ? `${found.key}. ${found.text}` : raw;
  }
  return raw;
}

export function ListeningReview({
  exercise,
  evaluation,
  audioSupported,
  activeEvidenceSegmentId,
  onPlayEvidence,
  onRetry,
  hideSummary = false,
  numberOffset = 0,
}: {
  exercise: ListeningExercise;
  evaluation: ListeningEvaluation;
  audioSupported: boolean;
  activeEvidenceSegmentId: string | null;
  onPlayEvidence: (segmentId: string) => void;
  onRetry?: () => void;
  hideSummary?: boolean;
  numberOffset?: number;
}) {
  const { language, t } = useLocale();
  const [wrongOnly, setWrongOnly] = useState(false);

  const missedCount = evaluation.totalCount - evaluation.correctCount;
  const visibleItems = wrongOnly
    ? evaluation.items.filter((item) => !item.check.isCorrect)
    : evaluation.items;

  return (
    <section
      className="listening-review"
      aria-label={t("Kết quả và giải thích đáp án", "Results and answer explanations")}
    >
      {!hideSummary ? (
        <div className="panel listening-review-summary">
          <div className="listening-score-grid">
            <div>
              <p className="eyebrow">{t("KẾT QUẢ LƯỢT NGHE", "LISTENING RESULT")}</p>
              <h2 className="mt-2">
                {evaluation.correctCount}/{evaluation.totalCount}{" "}
                {t("câu chính xác", "correct answers")}
              </h2>
              <p className="muted text-sm mt-2">
                {t(
                  "Mức band dưới đây chỉ là ước lượng luyện tập theo tỷ lệ câu đúng (POC), không phải điểm thi IELTS chính thức.",
                  "The band below is an indicative practice estimate scaled from your accuracy (POC), not an official IELTS score.",
                )}
              </p>
            </div>
            <div className="listening-score-pills">
              <div className="listening-stat-box">
                <span className="micro-label">{t("ĐỘ CHÍNH XÁC", "ACCURACY")}</span>
                <strong>{evaluation.accuracyPct}%</strong>
              </div>
              <div className="listening-stat-box">
                <span className="micro-label">{t("ƯỚC LƯỢNG", "ESTIMATE")}</span>
                <strong>
                  {evaluation.indicativeBand > 0
                    ? `~${evaluation.indicativeBand.toFixed(1)}`
                    : "—"}
                </strong>
              </div>
            </div>
          </div>

          <div className="listening-review-actions">
            <div className="listening-filter-tabs" role="group" aria-label={t("Lọc câu hỏi", "Filter questions")}>
              <button
                type="button"
                className={`listening-tab ${!wrongOnly ? "is-active" : ""}`}
                aria-pressed={!wrongOnly}
                onClick={() => setWrongOnly(false)}
              >
                {t(`Tất cả (${evaluation.totalCount})`, `All (${evaluation.totalCount})`)}
              </button>
              <button
                type="button"
                className={`listening-tab ${wrongOnly ? "is-active" : ""}`}
                aria-pressed={wrongOnly}
                disabled={missedCount === 0}
                onClick={() => setWrongOnly(true)}
              >
                {t(`Cần xem lại (${missedCount})`, `Needs review (${missedCount})`)}
              </button>
            </div>
            <div className="flex flex-wrap gap-3">
              {onRetry && (
                <Button variant="secondary" type="button" onClick={onRetry}>
                  <RotateCcw size={15} /> {t("Làm lại bài này", "Try again")}
                </Button>
              )}
              <Link href="/listening/prompts" className="btn btn-ghost">
                <ArrowLeft size={15} /> {t("Chọn bài khác", "Other exercises")}
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
          <div className="listening-filter-tabs" role="group" aria-label={t("Lọc câu hỏi", "Filter questions")}>
            <button
              type="button"
              className={`listening-tab ${!wrongOnly ? "is-active" : ""}`}
              aria-pressed={!wrongOnly}
              onClick={() => setWrongOnly(false)}
            >
              {t(`Tất cả (${evaluation.totalCount})`, `All (${evaluation.totalCount})`)}
            </button>
            <button
              type="button"
              className={`listening-tab ${wrongOnly ? "is-active" : ""}`}
              aria-pressed={wrongOnly}
              disabled={missedCount === 0}
              onClick={() => setWrongOnly(true)}
            >
              {t(`Cần xem lại (${missedCount})`, `Needs review (${missedCount})`)}
            </button>
          </div>
          <span className="text-sm muted">
            {evaluation.correctCount}/{evaluation.totalCount} {t("câu đúng ở phần này", "correct in this part")}
          </span>
        </div>
      )}

      <div className="listening-feedback-list">
        {visibleItems.map((item) => {
          const { question, check, evidence } = item;
          const segment = evidence.segmentId
            ? exercise.transcript.find((seg) => seg.id === evidence.segmentId)
            : undefined;
          const explanation =
            language === "en"
              ? (evidence.explanationEn ?? evidence.explanationVi)
              : (evidence.explanationVi ?? evidence.explanationEn);
          const distractor =
            language === "en"
              ? (evidence.distractorNoteEn ?? evidence.distractorNoteVi)
              : (evidence.distractorNoteVi ?? evidence.distractorNoteEn);
          const isFocused = Boolean(segment && activeEvidenceSegmentId === segment.id);

          return (
            <article
              key={question.id}
              id={`listening-review-q-${question.id}`}
              className={`panel listening-feedback-card ${check.isCorrect ? "is-correct" : "is-wrong"} ${isFocused ? "is-focused" : ""}`}
            >
              <div className="listening-feedback-head">
                <div className="flex items-center flex-wrap gap-2">
                  <span className="listening-q-num">Q{question.number + numberOffset}</span>
                  <Badge tone={check.isCorrect ? "green" : "amber"}>
                    {check.isCorrect ? (
                      <>
                        <CheckCircle2 size={12} /> {t("Chính xác", "Correct")}
                      </>
                    ) : check.status === "unanswered" ? (
                      <>
                        <XCircle size={12} /> {t("Chưa trả lời", "Unanswered")}
                      </>
                    ) : (
                      <>
                        <XCircle size={12} /> {t("Chưa đúng", "Incorrect")}
                      </>
                    )}
                  </Badge>
                  {evidence.source === "auto-matched" && (
                    <Badge>
                      <Sparkles size={12} />{" "}
                      {t("Tự đối chiếu từ lời thoại", "Auto-matched in transcript")}
                    </Badge>
                  )}
                </div>
                {segment && audioSupported && (
                  <button
                    type="button"
                    className="btn btn-secondary listening-evidence-btn"
                    onClick={() => onPlayEvidence(segment.id)}
                  >
                    <Headphones size={14} />
                    {t("Nghe đoạn dẫn chứng", "Play evidence")}
                  </button>
                )}
              </div>

              <p className="listening-feedback-prompt" lang="en">
                {questionSummary(item)}
              </p>

              <div className="listening-answer-compare">
                <div>
                  <span className="micro-label">{t("BẠN TRẢ LỜI", "YOUR ANSWER")}</span>
                  <p className={check.isCorrect ? "green-text" : "listening-wrong-text"} lang="en">
                    {formatUserAnswer(item, t("Chưa điền", "No answer"))}
                  </p>
                </div>
                <div>
                  <span className="micro-label">{t("ĐÁP ÁN CHẤP NHẬN", "ACCEPTED ANSWER")}</span>
                  <p className="green-text" lang="en">
                    {check.displayAnswers.join(" / ")}
                  </p>
                </div>
              </div>

              {check.diagnostic === "word_limit_exceeded" && question.kind === "gap_fill" && (
                <p className="listening-diagnostic" role="note">
                  <AlertTriangle size={15} />
                  <span>
                    {t(
                      `Câu trả lời vượt giới hạn tối đa ${question.wordLimit} từ nên không được tính điểm theo quy tắc IELTS.`,
                      `Your answer exceeds the ${question.wordLimit}-word limit, so IELTS scoring marks it incorrect.`,
                    )}
                  </span>
                </p>
              )}

              {check.diagnostic === "close_spelling" && (
                <p className="listening-diagnostic" role="note">
                  <AlertTriangle size={15} />
                  <span>
                    {t(
                      "Bạn nghe rất gần đúng nhưng lệch nhẹ chính tả — trong IELTS Listening chính tả cần chính xác.",
                      "You were very close, with a minor spelling mismatch — IELTS Listening requires exact spelling.",
                    )}
                  </span>
                </p>
              )}

              {check.diagnostic === "duplicate_in_group" && (
                <p className="listening-diagnostic" role="note">
                  <AlertTriangle size={15} />
                  <span>
                    {t(
                      "Đáp án này đã được chọn và tính điểm ở một câu khác trong cùng nhóm (không tính trùng lặp).",
                      "This option was already credited in another question of the same multi-select group (duplicates cannot score twice).",
                    )}
                  </span>
                </p>
              )}

              {explanation && (
                <p className="listening-explanation">{explanation}</p>
              )}

              {distractor && (
                <p className="listening-distractor">
                  <Info size={15} />
                  <span>{distractor}</span>
                </p>
              )}

              {(segment || evidence.evidenceQuote) && (
                <blockquote className="evidence-quote mt-4" lang="en">
                  <Quote size={17} />
                  <p>
                    {segment && (
                      <strong className="listening-quote-speaker">{segment.speaker}: </strong>
                    )}
                    {segment
                      ? highlightQuote(segment.text, evidence.evidenceQuote)
                      : evidence.evidenceQuote}
                  </p>
                </blockquote>
              )}

              {evidence.source === "none" && (
                <p className="muted text-xs mt-3">
                  {t(
                    "Câu hỏi này chưa có giải thích biên soạn riêng; hãy bấm vào từng lượt trong phần lời thoại để nghe lại.",
                    "No authored explanation is attached to this item; use the transcript panel to replay any turn.",
                  )}
                </p>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
