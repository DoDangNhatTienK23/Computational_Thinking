import { z } from "zod";
import { evaluationSchema, type Submission } from "./models";

/** Số lượt chấm tối đa cho một bài nộp, tính cả lần chấm lại. */
export const MAX_RUNS_PER_SUBMISSION = 3;
/** Chu kỳ trang web hỏi lại trạng thái các bài đang chờ chấm. */
export const STATUS_POLL_MS = 5000;
export const MAX_NOTE_CHARS = 1000;
export const UNGRADABLE_INPUT = "ungradable_input";

export const runStatuses = ["queued", "running", "succeeded", "failed"] as const;
export const limitationIds = ["uncalibrated", "no_offtopic_check", "offtopic_ai_check", "off_topic_suspected", "short_essay", "no_quotes", "basic_checks"] as const;
export type LimitationId = (typeof limitationIds)[number];

export const feedbackRatingSchema = z.object({
  rating: z.enum(["helpful", "unhelpful"]).nullable(),
  reported: z.boolean(),
  note: z.string(),
});
export type FeedbackRating = z.infer<typeof feedbackRatingSchema>;

export const submissionRecordSchema = z.object({
  id: z.string(),
  promptCode: z.string(),
  content: z.string(),
  elapsedSeconds: z.number(),
  mode: z.enum(["practice", "exam"]),
  submittedAt: z.string(),
  revisionOf: z.string().nullable(),
  status: z.enum(runStatuses),
  errorCode: z.string().nullable(),
  canRetry: z.boolean(),
  /** Chỉ có khi status = succeeded. */
  report: z.object({
    evaluation: evaluationSchema,
    confidence: z.enum(["low", "medium", "high"]).nullable(),
    /** Mã trong limitationIds, hoặc câu chữ sẵn có trong dữ liệu mẫu của database. */
    limitations: z.array(z.string()),
    ratings: z.record(z.string(), feedbackRatingSchema),
  }).nullable(),
});
export type SubmissionRecord = z.infer<typeof submissionRecordSchema>;

export const ratingInput = z.object({
  rating: z.enum(["helpful", "unhelpful"]).optional(),
  report: z.literal(true).optional(),
  note: z.string().trim().max(MAX_NOTE_CHARS).optional(),
}).refine((value) => value.rating || value.report, { message: "Cần đánh giá hoặc báo lỗi." });
export type RatingInput = z.infer<typeof ratingInput>;

export const isPending = (record: SubmissionRecord) => record.status === "queued" || record.status === "running";

/** Bài đã có báo cáo, ở dạng các trang lịch sử, lộ trình và bài luyện đang dùng. */
export function gradedSubmissions(records: SubmissionRecord[]): Submission[] {
  return records.flatMap((record) => record.report ? [{
    id: record.id,
    promptId: record.promptCode,
    essay: record.content,
    createdAt: record.submittedAt,
    elapsedSeconds: record.elapsedSeconds,
    mode: record.mode,
    revisionOf: record.revisionOf ?? undefined,
    evaluation: record.report.evaluation,
    isDemo: false,
  }] : []);
}
