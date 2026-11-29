import { z } from "zod";
import { criterionIds, levelIds } from "./models";

/** Tuần học tính từ thứ Hai theo múi giờ của lớp học. */
export const PLAN_TIME_ZONE = "Asia/Ho_Chi_Minh";
export const PLAN_HISTORY = 12;

export const activityStatuses = ["pending", "done", "saved", "skipped"] as const;
export type ActivityStatus = (typeof activityStatuses)[number];

export const planActivitySchema = z.object({
  id: z.string(),
  type: z.enum(["write", "practice", "guide"]),
  status: z.enum(activityStatuses),
  level: z.enum(levelIds).nullable(),
  reason: z.string(),
  promptCode: z.string().nullable(),
  /** Bài luyện của hoạt động; null với hoạt động viết hoặc đọc hướng dẫn. */
  practice: z.object({
    itemId: z.string(),
    title: z.string(),
    criterion: z.enum(criterionIds),
    minutes: z.number(),
    available: z.boolean(),
  }).nullable(),
  feedbackId: z.string().nullable(),
  /** Lần làm mới nhất khớp hoạt động này, để mở lại. */
  attemptId: z.string().nullable(),
});
export type PlanActivity = z.infer<typeof planActivitySchema>;

export const planSchema = z.object({
  week: z.string(),
  goal: z.string(),
  targetBand: z.number().nullable(),
  sourceSubmissionId: z.string().nullable(),
  activities: z.array(planActivitySchema),
});
export type Plan = z.infer<typeof planSchema>;

export const roadmapSchema = z.object({
  currentWeek: z.string(),
  /** Các tuần có kế hoạch, mới nhất trước. */
  weeks: z.array(z.string()),
  plan: planSchema.nullable(),
});
export type Roadmap = z.infer<typeof roadmapSchema>;

export const regenerateInput = z.object({ submissionId: z.uuid().optional() });
export const isWeek = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
