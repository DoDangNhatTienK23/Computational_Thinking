// Chuyển kết quả chấm thành các dòng trong database và ngược lại.
import { countWords, criterionIds, paragraphs, type Evaluation, type Finding } from "../../domain/models";
import type { LimitationId } from "../../domain/submissions";

export interface FeedbackRecord {
  source: "ai" | "proofread" | "basic-checks";
  finding: Finding;
  rank: number;
  /** Vị trí đoạn trích tính theo ký tự trong toàn bài. */
  start: number;
  end: number;
  paragraph: number;
  offset: number;
}

/**
 * Tìm đoạn trích trong bài. Trả null nếu đoạn trích không nằm đúng chỗ đã nêu,
 * để nhận xét thiếu bằng chứng không bao giờ được lưu.
 */
export function locateEvidence(essay: string, finding: Finding) {
  if (!finding.evidence.trim()) return null;
  let cursor = 0;
  for (const [index, block] of paragraphs(essay).entries()) {
    const blockStart = essay.indexOf(block, cursor);
    cursor = blockStart + block.length;
    if (finding.paragraph && finding.paragraph !== index + 1) continue;
    const offset = finding.offset ?? block.indexOf(finding.evidence);
    if (offset < 0 || block.slice(offset, offset + finding.evidence.length) !== finding.evidence) continue;
    return { paragraph: index + 1, offset, start: blockStart + offset, end: blockStart + offset + finding.evidence.length };
  }
  return null;
}

export class NoEvidenceError extends Error {}

export function toRecords(essay: string, evaluation: Evaluation) {
  const source = evaluation.provider === "local-mistral" ? "ai" as const : "basic-checks" as const;
  const collect = (findings: Finding[], from: FeedbackRecord["source"]) => findings.flatMap((finding) => {
    const place = locateEvidence(essay, finding);
    return place ? [{ source: from, finding, ...place }] : [];
  });
  const graded = collect(evaluation.findings, source);
  // Có nhận xét nhưng không nhận xét nào khớp bài: coi như chấm thất bại.
  if (evaluation.findings.length > 0 && graded.length === 0) throw new NoEvidenceError("Không nhận xét nào có đoạn trích trong bài.");
  const feedback: FeedbackRecord[] = [...graded, ...collect(evaluation.proofreading ?? [], "proofread")]
    .map((item, index) => ({ ...item, rank: index + 1 }));

  const mistral = evaluation.mistralFeedback;
  const criteria = mistral ? criterionIds.map((criterion) => ({
    criterion,
    band: evaluation.scores[criterion],
    explanation: mistral.feedback[criterion],
    explanationVi: mistral.translations[criterion] ?? null,
  })) : [];

  const short = countWords(essay) < 250;
  const offTopic = evaluation.topicCheck === "OFF_TOPIC";
  const topic: LimitationId = offTopic ? "off_topic_suspected" : evaluation.topicCheck ? "offtopic_ai_check" : "no_offtopic_check";
  const limitations: LimitationId[] = evaluation.provider === "basic-checks"
    ? ["basic_checks"]
    : ["uncalibrated", topic, ...(graded.length ? [] : ["no_quotes" as const])];
  if (short) limitations.push("short_essay");
  // Mô hình không tự báo độ tin cậy; chỉ hạ mức khi có lý do kiểm tra được.
  const confidence = evaluation.provider === "local-mistral" && (short || !graded.length || offTopic) ? "low" as const : null;

  return {
    overall: evaluation.overall,
    summary: evaluation.summary,
    overallOriginal: mistral?.feedback.overall ?? null,
    improvementOriginal: mistral?.feedback.improvement || null,
    improvementVi: mistral?.translations.improvement ?? null,
    confidence,
    limitations,
    raw: { rawFeedback: evaluation.rawFeedback ?? null, proofread: evaluation.proofreading !== undefined },
    criteria,
    feedback,
  };
}
export type RunRecords = ReturnType<typeof toRecords>;

export interface RunRow {
  provider: string;
  rubric: string;
  overall_band: string | number | null;
  summary: string | null;
  overall_feedback_original: string | null;
  improvement_original: string | null;
  improvement_vi: string | null;
  raw_result_json: { rawFeedback?: string | null; proofread?: boolean } | null;
}
export interface ScoreRow {
  criterion: (typeof criterionIds)[number];
  band: string | number | null;
  explanation: string | null;
  explanation_vi: string | null;
}
export interface FeedbackRow {
  id: string;
  criterion: (typeof criterionIds)[number];
  source: string;
  title: string;
  kind: Finding["kind"];
  level: Finding["level"] | null;
  comment: string;
  explanation_en: string | null;
  action: string | null;
  suggestion: string | null;
  evidence_text: string | null;
  paragraph_no: number | null;
  paragraph_offset: number | null;
  skill: string | null;
}

const skillByCriterion = { TR: "argument", CC: "cohesion", LR: "precision", GRA: "sentence" } as const;
const knownSkills: string[] = Object.values(skillByCriterion);
const band = (value: string | number | null | undefined) => value === null || value === undefined ? null : Number(value);

/** Dựng lại báo cáo từ các dòng đã lưu. Mã nhận xét là id trong bảng feedback_items. */
export function toEvaluation(run: RunRow, scores: ScoreRow[], feedback: FeedbackRow[]): Evaluation {
  const finding = (row: FeedbackRow): Finding => ({
    id: row.id,
    criterion: row.criterion,
    title: row.title,
    evidence: row.evidence_text ?? "",
    explanation: row.comment,
    explanationEn: row.explanation_en ?? undefined,
    action: row.action ?? "",
    suggestion: row.suggestion ?? undefined,
    paragraph: row.paragraph_no ?? undefined,
    offset: row.paragraph_offset ?? undefined,
    kind: row.kind,
    level: row.level ?? undefined,
    // Bài luyện mới có cho bốn kỹ năng này; mã khác trong database dùng kỹ năng của tiêu chí.
    skill: row.skill && knownSkills.includes(row.skill) ? row.skill as Finding["skill"] : skillByCriterion[row.criterion],
  });
  const score = new Map(scores.map((row) => [row.criterion, row]));
  const overall = run.overall_feedback_original;
  const translations: Record<string, string> = {};
  for (const criterion of criterionIds) {
    const text = score.get(criterion)?.explanation_vi;
    if (text) translations[criterion] = text;
  }
  if (overall !== null && run.summary && run.summary !== overall) translations.overall = run.summary;
  if (run.improvement_vi) translations.improvement = run.improvement_vi;
  const explained = criterionIds.every((c) => score.get(c)?.explanation);
  const complete = overall !== null && explained;
  return {
    provider: run.provider as Evaluation["provider"],
    rubricVersion: run.rubric,
    overall: band(run.overall_band),
    scores: {
      TR: band(score.get("TR")?.band), CC: band(score.get("CC")?.band),
      LR: band(score.get("LR")?.band), GRA: band(score.get("GRA")?.band),
    },
    summary: run.summary ?? "",
    findings: feedback.filter((row) => row.source === "ai" || row.source === "basic-checks").map(finding),
    proofreading: run.raw_result_json?.proofread ? feedback.filter((row) => row.source === "proofread").map(finding) : undefined,
    rawFeedback: run.raw_result_json?.rawFeedback ?? undefined,
    // Dữ liệu mẫu có giải thích từng tiêu chí nhưng không có nhận xét chung của mô hình.
    criterionFeedback: explained && !complete ? {
      TR: score.get("TR")!.explanation!, CC: score.get("CC")!.explanation!,
      LR: score.get("LR")!.explanation!, GRA: score.get("GRA")!.explanation!,
    } : undefined,
    mistralFeedback: complete ? {
      feedback: {
        TR: score.get("TR")!.explanation!, CC: score.get("CC")!.explanation!,
        LR: score.get("LR")!.explanation!, GRA: score.get("GRA")!.explanation!,
        overall, improvement: run.improvement_original ?? "",
      },
      translations,
    } : undefined,
  };
}
