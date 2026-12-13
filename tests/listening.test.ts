import assert from "node:assert/strict";
import test from "node:test";
import { listeningExercises } from "../src/data/listening";
import {
  checkListeningAnswer,
  countAnswerWords,
  estimateListeningBand,
  evaluateListeningExercise,
  listeningExerciseSchema,
  normalizeListeningAnswer,
  resolveQuestionEvidence,
  type ListeningQuestion,
  type TranscriptSegment,
} from "../src/domain/listening";

test("answer normalization handles case, punctuation, UK/US spellings and number words", () => {
  assert.equal(normalizeListeningAnswer("  Henderson. "), "henderson");
  assert.equal(normalizeListeningAnswer("twelve"), normalizeListeningAnswer("12"));
  assert.equal(normalizeListeningAnswer("city center"), normalizeListeningAnswer("city centre"));
  assert.equal(normalizeListeningAnswer("£12"), "12");
  assert.equal(countAnswerWords("check-in desk"), 2);
  assert.equal(countAnswerWords("  "), 0);
});

test("gap-fill checking detects correct answers, word-limit violations and close spelling typos", () => {
  const gap: ListeningQuestion = {
    id: "q1",
    number: 1,
    kind: "gap_fill",
    promptBefore: "Process:",
    promptAfter: "",
    wordLimit: 1,
    acceptedAnswers: ["transpiration"],
  };

  assert.equal(checkListeningAnswer(gap, "Transpiration.").isCorrect, true);
  assert.equal(checkListeningAnswer(gap, "").status, "unanswered");

  const over = checkListeningAnswer(gap, "the transpiration");
  assert.equal(over.isCorrect, false);
  assert.equal(over.diagnostic, "word_limit_exceeded");

  const typo = checkListeningAnswer(gap, "transpiraton");
  assert.equal(typo.isCorrect, false);
  assert.equal(typo.diagnostic, "close_spelling");

  const wrong = checkListeningAnswer(gap, "evaporation");
  assert.equal(wrong.isCorrect, false);
  assert.equal(wrong.diagnostic, undefined);
});

test("MCQ and matching checking compare option keys case-insensitively", () => {
  const mcq: ListeningQuestion = {
    id: "q2",
    number: 2,
    kind: "mcq",
    prompt: "Main purpose?",
    options: [
      { key: "A", text: "Sell bikes" },
      { key: "B", text: "Connect cycling and trains" },
    ],
    answer: "B",
  };
  assert.equal(checkListeningAnswer(mcq, "b").isCorrect, true);
  assert.equal(checkListeningAnswer(mcq, "A").isCorrect, false);
  assert.equal(checkListeningAnswer(mcq, "").status, "unanswered");
});

test("three-tier evidence resolution supports authored, auto-matched gap-fill and fallback", () => {
  const transcript: TranscriptSegment[] = [
    { id: "s1", speaker: "Host", text: "Tickets cost fifteen pounds on weekdays." },
    { id: "s2", speaker: "Host", text: "The botanical garden opens at nine." },
  ];

  // Tier 1: authored evidence
  const authoredQ: ListeningQuestion = {
    id: "a",
    number: 1,
    kind: "mcq",
    prompt: "Opening time?",
    options: [
      { key: "A", text: "9:00" },
      { key: "B", text: "10:00" },
    ],
    answer: "A",
    evidence: {
      segmentId: "s2",
      evidenceQuote: "opens at nine",
      explanationVi: "Vườn mở cửa lúc 9 giờ.",
      explanationEn: "The garden opens at nine.",
    },
  };
  const tier1 = resolveQuestionEvidence(authoredQ, transcript);
  assert.equal(tier1.source, "authored");
  assert.equal(tier1.segmentId, "s2");
  assert.equal(tier1.evidenceQuote, "opens at nine");

  // Tier 2: auto-matched gap-fill when authored evidence is omitted
  const autoQ: ListeningQuestion = {
    id: "b",
    number: 2,
    kind: "gap_fill",
    promptBefore: "The",
    promptAfter: "opens at nine.",
    wordLimit: 2,
    acceptedAnswers: ["botanical garden"],
  };
  const tier2 = resolveQuestionEvidence(autoQ, transcript);
  assert.equal(tier2.source, "auto-matched");
  assert.equal(tier2.segmentId, "s2");
  assert.equal(tier2.evidenceQuote, "botanical garden");

  // Tier 3: no authored evidence on MCQ -> graceful fallback without inventing explanations
  const noneQ: ListeningQuestion = {
    id: "c",
    number: 3,
    kind: "mcq",
    prompt: "Day?",
    options: [
      { key: "A", text: "Weekdays" },
      { key: "B", text: "Weekends" },
    ],
    answer: "A",
  };
  const tier3 = resolveQuestionEvidence(noneQ, transcript);
  assert.equal(tier3.source, "none");
  assert.equal(tier3.segmentId, undefined);
});

test("curated listening dataset is valid and every authored evidence quote matches its transcript turn", () => {
  assert.equal(listeningExercises.length, 4);
  const parts = new Set(listeningExercises.map((ex) => ex.part));
  assert.deepEqual([...parts].sort(), [1, 2, 3, 4]);

  const seenExerciseIds = new Set<string>();
  for (const exercise of listeningExercises) {
    listeningExerciseSchema.parse(exercise);
    assert(!seenExerciseIds.has(exercise.id), `duplicate exercise id: ${exercise.id}`);
    seenExerciseIds.add(exercise.id);

    const segments = new Map(exercise.transcript.map((seg) => [seg.id, seg]));
    assert.equal(segments.size, exercise.transcript.length, `duplicate segment id in ${exercise.id}`);

    exercise.questions.forEach((q, idx) => {
      assert.equal(q.number, idx + 1, `non-sequential question number in ${exercise.id}`);
      if (q.kind === "mcq" || q.kind === "matching") {
        assert(
          q.options.some((opt) => opt.key.toUpperCase() === q.answer.toUpperCase()),
          `${exercise.id}/${q.id}: answer ${q.answer} missing from options`,
        );
      }
      if (q.evidence?.segmentId) {
        const seg = segments.get(q.evidence.segmentId);
        assert(seg, `${exercise.id}/${q.id}: missing segment ${q.evidence.segmentId}`);
        if (q.evidence.evidenceQuote) {
          assert(
            seg.text.toLowerCase().includes(q.evidence.evidenceQuote.toLowerCase()),
            `${exercise.id}/${q.id}: quote "${q.evidence.evidenceQuote}" not found in segment ${seg.id}`,
          );
        }
      }
    });
  }
});

test("indicative band estimator and full evaluation compute expected scores", () => {
  assert.equal(estimateListeningBand(0, 6), 0);
  assert.equal(estimateListeningBand(6, 6), 9.0);
  assert.equal(estimateListeningBand(3, 6), 5.5);
  assert.equal(estimateListeningBand(5, 6), 7.5);

  const first = listeningExercises[0];
  const allCorrect: Record<string, string> = {};
  for (const q of first.questions) {
    allCorrect[q.id] = q.kind === "gap_fill" ? q.acceptedAnswers[0] : q.answer;
  }
  const evaluated = evaluateListeningExercise(first, allCorrect);
  assert.equal(evaluated.correctCount, first.questions.length);
  assert.equal(evaluated.accuracyPct, 100);
  assert.equal(evaluated.indicativeBand, 9.0);
});
