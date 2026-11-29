import { z } from "zod";
import { exerciseContentSchema } from "./content";
import { criterionIds, levelIds, questionTypes } from "./models";

export const reviewStatuses = ["draft", "pending", "approved", "rejected"] as const;
export type ReviewStatus = (typeof reviewStatuses)[number];
export const licenses = ["owned", "permitted", "unknown"] as const;
export type License = (typeof licenses)[number];
export const USERS_PER_PAGE = 20;

const text = (max: number) => z.string().trim().min(1).max(max);
const difficulty = z.number().int().min(1).max(3);
const source = z.string().trim().max(500);

export const promptInput = z.object({
  title: text(160),
  text: text(3000),
  instruction: text(600),
  topic: text(80),
  questionType: z.enum(questionTypes),
  focus: z.enum(criterionIds),
  difficulty,
  minutes: z.number().int().min(5).max(120),
  weight: z.number().min(0.1).max(100),
  source,
  license: z.enum(licenses),
  /** Đã xem cảnh báo trùng đề và vẫn muốn lưu. */
  allowDuplicate: z.boolean().default(false),
});
export type PromptInput = z.infer<typeof promptInput>;

/** Nội dung bài luyện đúng cấu trúc mà màn luyện tập đọc được. */
export const itemContentInput = exerciseContentSchema.extend({
  steps: z.array(text(500)).min(1).max(8),
  starter: text(500),
  checklist: z.array(text(300)).length(3),
  example: text(3000),
  transferPrompt: text(1000),
  focus: z.array(text(500)).min(1).max(8),
});
export const itemInput = z.object({
  title: text(160),
  instruction: text(1500),
  skillId: z.uuid(),
  level: z.enum(levelIds),
  difficulty,
  minutes: z.number().int().min(1).max(120),
  source,
  license: z.enum(licenses),
  content: itemContentInput,
  /** Đáp án hoặc tiêu chí tự đối chiếu; bắt buộc khi duyệt. */
  answerKey: z.string().trim().max(3000),
});
export type ItemInput = z.infer<typeof itemInput>;

export const visibilityInput = z.object({ hidden: z.boolean() });
export const reviewInput = z.object({
  decision: z.enum(["approve", "reject", "changes"]),
  note: z.string().trim().max(1000).default(""),
  /** Dấu của bản đang xem; khác đi nghĩa là người khác đã sửa hoặc duyệt. */
  fingerprint: z.string().min(1),
});
export type ReviewInput = z.infer<typeof reviewInput>;

/** Bản nháp chưa đủ nguồn hoặc giấy phép thì chưa vào hàng chờ duyệt. */
export const statusForSave = (input: { source: string; license: License }): ReviewStatus =>
  input.source.trim() && input.license !== "unknown" ? "pending" : "draft";

export function reviewError(
  item: { kind: "prompt" | "item"; source: string; license: License; answerKey?: string; contentValid?: boolean },
  decision: ReviewInput["decision"], note: string,
): string {
  if (decision !== "approve") return note.trim() ? "" : "Cần nhập lý do hoặc nội dung cần sửa.";
  if (!item.source.trim() || item.license === "unknown") return "Cần nguồn và giấy phép rõ ràng mới duyệt được.";
  if (item.kind === "item" && !item.contentValid) return "Nội dung bài luyện còn thiếu hoặc sai cấu trúc.";
  if (item.kind === "item" && !item.answerKey?.trim()) return "Bài luyện cần đáp án hoặc tiêu chí đối chiếu.";
  return "";
}

const words = (value: string) => new Set(value.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);
/** Trùng hoặc gần trùng: phần lớn từ giống nhau. */
export function isNearDuplicate(a: string, b: string): boolean {
  const left = words(a);
  const right = words(b);
  if (!left.size || !right.size) return false;
  const shared = [...left].filter((word) => right.has(word)).length;
  return shared / (left.size + right.size - shared) >= 0.8;
}

const weight = z.number().min(0).max(1);
export const rubricConfig = z.object({
  criteria: z.array(z.enum(criterionIds)).refine((list) => criterionIds.every((id) => list.includes(id)) && list.length === criterionIds.length, "Cần đủ bốn tiêu chí TR, CC, LR, GRA."),
  band_step: z.union([z.literal(0.5), z.literal(1)]),
  weights: z.object({ TR: weight, CC: weight, LR: weight, GRA: weight })
    .refine((value) => Math.abs(value.TR + value.CC + value.LR + value.GRA - 1) < 0.001, "Tổng trọng số phải bằng 1."),
  descriptions: z.object({ TR: text(2000), CC: text(2000), LR: text(2000), GRA: text(2000) }).optional(),
});
export const rubricInput = z.object({ name: text(120), sourceNote: text(500), config: rubricConfig });
export type RubricInput = z.infer<typeof rubricInput>;

export const userStatusInput = z.object({
  status: z.enum(["active", "disabled"]),
  reason: z.string().trim().max(500).default(""),
}).refine((value) => value.status === "active" || value.reason.length > 0, { message: "Cần nhập lý do khi khóa tài khoản." });

export const reportStatuses = ["new", "seen", "acknowledged"] as const;
export type ReportStatus = (typeof reportStatuses)[number];
export const reportInput = z.object({ status: z.enum(reportStatuses), note: z.string().trim().max(1500).default("") });

// --- Dữ liệu trả về cho trang quản trị ---
export interface HistoryEntry { action: string; at: string; actor: string | null; note: string | null }
interface Reviewed {
  id: string;
  title: string;
  status: ReviewStatus;
  hidden: boolean;
  reviewNote: string;
  source: string;
  license: License;
  creator: string | null;
  reviewer: string | null;
  createdAt: string;
  fingerprint: string;
  history: HistoryEntry[];
}
export interface AdminPrompt extends Reviewed {
  code: string;
  version: number;
  /** Bản học viên đang thấy: bản đã duyệt mới nhất của đề. */
  inUse: boolean;
  text: string;
  instruction: string;
  topic: string;
  questionType: string;
  focus: string | null;
  difficulty: number | null;
  minutes: number;
  weight: number;
}
export interface AdminItem extends Reviewed {
  skillId: string;
  skillName: string;
  criterion: string;
  type: string;
  level: string | null;
  difficulty: number | null;
  minutes: number;
  instruction: string;
  content: unknown;
  contentValid: boolean;
  answerKey: string;
  attempts: number;
}
export interface AdminContent {
  prompts: AdminPrompt[];
  items: AdminItem[];
  skills: { id: string; name: string; criterion: string }[];
}
export interface AdminRubric {
  id: string; name: string; sourceNote: string; active: boolean; config: unknown; runs: number; createdAt: string; creator: string | null;
}
export interface AdminUser {
  id: string; email: string; name: string; role: "admin" | "learner"; status: "active" | "disabled" | "deleted";
  createdAt: string; submissions: number; lockReason: string | null;
}
export interface AdminUserPage {
  users: AdminUser[]; total: number; page: number;
  /** Tài khoản học viên đã tự xóa: chỉ còn mã. */
  deleted: { id: string; at: string }[];
}
export interface ErrorReport {
  id: string; learner: string; reportedAt: string; criterion: string; title: string; comment: string; excerpt: string; learnerNote: string;
  rubric: string; provider: string; model: string | null; promptVersion: string | null; status: ReportStatus; adminNote: string;
}
export interface ErrorReports {
  reports: ErrorReport[];
  /** Báo lỗi của bài đã xóa: chỉ còn thông tin phiên bản. */
  removed: { id: string; at: string; criterion: string; rubric: string; provider: string; model: string | null; promptVersion: string | null }[];
  failed: { id: string; at: string; errorCode: string | null; retries: number; latencyMs: number | null; rubric: string; provider: string; model: string | null }[];
}
