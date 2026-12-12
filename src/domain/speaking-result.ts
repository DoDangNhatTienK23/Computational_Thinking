/**
 * Kết quả do dịch vụ Speaking của team AI trả về (scripts/speaking_ai.py), lưu nguyên vào result_json.
 * Giao diện chỉ dùng những trường đọc được hợp lệ.
 */

export const speakingCriterionKeys = {
  FC: "fluencyCoherence",
  LR: "lexicalResource",
  GRA: "grammaticalRangeAccuracy",
  PR: "pronunciation",
} as const;
export type SpeakingCriterionId = keyof typeof speakingCriterionKeys;

export interface SpeakingSegment { id: number; startSeconds: number; endSeconds: number; text: string }

export interface SpeakingCriterion {
  id: SpeakingCriterionId;
  /** null khi dịch vụ không chấm tiêu chí này (hiện là phát âm). */
  band: number | null;
  feedback: string | null;
  nextStep: string | null;
  evidence: SpeakingSegment[];
}

export interface SpeakingMetrics { wordCount: number; wordsPerMinute: number; longPauses: number; speechSeconds: number }

export interface SpeakingReport { criteria: SpeakingCriterion[]; metrics: SpeakingMetrics | null }

const record = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
const number = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null);
const text = (value: unknown) => (typeof value === "string" && value.trim() ? value : null);

function segment(value: unknown): SpeakingSegment | null {
  const item = record(value);
  const id = number(item?.id), start = number(item?.startSeconds), end = number(item?.endSeconds), words = text(item?.text);
  return id === null || start === null || end === null || words === null ? null : { id, startSeconds: start, endSeconds: end, text: words };
}

export function speakingReport(result: unknown): SpeakingReport {
  const root = record(result);
  const source = record(root?.criteria);
  const criteria: SpeakingCriterion[] = [];
  for (const [id, key] of Object.entries(speakingCriterionKeys) as [SpeakingCriterionId, string][]) {
    const item = record(source?.[key]);
    if (!item) continue;
    const band = number(item.band);
    criteria.push({
      id,
      band: band !== null && band >= 0 && band <= 9 ? band : null,
      feedback: text(item.feedback),
      nextStep: text(item.nextStep),
      evidence: (Array.isArray(item.evidence) ? item.evidence : []).map(segment).filter((part) => part !== null),
    });
  }
  const measured = record(root?.metrics);
  const wordCount = number(measured?.wordCount), wordsPerMinute = number(measured?.wordsPerMinute), speechSeconds = number(measured?.detectedSpeechSeconds);
  const metrics = wordCount === null || wordsPerMinute === null || speechSeconds === null ? null : {
    wordCount, wordsPerMinute, speechSeconds,
    longPauses: Array.isArray(measured?.longPauses) ? measured.longPauses.length : 0,
  };
  return { criteria, metrics };
}

/** Điểm các tiêu chí đã chấm, ví dụ { FC: 6, LR: 5, GRA: 6 }. */
export function speakingScores(result: unknown): Record<string, number> {
  return Object.fromEntries(speakingReport(result).criteria.flatMap((item) => (item.band === null ? [] : [[item.id, item.band]])));
}

/** Câu giải thích cho mã lỗi của lượt chấm. */
export function speakingErrorText(code: string | null): [vi: string, en: string] {
  switch (code) {
    case "insufficient_speech":
    case "unclear_transcript":
    case "empty_audio":
      return ["Bản ghi chưa đủ lời nói rõ để chấm. Hãy ghi lại ở nơi yên tĩnh và nói rõ hơn.", "There was not enough clear speech to grade. Record again somewhere quiet and speak more clearly."];
    case "audio_too_long":
      return ["Bản ghi dài quá 2 phút nên chưa chấm được. Hãy ghi lại ngắn hơn.", "The recording is longer than 2 minutes. Please record a shorter one."];
    case "invalid_audio":
    case "unsupported_audio":
    case "audio_too_large":
      return ["Không đọc được file âm thanh này. Hãy ghi lại bằng Chrome, Edge hoặc Safari.", "This audio file could not be read. Record again using Chrome, Edge or Safari."];
    case "unknown_prompt":
      return ["Đề này không còn được hỗ trợ chấm.", "This topic is no longer supported for grading."];
    default:
      return ["Chưa chấm được bản ghi này do lỗi dịch vụ chấm. Hãy thử nộp lại sau.", "This recording could not be graded because of a service error. Please try submitting again later."];
  }
}
