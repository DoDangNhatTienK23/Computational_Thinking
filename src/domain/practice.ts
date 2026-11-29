import { z } from "zod";
import { exerciseContentSchema } from "./content";
import { levelForBand } from "./level";
import { countWords, criterionIds, levelIds, type CriterionId, type LevelId } from "./models";

export const MIN_PRACTICE_WORDS = 15;
export const MAX_PRACTICE_CHARS = 10000;
export const CHECKLIST_SIZE = 3;
/** Số gợi ý tạo sau mỗi lượt chấm (UC-LRN-07: 2–4). */
export const MIN_SUGGESTIONS = 2;
export const MAX_SUGGESTIONS = 3;

export const attemptStatuses = ["suggested", "in_progress", "saved", "skipped", "done"] as const;
export type AttemptStatus = (typeof attemptStatuses)[number];
export const isOpen = (status: AttemptStatus) => status === "suggested" || status === "in_progress" || status === "saved";

/** Nhận xét trong báo cáo mà bài luyện nhắm tới. */
export const attemptFeedbackSchema = z.object({
  id: z.string(),
  submissionId: z.string(),
  criterion: z.enum(criterionIds),
  source: z.string(),
  title: z.string(),
  evidence: z.string(),
  explanation: z.string(),
  explanationEn: z.string().nullable(),
  action: z.string(),
  suggestion: z.string().nullable(),
  paragraph: z.number().nullable(),
  offset: z.number().nullable(),
});
export type AttemptFeedback = z.infer<typeof attemptFeedbackSchema>;

export const attemptSchema = z.object({
  id: z.string(),
  status: z.enum(attemptStatuses),
  itemId: z.string(),
  title: z.string(),
  intro: z.string(),
  skill: z.string(),
  skillName: z.string(),
  criterion: z.enum(criterionIds),
  level: z.enum(levelIds).nullable(),
  minutes: z.number(),
  /** null khi bài luyện đã bị gỡ, chưa duyệt hoặc thiếu nội dung. */
  content: exerciseContentSchema.nullable(),
  /** null khi bài viết gốc đã bị xóa. */
  feedback: attemptFeedbackSchema.nullable(),
  response: z.string(),
  checks: z.array(z.boolean()).length(CHECKLIST_SIZE),
  createdAt: z.string(),
  completedAt: z.string().nullable(),
});
export type Attempt = z.infer<typeof attemptSchema>;

export const skillStateSchema = z.object({
  skill: z.string(),
  name: z.string(),
  criterion: z.enum(criterionIds),
  /** Band ước lượng gần nhất của tiêu chí chứa kỹ năng; 0 khi chưa có. */
  level: z.number(),
  errorCount: z.number(),
  completed: z.number(),
  updatedAt: z.string(),
});
export type SkillState = z.infer<typeof skillStateSchema>;

export const practiceDataSchema = z.object({
  attempts: z.array(attemptSchema),
  skills: z.array(skillStateSchema),
  /** Các bài nộp mà học viên đã mở báo cáo. */
  viewed: z.array(z.string()),
});
export type PracticeData = z.infer<typeof practiceDataSchema>;

/** Mở bài luyện cho một nhận xét, hoặc luyện lại một lần làm đã xong. */
export const openAttemptInput = z.union([
  z.object({ feedbackId: z.uuid() }),
  z.object({ attemptId: z.uuid() }),
  z.object({ itemId: z.uuid() }),
]);
export type OpenAttemptInput = z.infer<typeof openAttemptInput>;

export const attemptActionInput = z.object({
  action: z.enum(["draft", "save", "skip", "complete"]),
  response: z.string().max(MAX_PRACTICE_CHARS),
  checks: z.array(z.boolean()).length(CHECKLIST_SIZE),
});
export type AttemptActionInput = z.infer<typeof attemptActionInput>;

export const canComplete = (response: string, checks: boolean[]) =>
  countWords(response) >= MIN_PRACTICE_WORDS && checks.length === CHECKLIST_SIZE && checks.every(Boolean);

export interface ItemCandidate {
  id: string;
  skill: string;
  criterion: CriterionId;
  level: LevelId | null;
}

/**
 * Bài luyện phù hợp nhất: cùng kỹ năng và mức, rồi cùng kỹ năng, rồi cùng tiêu chí.
 * Danh sách đầu vào xếp bài mới trước.
 */
export function chooseItem<T extends ItemCandidate>(
  items: T[],
  wanted: { skill: string; criterion: CriterionId; level: LevelId },
  exclude: ReadonlySet<string> = new Set(),
): T | null {
  const rank = (item: T) => {
    if (item.skill === wanted.skill) return item.level === wanted.level ? 0 : 1;
    if (item.criterion === wanted.criterion) return item.level === wanted.level ? 2 : 3;
    return Infinity;
  };
  let best: T | null = null;
  for (const item of items) {
    if (exclude.has(item.id) || rank(item) === Infinity) continue;
    if (!best || rank(item) < rank(best)) best = item;
  }
  return best;
}

export interface SuggestionSource {
  id: string;
  criterion: CriterionId;
  skill: string;
  level: LevelId | null;
  /** Có việc cụ thể để làm (cách sửa hoặc hành động gợi ý). */
  actionable: boolean;
}

/** Xếp nhận xét nên luyện trước: có việc cụ thể, rồi tiêu chí điểm thấp; mỗi kỹ năng một nhận xét trước. */
export function prioritiseFeedback<T extends SuggestionSource>(
  findings: T[], bands: Partial<Record<CriterionId, number | null>>,
): T[] {
  const band = (item: T) => bands[item.criterion] ?? 10;
  const sorted = [...findings].sort((a, b) => Number(b.actionable) - Number(a.actionable) || band(a) - band(b));
  const first = new Map<string, T>();
  for (const item of sorted) if (!first.has(item.skill)) first.set(item.skill, item);
  const leading = [...first.values()];
  return [...leading, ...sorted.filter((item) => !leading.includes(item))];
}

/** Mức luyện: theo nhận xét, rồi theo band tiêu chí, cuối cùng một band dưới mục tiêu. */
export function suggestedLevel(level: LevelId | null, band: number | null | undefined, targetBand: number): LevelId {
  return level ?? levelForBand(band ?? targetBand - 1);
}
