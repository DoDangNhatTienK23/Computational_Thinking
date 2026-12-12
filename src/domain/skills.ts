/**
 * Khai báo các kỹ năng của ứng dụng. Trang chung (tổng quan, lộ trình) chỉ đọc bản tóm tắt
 * mà mỗi kỹ năng cung cấp, nên thêm kỹ năng mới không phải sửa các trang chung.
 */
import type { SpeakingAttemptView } from "./speaking";
import type { SubmissionRecord } from "./submissions";

export const skillIds = ["writing", "speaking"] as const;
export type SkillId = (typeof skillIds)[number];

export interface SkillInfo {
  id: SkillId;
  name: string;
  en: string;
  route: string;
  /** Tiêu chí chấm của kỹ năng; mỗi kỹ năng một bộ riêng. */
  criteria: readonly string[];
  /** Tên gọi của một lượt làm bài, dùng trong câu chữ chung. */
  unit: { vi: string; en: string };
}

export const skills: Record<SkillId, SkillInfo> = {
  writing: {
    id: "writing", name: "Viết", en: "Writing", route: "/writing",
    criteria: ["TR", "CC", "LR", "GRA"], unit: { vi: "bài viết", en: "essays" },
  },
  speaking: {
    id: "speaking", name: "Nói", en: "Speaking", route: "/speaking",
    criteria: ["FC", "LR", "GRA", "PR"], unit: { vi: "bài nói", en: "recordings" },
  },
};

/** Đường dẫn trang của từng kỹ năng, để không viết cứng địa chỉ ở nhiều nơi. */
export const writingRoutes = {
  home: "/writing",
  prompts: "/writing/prompts",
  write: "/writing/write",
  grading: "/writing/grading",
  history: "/writing/history",
  practice: "/writing/practice",
  guide: "/writing/guide",
  report: (id: string) => `/writing/history/${id}`,
} as const;
export const speakingRoutes = {
  home: "/speaking",
  history: "/speaking/history",
  guide: "/speaking/guide",
} as const;

export interface SkillSummary {
  skill: SkillId;
  /** Số bài đã có điểm. */
  count: number;
  /** Số bài đang chờ chấm. */
  pending: number;
  /** Số bài chấm lỗi. */
  failed: number;
  /** Band ước lượng của bài chấm gần nhất. */
  latestBand: number | null;
  /** Tiêu chí có điểm thấp nhất trong bài chấm gần nhất. */
  weakestCriterion: string | null;
  /** Điểm theo thời gian, cũ trước, để vẽ biểu đồ chung. */
  series: { at: string; band: number }[];
  /** Thời điểm của bài gần nhất, kể cả bài chưa có điểm. */
  lastAt: string | null;
}

const empty = (skill: SkillId): SkillSummary => ({
  skill, count: 0, pending: 0, failed: 0, latestBand: null, weakestCriterion: null, series: [], lastAt: null,
});

/** Tiêu chí thấp nhất; điểm bằng nhau thì lấy tiêu chí đứng trước theo thứ tự rubric. */
export function weakest(scores: Record<string, number | null | undefined>, order: readonly string[]): string | null {
  let result: string | null = null;
  let low = Infinity;
  for (const id of order) {
    const value = scores[id];
    if (typeof value === "number" && value < low) { low = value; result = id; }
  }
  return result;
}

export function writingSummary(records: SubmissionRecord[]): SkillSummary {
  const summary = empty("writing");
  const graded = records
    .filter((record) => record.report && record.report.evaluation.overall !== null)
    .sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
  summary.count = graded.length;
  summary.pending = records.filter((record) => record.status === "queued" || record.status === "running").length;
  summary.failed = records.filter((record) => record.status === "failed").length;
  summary.series = graded.map((record) => ({ at: record.submittedAt, band: record.report!.evaluation.overall! }));
  const latest = graded.at(-1);
  if (latest) {
    summary.latestBand = latest.report!.evaluation.overall;
    summary.weakestCriterion = weakest(latest.report!.evaluation.scores, skills.writing.criteria);
  }
  summary.lastAt = records.reduce<string | null>((last, record) => !last || record.submittedAt > last ? record.submittedAt : last, null);
  return summary;
}

/** Điểm tiêu chí trong kết quả Speaking; chỉ nhận số hợp lệ, vì kết quả đến từ dịch vụ AI. */
export function speakingScores(result: unknown): Record<string, number> {
  const scores = (result as { scores?: Record<string, unknown> } | null)?.scores;
  if (!scores || typeof scores !== "object") return {};
  const out: Record<string, number> = {};
  for (const id of skills.speaking.criteria) {
    const value = scores[id];
    if (typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 9) out[id] = value;
  }
  return out;
}

export function speakingSummary(attempts: SpeakingAttemptView[]): SkillSummary {
  const summary = empty("speaking");
  const graded = attempts
    .filter((attempt) => attempt.status === "succeeded" && attempt.overallBand !== null)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  summary.count = graded.length;
  summary.pending = attempts.filter((attempt) => attempt.status === "queued" || attempt.status === "running").length;
  summary.failed = attempts.filter((attempt) => attempt.status === "failed").length;
  summary.series = graded.map((attempt) => ({ at: attempt.createdAt, band: attempt.overallBand! }));
  const latest = graded.at(-1);
  if (latest) {
    summary.latestBand = latest.overallBand;
    summary.weakestCriterion = weakest(speakingScores(latest.result), skills.speaking.criteria);
  }
  summary.lastAt = attempts.reduce<string | null>((last, attempt) => !last || attempt.createdAt > last ? attempt.createdAt : last, null);
  return summary;
}

/** Tên tiêu chí của từng kỹ năng, để trang chung gọi tên được mà không phụ thuộc rubric của kỹ năng nào. */
export const criterionNames: Record<string, [vi: string, en: string]> = {
  TR: ["Đáp ứng đề bài", "Task Response"],
  CC: ["Mạch lạc và liên kết", "Coherence and Cohesion"],
  LR: ["Vốn từ", "Lexical Resource"],
  GRA: ["Ngữ pháp", "Grammar"],
  FC: ["Trôi chảy và mạch lạc", "Fluency and Coherence"],
  PR: ["Phát âm", "Pronunciation"],
};

export type StepKind = "draft" | "failed" | "pending" | "first" | "stale" | "weak";
export interface TodayStep { skill: SkillId; kind: StepKind; criterion?: string }

/** Số ngày không luyện thì nhắc luyện lại. */
export const STALE_DAYS = 3;
const MAX_STEPS = 4;

/**
 * Việc nên làm hôm nay, gộp từ mọi kỹ năng. Thứ tự ưu tiên: bài viết dở, bài chấm lỗi,
 * bài đang chờ chấm, kỹ năng chưa làm lần nào, kỹ năng lâu chưa luyện, rồi tiêu chí yếu nhất.
 */
export function todaySteps(summaries: SkillSummary[], options: { hasWritingDraft: boolean; now: number }): TodayStep[] {
  const steps: TodayStep[] = [];
  if (options.hasWritingDraft) steps.push({ skill: "writing", kind: "draft" });
  for (const item of summaries) if (item.failed > 0) steps.push({ skill: item.skill, kind: "failed" });
  for (const item of summaries) if (item.pending > 0) steps.push({ skill: item.skill, kind: "pending" });
  for (const item of summaries) if (item.lastAt === null) steps.push({ skill: item.skill, kind: "first" });
  const staleMs = STALE_DAYS * 86_400_000;
  for (const item of summaries) {
    if (item.lastAt !== null && options.now - Date.parse(item.lastAt) > staleMs) steps.push({ skill: item.skill, kind: "stale" });
  }
  for (const item of summaries) {
    if (item.weakestCriterion) steps.push({ skill: item.skill, kind: "weak", criterion: item.weakestCriterion });
  }
  // Mỗi cặp kỹ năng và loại việc chỉ một lần.
  const seen = new Set<string>();
  return steps.filter((step) => !seen.has(`${step.skill}:${step.kind}`) && !!seen.add(`${step.skill}:${step.kind}`)).slice(0, MAX_STEPS);
}

export interface ActivityItem { skill: SkillId; at: string; title: string; href: string; band: number | null; status: "queued" | "running" | "succeeded" | "failed" }

/** Hoạt động gần đây của mọi kỹ năng, mới nhất trước. */
export function recentActivity(
  records: SubmissionRecord[],
  attempts: SpeakingAttemptView[],
  titles: { writing: (code: string) => string; speaking: (code: string) => string },
  limit = 6,
): ActivityItem[] {
  const items: ActivityItem[] = [
    ...records.map((record): ActivityItem => ({
      skill: "writing", at: record.submittedAt, title: titles.writing(record.promptCode), href: writingRoutes.report(record.id),
      band: record.report?.evaluation.overall ?? null, status: record.status,
    })),
    ...attempts.map((attempt): ActivityItem => ({
      skill: "speaking", at: attempt.createdAt, title: titles.speaking(attempt.promptCode), href: speakingRoutes.history,
      band: attempt.overallBand, status: attempt.status,
    })),
  ];
  return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}
