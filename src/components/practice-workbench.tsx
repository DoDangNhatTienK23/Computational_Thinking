"use client";

import { useState, type ReactNode } from "react";
import { Check, CheckCircle2, Eye, PenLine, Quote } from "lucide-react";
import { useLocale } from "./locale";
import { Button } from "./ui";
import type { Exercise } from "@/domain/content";
import { MAX_PRACTICE_CHARS, MIN_PRACTICE_WORDS, canComplete } from "@/domain/practice";
import { countWords, paragraphs, type LevelId } from "@/domain/models";

/** Nhận xét mà bài luyện nhắm tới. */
export interface PracticeTarget {
  title: string;
  evidence: string;
  explanation: string;
  action: string;
  suggestion?: string | null;
  paragraph?: number | null;
  offset?: number | null;
}

/** Màn làm bài: đề bài luyện, câu trả lời và danh sách tự rà soát. */
export function PracticeWorkbench({ exercise, level, target, essay, response, checks, onResponse, onChecks, onComplete, busy, status, actions }: {
  exercise: Omit<Exercise, "title" | "intro">;
  level: LevelId;
  target: PracticeTarget | null;
  essay?: string;
  response: string;
  checks: boolean[];
  onResponse: (value: string) => void;
  onChecks: (value: boolean[]) => void;
  onComplete: () => void;
  busy?: boolean;
  /** Dòng trạng thái lưu hoặc lỗi. */
  status?: ReactNode;
  /** Nút Lưu để làm sau, Bỏ qua. */
  actions?: ReactNode;
}) {
  const { t } = useLocale();
  const [showExample, setShowExample] = useState(false);
  // Nhận xét có cách sửa cụ thể thì luyện đúng câu đó; còn lại luyện theo bài của ngân hàng.
  const targeted = Boolean(target?.evidence && (target.suggestion || (target.paragraph && target.action)));
  const paragraph = targeted && target?.paragraph && essay ? paragraphs(essay)[target.paragraph - 1] : undefined;
  const start = target?.offset ?? paragraph?.indexOf(target?.evidence ?? "") ?? -1;
  const end = start + (target?.evidence.length ?? 0);
  const context = start >= 0 && paragraph?.slice(start, end) === target?.evidence ? paragraph : undefined;
  const applyAgain = {
    foundation: t("Áp dụng cách sửa vào một câu đơn mới.", "Apply the change in a new simple sentence."),
    developing: t("Áp dụng cách sửa trong một ngữ cảnh khác và kiểm tra lại nghĩa.", "Apply the change in a different context and check the meaning."),
    advanced: t("Áp dụng cách sửa trong một đoạn ngắn và giải thích vì sao cách viết đó phù hợp với đoạn.", "Apply the change in a short paragraph and explain why it fits."),
  }[level];
  const checklist = targeted ? [
    t("Tôi đã sửa đúng cụm hoặc câu được nêu trong nhận xét.", "I addressed the phrase or sentence in the feedback."),
    t("Tôi đã đọc lại để chắc rằng cách sửa phù hợp ngữ cảnh.", "I checked that the revision fits the context."),
    t("Tôi đã thử áp dụng cách sửa vào một câu khác.", "I applied the same change in another sentence."),
  ] : exercise.checklist;

  return (
    <div className="practice-grid">
      <aside>
        {target && <div className="panel practice-context">
          <span className="eyebrow">{t("VÌ SAO BẠN LUYỆN ĐIỀU NÀY?", "WHY PRACTISE THIS?")}</span>
          <h3 className="mt-3 mb-4">{target.title}</h3>
          {target.evidence && <blockquote className="evidence-quote" lang="en">
            <Quote size={17} />
            <p>{context ? <>{context.slice(0, start)}<mark>{target.evidence}</mark>{context.slice(end)}</> : target.evidence}</p>
          </blockquote>}
          <p className="muted whitespace-pre-line mt-4">{target.explanation}</p>
        </div>}
        <div className="practice-steps">
          <p className="eyebrow">{t("BA BƯỚC ĐỂ THỬ", "THREE STEPS TO TRY")}</p>
          {exercise.steps.map((step, i) => <div key={step}><span>{i + 1}</span><p>{step}</p></div>)}
        </div>
        <div className="practice-steps">
          <p className="eyebrow">{t("TRỌNG TÂM Ở MỨC NÀY", "FOCUS AT THIS LEVEL")}</p>
          {exercise.focus.map((point, i) => <div key={point}><span>{i + 1}</span><p>{point}</p></div>)}
          {exercise.references?.map((reference) => (
            <a key={reference.url} className="text-link text-xs" href={reference.url} target="_blank" rel="noreferrer">{reference.label}</a>
          ))}
        </div>
      </aside>
      <section className="panel practice-work">
        <div className="pane-label">
          <PenLine size={15} /> {t("ĐẾN LƯỢT BẠN", "YOUR TURN")}{" "}
          <span className="text-xs muted ml-auto">{t("Viết bằng tiếng Anh", "Write in English")}</span>
        </div>
        {targeted && target && <div className="px-6 pt-4 text-sm">
          <p>{t("Sửa câu có cụm được trích dẫn.", "Revise the sentence containing the quoted phrase.")} {applyAgain}</p>
          {target.action && <p className="mt-2">{target.action}</p>}
          {target.suggestion && <p className="mt-2"><strong>{t("Gợi ý", "Suggestion")} </strong><span lang="en">{target.suggestion}</span></p>}
        </div>}
        <textarea
          aria-label={t("Câu trả lời bài luyện", "Practice response")}
          lang="en"
          className="practice-editor essay-font"
          placeholder={targeted ? t("Viết câu đã sửa và một câu mới…", "Write the revised sentence and a new one…") : exercise.starter}
          value={response}
          maxLength={MAX_PRACTICE_CHARS}
          onChange={(e) => onResponse(e.target.value)}
        />
        <div className="flex justify-between items-center px-6 pb-5">
          <span className="text-xs muted">
            {countWords(response)} {t(`từ · tối thiểu ${MIN_PRACTICE_WORDS} từ để tự rà soát`, `words · at least ${MIN_PRACTICE_WORDS} words for self-review`)}
          </span>
          <button className="text-link text-xs" onClick={() => setShowExample((v) => !v)} aria-expanded={showExample}>
            <Eye size={14} />
            {showExample ? t("Ẩn ví dụ", "Hide example") : t("Xem một ví dụ khác", "See a different example")}
          </button>
        </div>
        {showExample && (
          <div className="exercise-example">
            <span className="micro-label">{t("VÍ DỤ MINH HỌA Ở CHỦ ĐỀ KHÁC", "EXAMPLE FROM A DIFFERENT TOPIC")}</span>
            <p className="essay-font whitespace-pre-line" lang="en">{exercise.example}</p>
            <span className="text-xs muted">{t("Tham khảo cách phát triển ý; hãy tự viết nội dung của bạn.", "Use this to understand development, then write your own content.")}</span>
          </div>
        )}
        {actions && <div className="flex flex-wrap justify-end gap-3 px-6 pb-5">{actions}</div>}
        <div className="self-review">
          <h3><CheckCircle2 size={18} /> {t("Tự đọc lại trước khi hoàn thành", "Review your answer before finishing")}</h3>
          <p className="muted text-sm mb-4">{t("Đây là tự đánh giá theo hướng dẫn, không phải kết quả chấm tự động.", "This is guided self-review, not an automated assessment.")}</p>
          {checklist.map((item, i) => (
            <label key={item} className="checklist-item">
              <input type="checkbox" checked={checks[i] ?? false} onChange={(e) => onChecks(checks.map((v, index) => index === i ? e.target.checked : v))} />
              <span>{item}</span>
            </label>
          ))}
          {status}
          <Button onClick={onComplete} disabled={busy || !canComplete(response, checks)} className="w-full mt-6">
            <Check size={16} />
            {t("Hoàn thành & chọn bước tiếp theo", "Finish & choose your next step")}
          </Button>
        </div>
      </section>
    </div>
  );
}
