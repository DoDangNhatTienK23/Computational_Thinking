import type { Submission } from "./models";
import type { Attempt } from "./practice";

/** Bốn bước của vòng học: viết, đọc phản hồi, luyện, áp dụng vào bài mới. */
export function learningProgress(submissions: Submission[], attempts: Attempt[], viewed: string[]) {
  const personal = submissions.filter((s) => !s.isDemo);
  const latest = personal[0];
  const done = attempts.filter((a) => a.status === "done");
  return {
    latest,
    personal,
    written: personal.length > 0,
    read: !!latest && viewed.includes(latest.id),
    practiced: !!latest && done.some((a) => a.feedback?.submissionId === latest.id),
    transferred: done.some((attempt) => {
      const source = personal.find((s) => s.id === attempt.feedback?.submissionId);
      return !!source && personal.some((s) => s.promptId !== source.promptId && s.createdAt > (attempt.completedAt ?? ""));
    }),
  };
}
