import { z } from "zod";

export const criterionIds = ["TR", "CC", "LR", "GRA"] as const;
export type CriterionId = (typeof criterionIds)[number];
export const criteria: Record<
  CriterionId,
  { name: string; short: string; description: string }
> = {
  TR: {
    name: "Task Response",
    short: "Đáp ứng đề bài",
    description:
      "Trả lời đủ yêu cầu, giữ lập trường rõ và phát triển luận điểm.",
  },
  CC: {
    name: "Coherence & Cohesion",
    short: "Mạch lạc & liên kết",
    description:
      "Sắp xếp ý có trình tự và kết nối các câu, đoạn một cách tự nhiên.",
  },
  LR: {
    name: "Lexical Resource",
    short: "Vốn từ vựng",
    description: "Dùng từ chính xác, phù hợp ngữ cảnh và kết hợp từ tự nhiên.",
  },
  GRA: {
    name: "Grammatical Range & Accuracy",
    short: "Ngữ pháp & độ chính xác",
    description:
      "Kết hợp cấu trúc câu đa dạng với ngữ pháp và dấu câu chính xác.",
  },
};
export const levelIds = ["foundation", "developing", "advanced"] as const;
export type LevelId = (typeof levelIds)[number];
export const levels: Record<
  LevelId,
  { name: string; nameEn: string; bands: string; cefr: string }
> = {
  foundation: { name: "Nền tảng", nameEn: "Foundation", bands: "≤ 5.0", cefr: "A2–B1" },
  developing: { name: "Phát triển", nameEn: "Developing", bands: "5.5–6.5", cefr: "B2" },
  advanced: { name: "Nâng cao", nameEn: "Advanced", bands: "≥ 7.0", cefr: "C1+" },
};
export const questionTypes = [
  "Opinion",
  "Discussion",
  "Problem / Solution",
  "Advantages / Disadvantages",
  "Two-part question",
] as const;
export type QuestionType = (typeof questionTypes)[number];
export interface Prompt {
  id: string;
  title: string;
  text: string;
  instruction: string;
  topic: string;
  type: QuestionType;
  focus: CriterionId;
  minutes: number;
  source: string;
  version: string;
}
export const draftSchema = z.object({
  id: z.string(),
  promptId: z.string(),
  essay: z.string().max(40000),
  mode: z.enum(["practice", "exam"]),
  remainingSeconds: z.number().min(0).max(7200),
  deadlineAt: z.number().int().min(0).nullable(),
  durationMinutes: z.number().min(5).max(120),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  submittedAt: z.string().datetime().optional(),
  revisionOf: z.string().optional(),
});
export type Draft = z.infer<typeof draftSchema>;
export const findingSchema = z.object({
  id: z.string(),
  criterion: z.enum(criterionIds),
  title: z.string(),
  evidence: z.string(),
  explanation: z.string(),
  action: z.string(),
  paragraph: z.number().int().positive().optional(),
  offset: z.number().int().nonnegative().optional(),
  explanationEn: z.string().optional(),
  aspect: z.union([z.literal(1), z.literal(2)]).optional(),
  suggestion: z.string().optional(),
  kind: z.enum(["observation", "reflection"]),
  skill: z.enum(["argument", "cohesion", "precision", "sentence"]),
  /** Level the evaluator judged from the learner's own text for this point. */
  level: z.enum(levelIds).optional(),
});
export type Finding = z.infer<typeof findingSchema>;
const mistralSections = z.object({
  TR: z.string().min(1), CC: z.string().min(1), LR: z.string().min(1), GRA: z.string().min(1),
  overall: z.string().min(1), improvement: z.string(),
});
export const mistralFeedbackSchema = z.object({
  feedback: mistralSections,
  translations: mistralSections.partial(),
});
export const evaluationSchema = z.object({
  provider: z.enum(["curated-demo", "basic-checks", "local-mistral"]),
  rubricVersion: z.string(),
  overall: z.number().min(0).max(9).nullable(),
  scores: z.object({
    TR: z.number().nullable(),
    CC: z.number().nullable(),
    LR: z.number().nullable(),
    GRA: z.number().nullable(),
  }),
  summary: z.string(),
  findings: z.array(findingSchema),
  proofreading: z.array(findingSchema).optional(),
  criterionFeedback: z.object({ TR: z.string(), CC: z.string(), LR: z.string(), GRA: z.string() }).optional(),
  rawFeedback: z.string().optional(),
  mistralFeedback: mistralFeedbackSchema.optional(),
});
export type Evaluation = z.infer<typeof evaluationSchema>;
export const submissionSchema = z.object({
  id: z.string(),
  promptId: z.string(),
  essay: z.string().max(40000),
  createdAt: z.string().datetime(),
  elapsedSeconds: z.number().min(0),
  mode: z.enum(["practice", "exam"]),
  evaluation: evaluationSchema,
  revisionOf: z.string().optional(),
  isDemo: z.boolean(),
});
export type Submission = z.infer<typeof submissionSchema>;
export const practiceAttemptSchema = z.object({
  id: z.string(),
  submissionId: z.string(),
  findingId: z.string(),
  response: z.string().max(10000),
  completedAt: z.string().datetime(),
  checks: z.array(z.boolean()).length(3),
});
export type PracticeAttempt = z.infer<typeof practiceAttemptSchema>;
export const weeklyActivitySchema = z.object({
  id: z.string(),
  kind: z.enum(["write", "practice", "guide"]),
  submissionId: z.string().optional(),
  findingId: z.string().optional(),
  level: z.enum(levelIds).optional(),
  completedAt: z.string().datetime().optional(),
});
export type WeeklyActivity = z.infer<typeof weeklyActivitySchema>;
export const weeklyPlanSchema = z.object({
  week: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  targetBand: z.number().min(4).max(9).multipleOf(0.5),
  sourceSubmissionId: z.string().optional(),
  activities: z.array(weeklyActivitySchema),
});
export type WeeklyPlan = z.infer<typeof weeklyPlanSchema>;
export const stateSchema = z.object({
  version: z.literal(1),
  profile: z.object({
    name: z.string().min(1).max(60),
    targetBand: z.number().min(4).max(9).multipleOf(0.5),
    examDate: z.string().regex(/^$|^\d{4}-\d{2}-\d{2}$/),
    language: z.enum(["vi", "en"]).default("vi"),
    privateProfile: z.boolean().default(true),
  }),
  draft: draftSchema.nullable(),
  submissions: z.array(submissionSchema),
  attempts: z.array(practiceAttemptSchema),
  bookmarks: z.array(z.string()),
  feedbackVotes: z.record(z.string(), z.enum(["helpful", "unhelpful", "issue"])),
  feedbackNotes: z.record(z.string(), z.string().max(1000)).default({}),
  practiceStatuses: z.record(z.string(), z.enum(["saved", "skipped"])).default({}),
  archivedDrafts: z.array(draftSchema).default([]),
  roadmapPlans: z.record(z.string(), weeklyPlanSchema).default({}),
  exerciseDrafts: z.record(z.string(), z.string().max(10000)).default({}),
  reportViews: z.array(z.string()).default([]),
});
export type LearningState = z.infer<typeof stateSchema>;

export function countWords(text: string): number {
  return (text.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu) ?? []).length;
}
export function paragraphs(text: string): string[] {
  return text
    .trim()
    .split(/\n\s*\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}
export function remainingTime(draft: Draft, now = Date.now()): number {
  return draft.deadlineAt === null
    ? draft.remainingSeconds
    : Math.max(0, Math.ceil((draft.deadlineAt - now) / 1000));
}
export function elapsedTime(draft: Draft, now = Date.now()): number {
  return Math.max(0, draft.durationMinutes * 60 - remainingTime(draft, now));
}
export function formatTime(seconds: number): string {
  const value = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(value / 60)
    .toString()
    .padStart(2, "0")}:${(value % 60).toString().padStart(2, "0")}`;
}
export function formatDate(date: string): string {
  return new Intl.DateTimeFormat("vi-VN", {
    day: "numeric",
    month: "short",
  }).format(new Date(date));
}
/** Bài đã nộp lên máy chủ, giữ trong trình duyệt cho đến khi chấm xong. */
export function submittedDraft(
  submission: { id: string; promptCode: string; mode: Draft["mode"]; content: string; durationSeconds: number; elapsedSeconds: number; submittedAt: string },
  revisionOf?: string,
): Draft {
  return draftSchema.parse({
    id: submission.id,
    promptId: submission.promptCode,
    essay: submission.content,
    mode: submission.mode,
    durationMinutes: submission.durationSeconds / 60,
    remainingSeconds: submission.durationSeconds - submission.elapsedSeconds,
    deadlineAt: null,
    createdAt: submission.submittedAt,
    updatedAt: submission.submittedAt,
    submittedAt: submission.submittedAt,
    revisionOf,
  });
}
