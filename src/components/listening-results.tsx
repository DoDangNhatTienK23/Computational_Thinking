"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Clock3,
  MinusCircle,
  RotateCcw,
  Target,
  XCircle,
} from "lucide-react";
import {
  buildQuestionTypeDiagnostics,
  questionCategoryMeta,
  type ListeningFullTestEvaluation,
} from "@/domain/listening";
import { useLocale } from "./locale";
import { Badge, Button } from "./ui";

function formatElapsed(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

export function ListeningResultsSummary({
  evaluation,
  isFullTest,
  elapsedSeconds,
  activePartIndex,
  onSelectPart,
  onJumpToQuestion,
  onRetakeMissed,
  onRetakeAll,
}: {
  evaluation: ListeningFullTestEvaluation;
  isFullTest: boolean;
  elapsedSeconds: number;
  activePartIndex: number;
  onSelectPart: (partIndex: number) => void;
  onJumpToQuestion: (partIndex: number, questionId: string) => void;
  onRetakeMissed: () => void;
  onRetakeAll: () => void;
}) {
  const { language, t } = useLocale();
  const [diagTab, setDiagTab] = useState<number | "all">("all");

  const stats = useMemo(() => {
    let correct = 0;
    let incorrect = 0;
    let skipped = 0;
    for (const p of evaluation.parts) {
      for (const item of p.evaluation.items) {
        if (item.check.status === "correct") correct++;
        else if (item.check.status === "unanswered") skipped++;
        else incorrect++;
      }
    }
    return { correct, incorrect, skipped, missed: incorrect + skipped };
  }, [evaluation]);

  const diagnosticRows = useMemo(
    () => buildQuestionTypeDiagnostics(evaluation, diagTab),
    [evaluation, diagTab],
  );

  return (
    <section
      className="s4-results-wrap"
      aria-label={t("Kết quả và phân tích chi tiết", "Results and diagnostic analytics")}
    >
      {/* Khối tổng quan KPI kiểu Study4 */}
      <div className="panel s4-results-hero">
        <div className="s4-kpi-grid">
          <div className="s4-kpi-meta">
            <p className="eyebrow">
              {isFullTest
                ? t("KẾT QUẢ FULL TEST (40 CÂU)", "FULL TEST RESULT (40 QUESTIONS)")
                : t("KẾT QUẢ LUYỆN TẬP", "PRACTICE RESULT")}
            </p>
            <div className="s4-kpi-meta-rows mt-3">
              <div>
                <span className="muted text-sm">{t("Kết quả làm bài", "Total score")}</span>
                <strong>
                  {evaluation.totalCorrect}/{evaluation.totalQuestions}
                </strong>
              </div>
              <div>
                <span className="muted text-sm">{t("Độ chính xác", "Accuracy")}</span>
                <strong>{evaluation.accuracyPct}%</strong>
              </div>
              <div>
                <span className="muted text-sm flex items-center gap-1">
                  <Clock3 size={13} /> {t("Thời gian hoàn thành", "Time spent")}
                </span>
                <strong>{formatElapsed(elapsedSeconds)}</strong>
              </div>
              {isFullTest ? (
                <div>
                  <span className="muted text-sm">{t("IELTS Band ước lượng", "Estimated IELTS Band")}</span>
                  <strong className="green-text">
                    {evaluation.estimatedBand > 0 ? evaluation.estimatedBand.toFixed(1) : "—"}
                  </strong>
                </div>
              ) : (
                <p className="text-xs muted mt-1">
                  {t(
                    "Chọn chế độ Full Test (40 câu) để quy đổi điểm IELTS Band Score.",
                    "Take Full Test (40 questions) for an IELTS Band Score estimate.",
                  )}
                </p>
              )}
            </div>
          </div>

          <div className="s4-kpi-cards">
            <div className="s4-kpi-card is-correct">
              <CheckCircle2 size={22} />
              <span className="text-xs">{t("Trả lời đúng", "Correct")}</span>
              <strong>{stats.correct}</strong>
              <small>{t("câu hỏi", "questions")}</small>
            </div>
            <div className="s4-kpi-card is-wrong">
              <XCircle size={22} />
              <span className="text-xs">{t("Trả lời sai", "Incorrect")}</span>
              <strong>{stats.incorrect}</strong>
              <small>{t("câu hỏi", "questions")}</small>
            </div>
            <div className="s4-kpi-card is-skipped">
              <MinusCircle size={22} />
              <span className="text-xs">{t("Bỏ qua", "Skipped")}</span>
              <strong>{stats.skipped}</strong>
              <small>{t("câu hỏi", "questions")}</small>
            </div>
          </div>
        </div>

        {/* Điểm từng Part */}
        <div
          className="listening-part-scores-grid"
          style={{
            gridTemplateColumns: `repeat(${Math.min(4, evaluation.partScores.length)}, minmax(0, 1fr))`,
          }}
        >
          {evaluation.partScores.map((ps, idx) => {
            const selected = idx === activePartIndex;
            return (
              <button
                key={ps.exerciseId}
                type="button"
                className={`listening-part-score-card ${selected ? "is-selected" : ""}`}
                onClick={() => onSelectPart(idx)}
                aria-pressed={selected}
              >
                <div className="flex items-center justify-between gap-2">
                  <strong>Recording {ps.part}</strong>
                  <span className="text-xs muted">
                    Q{ps.startNumber}–{ps.endNumber}
                  </span>
                </div>
                <div className="listening-part-score-value">
                  <strong>
                    {ps.correctCount}/{ps.totalCount}
                  </strong>
                  <span className="text-xs muted">{ps.accuracyPct}%</span>
                </div>
                <div className="listening-part-bar" aria-hidden="true">
                  <span style={{ width: `${ps.accuracyPct}%` }} />
                </div>
                <span className="listening-part-score-title">
                  {language === "en" ? ps.titleEn : ps.title}
                </span>
              </button>
            );
          })}
        </div>

        <div className="listening-review-actions">
          <div className="flex flex-wrap gap-3">
            {stats.missed > 0 && (
              <Button type="button" onClick={onRetakeMissed}>
                <Target size={15} />{" "}
                {t(`Làm lại các câu sai (${stats.missed})`, `Retake missed questions (${stats.missed})`)}
              </Button>
            )}
            <Button variant="secondary" type="button" onClick={onRetakeAll}>
              <RotateCcw size={15} /> {t("Làm lại toàn bộ", "Retake all")}
            </Button>
            <Link href="/listening/prompts" className="btn btn-ghost">
              <ArrowLeft size={15} /> {t("Về trang đề thi", "Back to overview")}
            </Link>
          </div>
          {isFullTest && (
            <span className="text-xs muted">
              {t("POC · Không phải điểm thi IELTS chính thức", "POC · Not an official IELTS exam score")}
            </span>
          )}
        </div>
      </div>

      {/* Bảng Phân tích chi tiết theo dạng câu hỏi (Study4 Diagnostic Table) */}
      <div className="panel s4-diagnostics-card">
        <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
          <div>
            <p className="eyebrow">{t("PHÂN TÍCH CHI TIẾT", "DIAGNOSTIC ANALYTICS")}</p>
            <h3 className="mt-1">{t("Phân loại kết quả theo dạng câu hỏi", "Accuracy by question type")}</h3>
          </div>
          <div className="listening-filter-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={diagTab === "all"}
              className={`listening-tab ${diagTab === "all" ? "is-active" : ""}`}
              onClick={() => setDiagTab("all")}
            >
              {t("Tổng quát", "Overview")}
            </button>
            {evaluation.partScores.map((ps, idx) => (
              <button
                key={ps.exerciseId}
                type="button"
                role="tab"
                aria-selected={diagTab === idx}
                className={`listening-tab ${diagTab === idx ? "is-active" : ""}`}
                onClick={() => setDiagTab(idx)}
              >
                Part {ps.part}
              </button>
            ))}
          </div>
        </div>

        <div className="s4-diag-table-wrap">
          <table className="s4-diag-table">
            <thead>
              <tr>
                <th>{t("Phân loại câu hỏi", "Question category")}</th>
                <th>{t("Đúng", "Right")}</th>
                <th>{t("Sai", "Wrong")}</th>
                <th>{t("Bỏ qua", "Skip")}</th>
                <th>{t("Chính xác", "Accuracy")}</th>
                <th>{t("Danh sách câu hỏi (bấm để xem)", "Questions (click to inspect)")}</th>
              </tr>
            </thead>
            <tbody>
              {diagnosticRows.map((row) => (
                <tr key={row.category}>
                  <td>
                    <strong>
                      {language === "en"
                        ? questionCategoryMeta[row.category].labelEn
                        : questionCategoryMeta[row.category].labelVi}
                    </strong>
                  </td>
                  <td className="green-text">{row.correctCount}</td>
                  <td className="listening-wrong-text">{row.incorrectCount}</td>
                  <td className="muted">{row.skippedCount}</td>
                  <td>
                    <Badge tone={row.accuracyPct >= 75 ? "green" : "amber"}>
                      {row.accuracyPct}%
                    </Badge>
                  </td>
                  <td>
                    <div className="s4-diag-chips">
                      {row.chips.map((chip) => (
                        <button
                          key={chip.questionId}
                          type="button"
                          className={`s4-diag-chip is-${chip.status}`}
                          onClick={() => onJumpToQuestion(chip.partIndex, chip.questionId)}
                          title={`${t("Xem câu", "View Q")} ${chip.globalNumber}`}
                        >
                          {chip.globalNumber}
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
