"use client";

import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Flag, Send } from "lucide-react";
import {
  countAnswerWords,
  type ListeningExercise,
  type ListeningQuestion,
} from "@/domain/listening";
import { useLocale } from "./locale";
import { Badge, Button } from "./ui";

type GapQuestion = Extract<ListeningQuestion, { kind: "gap_fill" }>;
type McqQuestion = Extract<ListeningQuestion, { kind: "mcq" }>;
type MatchingQuestion = Extract<ListeningQuestion, { kind: "matching" }>;

type QuestionBlock =
  | { type: "gap_group"; questions: GapQuestion[] }
  | { type: "matching_matrix"; questions: MatchingQuestion[] }
  | { type: "multi_select"; groupId: string; questions: McqQuestion[] }
  | { type: "mcq_group"; questions: McqQuestion[] };

function sameOptions(
  a: { key: string; text: string }[],
  b: { key: string; text: string }[],
): boolean {
  if (a.length !== b.length) return false;
  return a.every((opt, i) => opt.key === b[i]?.key && opt.text === b[i]?.text);
}

/** Gom các câu hỏi liên tiếp cùng dạng thành từng khối chuẩn đề thi IELTS trên máy (Study4 v2). */
function groupQuestions(questions: ListeningQuestion[]): QuestionBlock[] {
  const blocks: QuestionBlock[] = [];
  for (const q of questions) {
    const last = blocks[blocks.length - 1];
    if (q.kind === "gap_fill") {
      if (last && last.type === "gap_group" && last.questions[0].wordLimit === q.wordLimit) {
        last.questions.push(q);
      } else {
        blocks.push({ type: "gap_group", questions: [q] });
      }
      continue;
    }
    if (q.kind === "matching") {
      if (last && last.type === "matching_matrix" && sameOptions(last.questions[0].options, q.options)) {
        last.questions.push(q);
      } else {
        blocks.push({ type: "matching_matrix", questions: [q] });
      }
      continue;
    }
    if (q.kind === "mcq" && q.anyOrderGroup) {
      if (last && last.type === "multi_select" && last.groupId === q.anyOrderGroup.id) {
        last.questions.push(q);
      } else {
        blocks.push({ type: "multi_select", groupId: q.anyOrderGroup.id, questions: [q] });
      }
      continue;
    }
    if (last && last.type === "mcq_group") {
      last.questions.push(q);
    } else {
      blocks.push({ type: "mcq_group", questions: [q] });
    }
  }
  return blocks;
}

function rangeLabel(questions: ListeningQuestion[], offset: number, t: (vi: string, en: string) => string) {
  if (!questions.length) return "";
  const first = questions[0].number + offset;
  const last = questions[questions.length - 1].number + offset;
  return first === last
    ? `${t("Câu", "Question")} ${first}`
    : `${t("Câu", "Questions")} ${first}–${last}`;
}

export function ListeningQuestions({
  exercise,
  answers,
  onChange,
  onSubmit,
  numberOffset = 0,
  flaggedIds,
  onToggleFlag,
  footerActions,
  activeQuestionId,
  onFocusQuestion,
  onlyQuestionIds,
}: {
  exercise: ListeningExercise;
  answers: Record<string, string>;
  onChange: (questionId: string, value: string) => void;
  onSubmit?: () => void;
  numberOffset?: number;
  flaggedIds?: Set<string>;
  onToggleFlag?: (questionId: string) => void;
  footerActions?: ReactNode;
  activeQuestionId?: string | null;
  onFocusQuestion?: (questionId: string) => void;
  onlyQuestionIds?: Set<string> | null;
}) {
  const { t } = useLocale();
  const visibleQuestions = onlyQuestionIds
    ? exercise.questions.filter((q) => onlyQuestionIds.has(q.id))
    : exercise.questions;
  const blocks = groupQuestions(visibleQuestions);
  const answeredCount = visibleQuestions.filter(
    (q) => (answers[q.id] ?? "").trim().length > 0,
  ).length;
  const total = visibleQuestions.length;

  function renderNumberChip(q: ListeningQuestion) {
    const displayNum = q.number + numberOffset;
    const flagged = flaggedIds?.has(q.id) ?? false;
    if (!onToggleFlag) {
      return <span className="s4-q-badge">{displayNum}</span>;
    }
    return (
      <button
        type="button"
        className={`s4-q-badge is-clickable ${flagged ? "is-flagged" : ""}`}
        onClick={() => onToggleFlag(q.id)}
        aria-pressed={flagged}
        title={
          flagged
            ? t("Bấm để bỏ đánh dấu xem lại", "Click to remove review flag")
            : t("Bấm vào số câu để đánh dấu xem lại", "Click question number to flag for review")
        }
      >
        {displayNum}
        {flagged && <Flag size={9} className="s4-q-badge-flag" aria-hidden="true" />}
      </button>
    );
  }

  return (
    <section
      className="panel listening-worksheet s4-worksheet"
      aria-label={t("Phiếu câu hỏi bài nghe", "Listening question sheet")}
    >
      <div className="s4-part-banner">
        <div>
          <strong>Part {exercise.part}</strong>
          <span>
            {onlyQuestionIds
              ? t(
                  `Làm lại ${total} câu cần ôn tập ở Part ${exercise.part}.`,
                  `Retaking ${total} missed ${total === 1 ? "question" : "questions"} in Part ${exercise.part}.`,
                )
              : t(
                  `Nghe và trả lời câu ${1 + numberOffset}–${exercise.questions.length + numberOffset}.`,
                  `Listen and answer questions ${1 + numberOffset}–${exercise.questions.length + numberOffset}.`,
                )}
          </span>
        </div>
        <Badge tone={answeredCount === total && total > 0 ? "green" : "neutral"}>
          <CheckCircle2 size={12} />
          {answeredCount}/{total} {t("đã điền", "answered")}
        </Badge>
      </div>

      <p className="muted text-sm mb-5">
        {t(exercise.instructionsVi, exercise.instructionsEn)}
      </p>

      <div className="s4-block-stack">
        {blocks.map((block, bIdx) => {
          /* --- 1. Note / Form Completion (Inline Numbered Inputs) --- */
          if (block.type === "gap_group") {
            const firstQ = block.questions[0];
            const limitText = firstQ.allowNumbers
              ? firstQ.wordLimit === 1
                ? "ONE WORD AND/OR A NUMBER"
                : `NO MORE THAN ${firstQ.wordLimit === 2 ? "TWO" : firstQ.wordLimit} WORDS AND/OR A NUMBER`
              : firstQ.wordLimit === 1
                ? "ONE WORD ONLY"
                : `NO MORE THAN ${firstQ.wordLimit === 2 ? "TWO" : firstQ.wordLimit} WORDS`;

            return (
              <div key={`gap-${bIdx}`} className="s4-question-block">
                <div className="s4-block-head">
                  <h3>{rangeLabel(block.questions, numberOffset, t)}</h3>
                  <Badge>{limitText}</Badge>
                </div>
                <p className="muted text-xs mb-3">
                  {t(
                    "Hoàn thành ghi chú dưới đây. Bấm vào số câu để đánh dấu xem lại.",
                    "Complete the notes below. Click any question number to flag it for review.",
                  )}
                </p>
                <div className="s4-note-sheet">
                  {block.questions.map((question) => {
                    const displayNum = question.number + numberOffset;
                    const value = answers[question.id] ?? "";
                    const wordCount = countAnswerWords(value);
                    const overLimit = wordCount > question.wordLimit;
                    const isFocused = activeQuestionId === question.id;

                    return (
                      <div
                        key={question.id}
                        id={`listening-q-${question.id}`}
                        className={`s4-note-row ${isFocused ? "is-focused" : ""}`}
                      >
                        {renderNumberChip(question)}
                        <div className="s4-note-content">
                          <p className="s4-note-line" lang="en">
                            {question.promptBefore && <span>{question.promptBefore} </span>}
                            <input
                              type="text"
                              lang="en"
                              autoComplete="off"
                              spellCheck={false}
                              className={`input s4-inline-input ${overLimit ? "is-over" : ""}`}
                              aria-label={`${t("Câu", "Question")} ${displayNum}`}
                              placeholder={`${displayNum}`}
                              value={value}
                              onFocus={() => onFocusQuestion?.(question.id)}
                              onChange={(e) => onChange(question.id, e.target.value)}
                            />
                            {question.promptAfter && <span> {question.promptAfter}</span>}
                          </p>
                          {overLimit && (
                            <p className="listening-limit-warning" role="alert">
                              <AlertTriangle size={13} />
                              {t(
                                `Đang nhập ${wordCount} từ — vượt giới hạn ${question.wordLimit} từ.`,
                                `Entered ${wordCount} words — exceeds ${question.wordLimit}-word limit.`,
                              )}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          }

          /* --- 2. Matching Matrix Table (Study4 IELTS Test v2 signature layout) --- */
          if (block.type === "matching_matrix") {
            const options = block.questions[0].options;
            return (
              <div key={`match-${bIdx}`} className="s4-question-block">
                <div className="s4-block-head">
                  <h3>{rangeLabel(block.questions, numberOffset, t)}</h3>
                  <Badge>{t("Nối thông tin · Bảng chọn nhanh", "Matching · Radio Matrix")}</Badge>
                </div>
                <div className="s4-matrix-split">
                  <div className="s4-matrix-legend">
                    <p className="eyebrow mb-2">{t("DANH SÁCH PHƯƠNG ÁN", "OPTIONS")}</p>
                    <ul lang="en">
                      {options.map((opt) => (
                        <li key={opt.key}>
                          <strong>{opt.key}</strong>
                          <span>{opt.text}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="s4-matrix-table-wrap">
                    <table className="s4-matrix-table">
                      <thead>
                        <tr>
                          <th className="s4-matrix-item-col">{t("Mục", "Item")}</th>
                          {options.map((opt) => (
                            <th key={opt.key} scope="col" className="s4-matrix-opt-col">
                              {opt.key}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {block.questions.map((question) => {
                          const displayNum = question.number + numberOffset;
                          const value = (answers[question.id] ?? "").toUpperCase();
                          const isFocused = activeQuestionId === question.id;
                          return (
                            <tr
                              key={question.id}
                              id={`listening-q-${question.id}`}
                              className={isFocused ? "is-focused" : ""}
                            >
                              <td className="s4-matrix-item-cell">
                                <div className="flex items-center gap-2">
                                  {renderNumberChip(question)}
                                  <span lang="en">{question.prompt}</span>
                                </div>
                              </td>
                              {options.map((opt) => {
                                const checked = value === opt.key.toUpperCase();
                                return (
                                  <td
                                    key={opt.key}
                                    className={`s4-matrix-radio-cell ${checked ? "is-checked" : ""}`}
                                    onClick={() => {
                                      onFocusQuestion?.(question.id);
                                      onChange(question.id, opt.key);
                                    }}
                                  >
                                    <input
                                      type="radio"
                                      name={`matrix-${question.id}`}
                                      value={opt.key}
                                      checked={checked}
                                      aria-label={`${t("Câu", "Question")} ${displayNum} — ${opt.key}: ${opt.text}`}
                                      onFocus={() => onFocusQuestion?.(question.id)}
                                      onChange={() => onChange(question.id, opt.key)}
                                    />
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            );
          }

          /* --- 3. Multi-Select Any-Order Checkboxes (e.g. Q5–7 Choose THREE A–F) --- */
          if (block.type === "multi_select") {
            const groupQs = block.questions;
            const maxPick = groupQs.length;
            const options = groupQs[0].options;
            const stem = groupQs[0].prompt.replace(/\s*\(Choice \d+ of \d+.*?\)\s*$/i, "");
            const selectedLetters = groupQs
              .map((q) => (answers[q.id] ?? "").trim().toUpperCase())
              .filter(Boolean);
            const selectedSet = new Set(selectedLetters);

            function toggleLetter(letter: string) {
              const upper = letter.toUpperCase();
              let next: string[];
              if (selectedSet.has(upper)) {
                next = selectedLetters.filter((l) => l !== upper);
              } else {
                if (selectedLetters.length >= maxPick) return;
                next = [...selectedLetters, upper].sort();
              }
              // Gán lại lần lượt vào các ô Q5, Q6, Q7 để điều hướng 1–40 và chấm điểm khớp hoàn toàn.
              groupQs.forEach((q, idx) => {
                onChange(q.id, next[idx] ?? "");
              });
              onFocusQuestion?.(groupQs[0].id);
            }

            return (
              <div
                key={`multi-${bIdx}`}
                id={`listening-q-${groupQs[0].id}`}
                className="s4-question-block"
              >
                {/* Anchor phụ cho các câu 6, 7 trong nhóm */}
                {groupQs.slice(1).map((q) => (
                  <span key={q.id} id={`listening-q-${q.id}`} className="sr-only" />
                ))}
                <div className="s4-block-head">
                  <div className="flex items-center flex-wrap gap-2">
                    <h3>{rangeLabel(groupQs, numberOffset, t)}</h3>
                    <div className="flex items-center gap-1">
                      {groupQs.map((q) => (
                        <span key={q.id}>{renderNumberChip(q)}</span>
                      ))}
                    </div>
                  </div>
                  <Badge tone={selectedLetters.length === maxPick ? "green" : "neutral"}>
                    {t(
                      `Chọn đúng ${maxPick} đáp án (${selectedLetters.length}/${maxPick}) · Không phân biệt thứ tự`,
                      `Choose ${maxPick} answers (${selectedLetters.length}/${maxPick}) · In any order`,
                    )}
                  </Badge>
                </div>
                <p className="listening-q-prompt" lang="en">
                  {stem}
                </p>
                <div className="listening-options">
                  {options.map((opt) => {
                    const checked = selectedSet.has(opt.key.toUpperCase());
                    const limitReached = !checked && selectedLetters.length >= maxPick;
                    return (
                      <label
                        key={opt.key}
                        className={`listening-option ${checked ? "is-selected" : ""} ${limitReached ? "is-disabled" : ""}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={limitReached}
                          onChange={() => toggleLetter(opt.key)}
                        />
                        <span className="listening-option-key">{opt.key}</span>
                        <span lang="en">{opt.text}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          }

          /* --- 4. Standard Multiple Choice (Single Answer) --- */
          return (
            <div key={`mcq-${bIdx}`} className="s4-question-block">
              <div className="s4-block-head">
                <h3>{rangeLabel(block.questions, numberOffset, t)}</h3>
                <Badge>{t("Chọn đáp án đúng", "Choose the correct letter")}</Badge>
              </div>
              <div className="s4-mcq-list">
                {block.questions.map((question) => {
                  const value = (answers[question.id] ?? "").toUpperCase();
                  const isFocused = activeQuestionId === question.id;
                  return (
                    <fieldset
                      key={question.id}
                      id={`listening-q-${question.id}`}
                      className={`s4-mcq-item ${isFocused ? "is-focused" : ""}`}
                    >
                      <legend className="s4-mcq-legend">
                        {renderNumberChip(question)}
                        <span lang="en">{question.prompt}</span>
                      </legend>
                      <div className="listening-options">
                        {question.options.map((opt) => {
                          const selected = value === opt.key.toUpperCase();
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
                                onFocus={() => onFocusQuestion?.(question.id)}
                                onChange={() => {
                                  onFocusQuestion?.(question.id);
                                  onChange(question.id, opt.key);
                                }}
                              />
                              <span className="listening-option-key">{opt.key}</span>
                              <span lang="en">{opt.text}</span>
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <div className="listening-worksheet-footer">
        <span className="text-xs muted">
          {t(
            "Đáp án được tự động lưu trên trình duyệt khi bạn nhập hoặc chuyển Part.",
            "Answers auto-save locally whenever you type or switch Parts.",
          )}
        </span>
        {footerActions ??
          (onSubmit && (
            <Button type="button" onClick={onSubmit}>
              <Send size={15} />
              {t("Nộp bài & xem giải thích", "Submit & view explanations")}
            </Button>
          ))}
      </div>
    </section>
  );
}
