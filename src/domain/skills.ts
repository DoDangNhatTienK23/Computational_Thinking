/**
 * Khai báo các kỹ năng của ứng dụng. Trang chung (tổng quan, lộ trình) chỉ đọc bản tóm tắt
 * mà mỗi kỹ năng cung cấp, nên thêm kỹ năng mới không phải sửa các trang chung.
 */
import type { ListeningFullTestAttempt } from "./listening";
import { speakingScores } from "./speaking-result";
import type { SpeakingAttemptView } from "./speaking";
import type { SubmissionRecord } from "./submissions";

export const skillIds = ["writing", "speaking", "listening"] as const;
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
  listening: {
    id: "listening", name: "Nghe", en: "Listening", route: "/listening",
    criteria: ["P1", "P2", "P3", "P4"], unit: { vi: "bài nghe", en: "listening tests" },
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
  prompts: "/speaking/prompts",
  record: "/speaking/record",
  home: "/speaking",
  history: "/speaking/history",
  guide: "/speaking/guide",
} as const;

export const listeningRoutes = {
  home: "/listening",
  prompts: "/listening/prompts",
  history: "/listening/history",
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
  /** Điểm từng tiêu chí của bài chấm gần nhất, dùng khi kỹ năng chưa có band tổng. */
  latestScores?: Record<string, number>;
  /** Số câu đúng của bài gần nhất, dùng khi chưa có band (bài nghe không làm đủ 40 câu). */
  latestResult?: string;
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

export function speakingSummary(attempts: SpeakingAttemptView[]): SkillSummary {
  const summary = empty("speaking");
  const graded = attempts
    .filter((attempt) => attempt.status === "succeeded")
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  summary.count = graded.length;
  summary.pending = attempts.filter((attempt) => attempt.status === "queued" || attempt.status === "running").length;
  summary.failed = attempts.filter((attempt) => attempt.status === "failed").length;
  // Dịch vụ Speaking chưa trả band tổng; chỉ vẽ biểu đồ cho bài nào có, không tự tính từ ba tiêu chí.
  summary.series = graded.flatMap((attempt) => (attempt.overallBand === null ? [] : [{ at: attempt.createdAt, band: attempt.overallBand }]));
  const latest = graded.at(-1);
  if (latest) {
    summary.latestBand = latest.overallBand;
    summary.latestScores = speakingScores(latest.result);
    summary.weakestCriterion = weakest(summary.latestScores, skills.speaking.criteria);
  }
  summary.lastAt = attempts.reduce<string | null>((last, attempt) => !last || attempt.createdAt > last ? attempt.createdAt : last, null);
  return summary;
}

/** Bài nghe chấm ngay theo đáp án. Band chỉ có ở Full Test 40 câu; "tiêu chí" là từng Part. */
export function listeningSummary(attempts: ListeningFullTestAttempt[]): SkillSummary {
  const summary = empty("listening");
  const sorted = [...attempts].sort((a, b) => a.completedAt.localeCompare(b.completedAt));
  const banded = sorted.filter((attempt) => attempt.isFullTest !== false && attempt.totalQuestions === 40 && attempt.estimatedBand > 0);
  summary.count = sorted.length;
  summary.series = banded.map((attempt) => ({ at: attempt.completedAt, band: attempt.estimatedBand }));
  summary.latestBand = banded.at(-1)?.estimatedBand ?? null;
  const latest = sorted.at(-1);
  if (latest) {
    summary.latestResult = `${latest.totalCorrect}/${latest.totalQuestions}`;
    // Part đúng hết thì không gọi là yếu.
    summary.weakestCriterion = weakest(
      Object.fromEntries(latest.partScores.filter((part) => part.accuracyPct < 100).map((part) => [`P${part.part}`, part.accuracyPct])),
      skills.listening.criteria,
    );
    summary.lastAt = latest.completedAt;
  }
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
  P1: ["Hội thoại đời thường", "Everyday conversation"],
  P2: ["Độc thoại đời thường", "Everyday monologue"],
  P3: ["Thảo luận học thuật", "Academic discussion"],
  P4: ["Bài giảng", "Academic lecture"],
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

export interface ActivityItem { skill: SkillId; at: string; title: string; href: string; band: number | null; status: "queued" | "running" | "succeeded" | "failed"; score?: string }

/** Hoạt động gần đây của mọi kỹ năng, mới nhất trước. */
export function recentActivity(
  records: SubmissionRecord[],
  attempts: SpeakingAttemptView[],
  titles: { writing: (code: string) => string; speaking: (code: string) => string; listening?: (testId: string) => string },
  limit = 6,
  listening: ListeningFullTestAttempt[] = [],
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
    ...listening.map((attempt): ActivityItem => ({
      skill: "listening", at: attempt.completedAt, title: titles.listening?.(attempt.testId) ?? attempt.testId, href: listeningRoutes.history,
      band: attempt.isFullTest !== false && attempt.totalQuestions === 40 && attempt.estimatedBand > 0 ? attempt.estimatedBand : null,
      status: "succeeded", score: `${attempt.totalCorrect}/${attempt.totalQuestions}`,
    })),
  ];
  return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}
