import { z } from "zod";

export const listeningParts = [1, 2, 3, 4] as const;
export type ListeningPart = (typeof listeningParts)[number];

export const listeningDifficulties = [1, 2, 3] as const;
export type ListeningDifficulty = (typeof listeningDifficulties)[number];

export const listeningModes = ["practice", "exam"] as const;
export type ListeningMode = (typeof listeningModes)[number];

export const transcriptSegmentSchema = z.object({
  id: z.string().min(1),
  speaker: z.string().min(1),
  voiceHint: z.enum(["female", "male", "narrator"]).optional(),
  text: z.string().min(1),
  /** Giây bắt đầu/kết thúc khi dùng tệp audio thật (tùy chọn). */
  startTime: z.number().nonnegative().optional(),
  endTime: z.number().nonnegative().optional(),
});
export type TranscriptSegment = z.infer<typeof transcriptSegmentSchema>;

/** Dẫn chứng & giải thích đáp án (tùy chọn: nếu thiếu sẽ tự dò cho dạng điền từ hoặc chỉ hiện đáp án). */
export const listeningEvidenceSchema = z.object({
  segmentId: z.string().min(1).optional(),
  evidenceQuote: z.string().min(1).optional(),
  explanationVi: z.string().min(1).optional(),
  explanationEn: z.string().min(1).optional(),
  distractorNoteVi: z.string().min(1).optional(),
  distractorNoteEn: z.string().min(1).optional(),
});
export type ListeningEvidence = z.infer<typeof listeningEvidenceSchema>;

const optionSchema = z.object({
  key: z.string().min(1),
  text: z.string().min(1),
});

export const mcqQuestionSchema = z.object({
  id: z.string().min(1),
  number: z.number().int().positive(),
  kind: z.literal("mcq"),
  prompt: z.string().min(1),
  options: z.array(optionSchema).min(2),
  answer: z.string().min(1),
  evidence: listeningEvidenceSchema.optional(),
});

export const gapFillQuestionSchema = z.object({
  id: z.string().min(1),
  number: z.number().int().positive(),
  kind: z.literal("gap_fill"),
  promptBefore: z.string(),
  promptAfter: z.string(),
  wordLimit: z.number().int().min(1).max(5),
  allowNumbers: z.boolean().optional(),
  acceptedAnswers: z.array(z.string().min(1)).min(1),
  evidence: listeningEvidenceSchema.optional(),
});

export const matchingQuestionSchema = z.object({
  id: z.string().min(1),
  number: z.number().int().positive(),
  kind: z.literal("matching"),
  prompt: z.string().min(1),
  options: z.array(optionSchema).min(2),
  answer: z.string().min(1),
  evidence: listeningEvidenceSchema.optional(),
});

export const listeningQuestionSchema = z.discriminatedUnion("kind", [
  mcqQuestionSchema,
  gapFillQuestionSchema,
  matchingQuestionSchema,
]);
export type ListeningQuestion = z.infer<typeof listeningQuestionSchema>;

export const listeningExerciseSchema = z.object({
  id: z.string().min(1),
  part: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  title: z.string().min(1),
  titleEn: z.string().min(1),
  topic: z.string().min(1),
  difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  minutes: z.number().int().positive(),
  contextVi: z.string().min(1),
  contextEn: z.string().min(1),
  instructionsVi: z.string().min(1),
  instructionsEn: z.string().min(1),
  /** Đường dẫn tệp audio MP3/WAV nếu có; bỏ trống sẽ dùng Web Speech API của trình duyệt. */
  audioUrl: z.string().min(1).optional(),
  transcript: z.array(transcriptSegmentSchema).min(1),
  questions: z.array(listeningQuestionSchema).min(1),
  source: z.string().min(1),
});
export type ListeningExercise = z.infer<typeof listeningExerciseSchema>;

export const listeningAttemptSchema = z.object({
  id: z.string().min(1),
  exerciseId: z.string().min(1),
  mode: z.enum(listeningModes),
  answers: z.record(z.string(), z.string()),
  correctCount: z.number().int().nonnegative(),
  totalCount: z.number().int().positive(),
  accuracyPct: z.number().int().min(0).max(100),
  indicativeBand: z.number().min(0).max(9),
  completedAt: z.string().min(1),
});
export type ListeningAttempt = z.infer<typeof listeningAttemptSchema>;

export const listeningDraftSchema = z.object({
  answers: z.record(z.string(), z.string()),
  mode: z.enum(listeningModes),
  updatedAt: z.string().min(1),
});
export type ListeningDraft = z.infer<typeof listeningDraftSchema>;

export const listeningPartMeta: Record<
  ListeningPart,
  { labelVi: string; labelEn: string; shortVi: string; shortEn: string }
> = {
  1: {
    labelVi: "Part 1 · Hội thoại đời sống",
    labelEn: "Part 1 · Everyday dialogue",
    shortVi: "Part 1",
    shortEn: "Part 1",
  },
  2: {
    labelVi: "Part 2 · Độc thoại đời sống",
    labelEn: "Part 2 · Everyday monologue",
    shortVi: "Part 2",
    shortEn: "Part 2",
  },
  3: {
    labelVi: "Part 3 · Thảo luận học thuật",
    labelEn: "Part 3 · Academic discussion",
    shortVi: "Part 3",
    shortEn: "Part 3",
  },
  4: {
    labelVi: "Part 4 · Bài giảng học thuật",
    labelEn: "Part 4 · Academic lecture",
    shortVi: "Part 4",
    shortEn: "Part 4",
  },
};

const spellingEquivalents: Record<string, string> = {
  center: "centre",
  centers: "centres",
  color: "colour",
  colors: "colours",
  program: "programme",
  programs: "programmes",
  organization: "organisation",
  organizations: "organisations",
  organize: "organise",
  organized: "organised",
  neighbor: "neighbour",
  neighbors: "neighbours",
  neighborhood: "neighbourhood",
  traveling: "travelling",
  canceled: "cancelled",
  meter: "metre",
  meters: "metres",
  kilometer: "kilometre",
  kilometers: "kilometres",
  liter: "litre",
  liters: "litres",
  favor: "favour",
  favorite: "favourite",
  behavior: "behaviour",
  defense: "defence",
  license: "licence",
  practice: "practise",
};

const numberWords: Record<string, string> = {
  zero: "0",
  one: "1",
  two: "2",
  three: "3",
  four: "4",
  five: "5",
  six: "6",
  seven: "7",
  eight: "8",
  nine: "9",
  ten: "10",
  eleven: "11",
  twelve: "12",
  thirteen: "13",
  fourteen: "14",
  fifteen: "15",
  sixteen: "16",
  seventeen: "17",
  eighteen: "18",
  nineteen: "19",
  twenty: "20",
  thirty: "30",
  forty: "40",
  fifty: "50",
  sixty: "60",
  seventy: "70",
  eighty: "80",
  ninety: "90",
  hundred: "100",
};

/** Đếm số từ theo quy ước IELTS (từ có gạch nối như "check-in" tính 1 từ). */
export function countAnswerWords(raw: string): number {
  const cleaned = raw.trim().replace(/^[\s.,!?;:'"()]+|[\s.,!?;:'"()]+$/g, "");
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

/** Chuẩn hóa câu trả lời điền từ: bỏ dấu câu thừa, gộp khoảng trắng, quy đổi chính tả Anh-Mỹ và chữ số cơ bản. */
export function normalizeListeningAnswer(raw: string): string {
  const stripped = raw
    .trim()
    .toLowerCase()
    .replace(/[£$€]/g, "")
    .replace(/^[\s.,!?;:'"()]+|[\s.,!?;:'"()]+$/g, "")
    .replace(/\s+/g, " ");
  if (!stripped) return "";
  return stripped
    .split(" ")
    .map((token) => {
      const clean = token.replace(/^['"]+|['".,!?;:]+$/g, "");
      if (Object.hasOwn(numberWords, clean)) return numberWords[clean];
      if (Object.hasOwn(spellingEquivalents, clean)) return spellingEquivalents[clean];
      return clean;
    })
    .filter(Boolean)
    .join(" ");
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  const curr = new Array<number>(b.length + 1);
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

export type AnswerDiagnostic = "word_limit_exceeded" | "close_spelling";

export interface QuestionCheckResult {
  questionId: string;
  isCorrect: boolean;
  status: "correct" | "incorrect" | "unanswered";
  userAnswer: string;
  displayAnswers: string[];
  diagnostic?: AnswerDiagnostic;
}

/** Chấm một câu hỏi nghe, kèm chẩn đoán vượt số từ hoặc lỗi chính tả nhỏ cho câu điền từ. */
export function checkListeningAnswer(
  question: ListeningQuestion,
  rawAnswer: string | undefined,
): QuestionCheckResult {
  const trimmed = (rawAnswer ?? "").trim();

  if (question.kind === "mcq" || question.kind === "matching") {
    const expected = question.answer.trim().toUpperCase();
    const matchedOption = question.options.find((opt) => opt.key.toUpperCase() === expected);
    const displayAnswers = [matchedOption ? `${expected}. ${matchedOption.text}` : expected];
    if (!trimmed) {
      return {
        questionId: question.id,
        isCorrect: false,
        status: "unanswered",
        userAnswer: "",
        displayAnswers,
      };
    }
    const isCorrect = trimmed.toUpperCase() === expected;
    return {
      questionId: question.id,
      isCorrect,
      status: isCorrect ? "correct" : "incorrect",
      userAnswer: trimmed.toUpperCase(),
      displayAnswers,
    };
  }

  // Dạng gap_fill
  const displayAnswers = question.acceptedAnswers;
  if (!trimmed) {
    return {
      questionId: question.id,
      isCorrect: false,
      status: "unanswered",
      userAnswer: "",
      displayAnswers,
    };
  }

  const wordCount = countAnswerWords(trimmed);
  const normalizedUser = normalizeListeningAnswer(trimmed);
  const normalizedAccepted = question.acceptedAnswers.map(normalizeListeningAnswer);

  // Kiểm tra giới hạn số từ theo chuẩn IELTS trước.
  if (wordCount > question.wordLimit) {
    return {
      questionId: question.id,
      isCorrect: false,
      status: "incorrect",
      userAnswer: trimmed,
      displayAnswers,
      diagnostic: "word_limit_exceeded",
    };
  }

  if (normalizedAccepted.includes(normalizedUser)) {
    return {
      questionId: question.id,
      isCorrect: true,
      status: "correct",
      userAnswer: trimmed,
      displayAnswers,
    };
  }

  // Kiểm tra lỗi chính tả gần đúng (sai tối đa 1 ký tự với từ >= 4 ký tự).
  const close = normalizedAccepted.some(
    (target) =>
      target.length >= 4 &&
      normalizedUser.length >= 4 &&
      levenshtein(normalizedUser, target) <= 1,
  );

  return {
    questionId: question.id,
    isCorrect: false,
    status: "incorrect",
    userAnswer: trimmed,
    displayAnswers,
    diagnostic: close ? "close_spelling" : undefined,
  };
}

export interface ResolvedEvidence {
  source: "authored" | "auto-matched" | "none";
  segmentId?: string;
  evidenceQuote?: string;
  explanationVi?: string;
  explanationEn?: string;
  distractorNoteVi?: string;
  distractorNoteEn?: string;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Tìm dẫn chứng 3 tầng:
 * 1. Authored: dùng segmentId, evidenceQuote và giải thích đã biên soạn.
 * 2. Auto-matched: với câu gap_fill không có evidence, tự tìm từ đáp án xuất hiện trong transcript.
 * 3. None: không bịa giải thích, chỉ hiện đáp án và transcript để học viên tự nghe lại.
 */
export function resolveQuestionEvidence(
  question: ListeningQuestion,
  transcript: TranscriptSegment[],
): ResolvedEvidence {
  const authored = question.evidence;
  const hasAuthored = Boolean(
    authored &&
      (authored.segmentId ||
        authored.evidenceQuote ||
        authored.explanationVi ||
        authored.explanationEn),
  );

  if (hasAuthored && authored) {
    const validSegment = authored.segmentId
      ? transcript.find((seg) => seg.id === authored.segmentId)
      : undefined;
    return {
      source: "authored",
      segmentId: validSegment?.id,
      evidenceQuote: authored.evidenceQuote,
      explanationVi: authored.explanationVi,
      explanationEn: authored.explanationEn,
      distractorNoteVi: authored.distractorNoteVi,
      distractorNoteEn: authored.distractorNoteEn,
    };
  }

  if (question.kind === "gap_fill") {
    const candidates = [...question.acceptedAnswers].sort((a, b) => b.length - a.length);
    for (const seg of transcript) {
      for (const candidate of candidates) {
        const pattern = new RegExp(`\\b${escapeRegExp(candidate.trim())}\\b`, "i");
        const match = seg.text.match(pattern);
        if (match) {
          return {
            source: "auto-matched",
            segmentId: seg.id,
            evidenceQuote: match[0],
          };
        }
      }
    }
  }

  return { source: "none" };
}

/**
 * Ước lượng band tham khảo theo tỷ lệ câu đúng quy đổi sang thang 40 câu IELTS Listening.
 * Đây chỉ là chỉ số luyện tập trong POC, không phải điểm thi chính thức.
 */
export function estimateListeningBand(correctCount: number, totalCount: number): number {
  if (totalCount <= 0 || correctCount <= 0) return 0;
  const scaled = Math.round((correctCount / totalCount) * 40);
  if (scaled >= 39) return 9.0;
  if (scaled >= 37) return 8.5;
  if (scaled >= 35) return 8.0;
  if (scaled >= 32) return 7.5;
  if (scaled >= 30) return 7.0;
  if (scaled >= 26) return 6.5;
  if (scaled >= 23) return 6.0;
  if (scaled >= 18) return 5.5;
  if (scaled >= 16) return 5.0;
  if (scaled >= 13) return 4.5;
  if (scaled >= 10) return 4.0;
  if (scaled >= 6) return 3.5;
  if (scaled >= 4) return 3.0;
  return 2.5;
}

export interface EvaluatedListeningQuestion {
  question: ListeningQuestion;
  check: QuestionCheckResult;
  evidence: ResolvedEvidence;
}

export interface ListeningEvaluation {
  exerciseId: string;
  correctCount: number;
  totalCount: number;
  accuracyPct: number;
  indicativeBand: number;
  items: EvaluatedListeningQuestion[];
}

export function evaluateListeningExercise(
  exercise: ListeningExercise,
  answers: Record<string, string>,
): ListeningEvaluation {
  const items: EvaluatedListeningQuestion[] = exercise.questions.map((question) => ({
    question,
    check: checkListeningAnswer(question, answers[question.id]),
    evidence: resolveQuestionEvidence(question, exercise.transcript),
  }));
  const correctCount = items.filter((item) => item.check.isCorrect).length;
  const totalCount = items.length;
  const accuracyPct = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const indicativeBand = estimateListeningBand(correctCount, totalCount);
  return {
    exerciseId: exercise.id,
    correctCount,
    totalCount,
    accuracyPct,
    indicativeBand,
    items,
  };
}
