"use client";

import { AlertTriangle, CheckCircle2, Send } from "lucide-react";
import {
  countAnswerWords,
  type ListeningExercise,
  type ListeningQuestion,
} from "@/domain/listening";
import { useLocale } from "./locale";
import { Badge, Button } from "./ui";

function QuestionKindLabel({ question }: { question: ListeningQuestion }) {
  const { t } = useLocale();
  if (question.kind === "mcq") {
    return <Badge>{t("Trắc nghiệm", "Multiple choice")}</Badge>;
  }
  if (question.kind === "matching") {
    return <Badge>{t("Nối thông tin", "Matching")}</Badge>;
  }
  const limitLabel = question.allowNumbers
    ? t(
        `Tối đa ${question.wordLimit} từ / số`,
        `Max ${question.wordLimit} ${question.wordLimit === 1 ? "word" : "words"} / number`,
      )
    : t(
        `Tối đa ${question.wordLimit} từ`,
        `Max ${question.wordLimit} ${question.wordLimit === 1 ? "word" : "words"}`,
      );
  return <Badge>{limitLabel}</Badge>;
}

export function ListeningQuestions({
  exercise,
  answers,
  onChange,
  onSubmit,
}: {
  exercise: ListeningExercise;
  answers: Record<string, string>;
  onChange: (questionId: string, value: string) => void;
  onSubmit: () => void;
}) {
  const { t } = useLocale();
  const answeredCount = exercise.questions.filter(
    (q) => (answers[q.id] ?? "").trim().length > 0,
  ).length;
  const total = exercise.questions.length;

  return (
    <section
      className="panel listening-worksheet"
      aria-label={t("Phiếu câu hỏi bài nghe", "Listening question sheet")}
    >
      <div className="listening-worksheet-head">
        <div>
          <p className="eyebrow">{t("PHIẾU TRẢ LỜI", "QUESTION SHEET")}</p>
          <h2>{t("Trả lời trong khi nghe", "Answer while listening")}</h2>
        </div>
        <Badge tone={answeredCount === total ? "green" : "neutral"}>
          <CheckCircle2 size={12} />
          {answeredCount}/{total} {t("câu đã điền", "answered")}
        </Badge>
      </div>

      <p className="muted text-sm mb-5">
        {t(exercise.instructionsVi, exercise.instructionsEn)}
      </p>

      <div className="listening-question-list">
        {exercise.questions.map((question) => {
          const value = answers[question.id] ?? "";
          const wordCount = question.kind === "gap_fill" ? countAnswerWords(value) : 0;
          const overLimit = question.kind === "gap_fill" && wordCount > question.wordLimit;

          return (
            <article key={question.id} className="listening-question-card">
              <div className="listening-question-header">
                <span className="listening-q-num">Q{question.number}</span>
                <QuestionKindLabel question={question} />
              </div>

              {question.kind === "gap_fill" && (
                <div className="listening-gap-block">
                  <p className="listening-gap-sentence" lang="en">
                    {question.promptBefore && <span>{question.promptBefore} </span>}
                    <input
                      type="text"
                      lang="en"
                      autoComplete="off"
                      spellCheck={false}
                      className={`input listening-gap-input ${overLimit ? "is-over" : ""}`}
                      aria-label={`${t("Câu", "Question")} ${question.number}`}
                      placeholder={t("Nhập từ nghe được…", "Type your answer…")}
                      value={value}
                      onChange={(e) => onChange(question.id, e.target.value)}
                    />
                    {question.promptAfter && <span> {question.promptAfter}</span>}
                  </p>
                  {overLimit && (
                    <p className="listening-limit-warning" role="alert">
                      <AlertTriangle size={14} />
                      {t(
                        `Bạn đang nhập ${wordCount} từ — vượt giới hạn ${question.wordLimit} từ của IELTS.`,
                        `You entered ${wordCount} words — exceeds the ${question.wordLimit}-word IELTS limit.`,
                      )}
                    </p>
                  )}
                </div>
              )}

              {question.kind === "mcq" && (
                <fieldset>
                  <legend className="listening-q-prompt" lang="en">
                    {question.prompt}
                  </legend>
                  <div className="listening-options">
                    {question.options.map((opt) => {
                      const selected = value.toUpperCase() === opt.key.toUpperCase();
                      return (
                        <label
                          key={opt.key}
                          className={`listening-option ${selected ? "is-selected" : ""}`}
                        >
                          <input
                            type="radio"
                            name={question.id}
                            value={opt.key}
                            checked={selected}
                            onChange={() => onChange(question.id, opt.key)}
                          />
                          <span className="listening-option-key">{opt.key}</span>
                          <span lang="en">{opt.text}</span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              )}

              {question.kind === "matching" && (
                <div className="listening-matching-block">
                  <p className="listening-q-prompt" lang="en">
                    {question.prompt}
                  </p>
                  <div className="listening-match-choices" role="radiogroup" aria-label={question.prompt}>
                    {question.options.map((opt) => {
                      const selected = value.toUpperCase() === opt.key.toUpperCase();
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          className={`listening-match-btn ${selected ? "is-selected" : ""}`}
                          onClick={() => onChange(question.id, opt.key)}
                        >
                          <strong>{opt.key}</strong>
                          <span lang="en">{opt.text}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>

      <div className="listening-worksheet-footer">
        <span className="text-xs muted">
          {t(
            "Câu trả lời nháp được tự lưu trên trình duyệt này.",
            "Draft answers are auto-saved in this browser.",
          )}
        </span>
        <Button type="button" onClick={onSubmit}>
          <Send size={15} />
          {t("Nộp bài & xem giải thích", "Submit & view explanations")}
        </Button>
      </div>
    </section>
  );
}
