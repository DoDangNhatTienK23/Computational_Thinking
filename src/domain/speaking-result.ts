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
export type SpeakingPronunciationSegment = SpeakingSegment & { words: PronunciationWord[] };
export type PronunciationStatus = "clear" | "review" | "focus" | "unscored";
export interface PronunciationSyllable {
  ipa: string;
  stress: number | null;
  status: PronunciationStatus;
  weakStress: boolean;
  startSeconds: number | null;
  endSeconds: number | null;
  phones: { ipa: string; status: PronunciationStatus }[];
}
export interface PronunciationWord {
  id: string;
  segmentId: number;
  text: string;
  startChar: number;
  endChar: number;
  startSeconds: number | null;
  endSeconds: number | null;
  status: PronunciationStatus;
  reason: string | null;
  targetPhone: string | null;
  syllables: PronunciationSyllable[];
}

export interface SpeakingCriterion {
  id: SpeakingCriterionId;
  /** null khi chưa đủ điều kiện chấm tiêu chí này. */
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

function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function pronunciationStatus(value: unknown): PronunciationStatus | null {
  return value === "clear" || value === "review" || value === "focus" || value === "unscored" ? value : null;
}

function syllableDetail(value: unknown): PronunciationSyllable[] {
  return list(value).flatMap((entry) => {
    const part = record(entry);
    const ipa = text(part?.ipa), status = pronunciationStatus(part?.status);
    const start = number(part?.startSeconds), end = number(part?.endSeconds);
    const playable = start !== null && end !== null && start >= 0 && end > start;
    if (!ipa || !status) return [];
    const phones = list(part?.phones).flatMap((entry) => {
      const phone = record(entry);
      const ipa = text(phone?.ipa), status = pronunciationStatus(phone?.status);
      return ipa && status ? [{ ipa, status }] : [];
    });
    return [{
      ipa, status, phones, stress: number(part?.stress), weakStress: part?.weakStress === true,
      startSeconds: playable ? start : null, endSeconds: playable ? end : null,
    }];
  });
}

export function pronunciationWords(value: unknown): PronunciationWord[] {
  return list(value).flatMap((entry) => {
    const item = record(entry);
    const id = text(item?.id), segmentId = number(item?.segmentId), word = text(item?.text);
    const startChar = number(item?.startChar), endChar = number(item?.endChar);
    const startSeconds = number(item?.startSeconds), endSeconds = number(item?.endSeconds);
    const status = pronunciationStatus(item?.status);
    if (!id || segmentId === null || !word || startChar === null || endChar === null ||
        !Number.isInteger(startChar) || !Number.isInteger(endChar) || startChar < 0 || endChar <= startChar ||
        !status) return [];
    if (status !== "unscored" && (startSeconds === null || endSeconds === null || startSeconds < 0 || endSeconds <= startSeconds)) return [];
    return [{ id, segmentId, text: word, startChar, endChar, startSeconds, endSeconds, status,
      reason: text(item?.reason), targetPhone: text(item?.targetPhone), syllables: syllableDetail(item?.syllables) }];
  });
}

export function speakingPronunciation(result: unknown): SpeakingPronunciationSegment[] {
  const root = record(result);
  const detail = record(root?.pronunciationDetail);
  const words = pronunciationWords(detail?.words);
  const segments = list(root?.segments).map(segment).filter((part) => part !== null);
  return segments.map((part) => ({
    ...part, words: words.filter((word) => word.segmentId === part.id && part.text.slice(word.startChar, word.endChar) === word.text)
      .sort((a, b) => a.startChar - b.startChar),
  }));
}

export function speakingSentenceRanges(text: string) {
  const line = text.replace(/[\r\n]/g, " ");
  if (typeof Intl.Segmenter !== "function") return [{ text: line, start: 0 }];
  const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });
  const sentences: { text: string; start: number }[] = [];
  for (const { segment, index } of segmenter.segment(line)) {
    const previous = sentences.at(-1);
    if (previous && /\b(?:Mr|Mrs|Ms|Dr|Prof|e\.g|i\.e)\.\s+$/i.test(previous.text)) {
      previous.text += segment;
    } else {
      sentences.push({ text: segment, start: index });
    }
  }
  return sentences;
}

/** Paragraph boundaries are for display. Word IDs and segment IDs still point to the recording. */
export function speakingPronunciationSentences(segments: SpeakingPronunciationSegment[]) {
  let transcript = "";
  const words: PronunciationWord[] = [];
  for (const segment of segments) {
    if (transcript) transcript += " ";
    const offset = transcript.length;
    transcript += segment.text;
    for (const word of segment.words) {
      words.push({ ...word, startChar: offset + word.startChar, endChar: offset + word.endChar });
    }
  }

  return speakingSentenceRanges(transcript).map(({ text, start }) => ({
    text,
    words: words.filter((word) => word.startChar >= start && word.endChar <= start + text.length)
      .map((word) => ({ ...word, startChar: word.startChar - start, endChar: word.endChar - start })),
  }));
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
