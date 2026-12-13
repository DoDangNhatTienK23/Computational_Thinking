import assert from "node:assert/strict";
import test from "node:test";
import {
  listeningExercises,
  listeningFullTests,
  resolveFullTestParts,
} from "../src/data/listening";
import {
  latestListeningDraft,
  listeningResumeHref,
  buildFullTestQuestions,
  buildQuestionTypeDiagnostics,
  buildSelectedTestQuestions,
  checkListeningAnswer,
  countAnswerWords,
  estimateListeningBand,
  evaluateFullListeningTest,
  evaluateListeningExercise,
  evaluateListeningSession,
  listeningExerciseSchema,
  listeningFullTestSchema,
  normalizeListeningAnswer,
  partQuestionCategories,
  resolveQuestionEvidence,
  type ListeningQuestion,
  type TranscriptSegment,
} from "../src/domain/listening";
import {
  deleteListeningDraft,
  isMissingListeningTableError,
  loadListeningData,
  saveListeningDraft,
  submitListeningAttempt,
} from "../src/server/repositories/listening";
import type { PoolClient } from "pg";
import type { Connectable, Queryable } from "../src/server/repositories/queryable";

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

test("curated listening dataset has 10 questions per part and every authored evidence quote matches its transcript turn", () => {
  assert.equal(listeningExercises.length, 8);
  const parts = new Set(listeningExercises.map((ex) => ex.part));
  assert.deepEqual([...parts].sort(), [1, 2, 3, 4]);

  const seenExerciseIds = new Set<string>();
  const seenQuestionIds = new Set<string>();
  for (const exercise of listeningExercises) {
    listeningExerciseSchema.parse(exercise);
    assert.equal(exercise.questions.length, 10, `${exercise.id} should have 10 questions`);
    assert(!seenExerciseIds.has(exercise.id), `duplicate exercise id: ${exercise.id}`);
    seenExerciseIds.add(exercise.id);

    if (exercise.youtubeVideoId) {
      assert(
        exercise.audioStartTime !== undefined &&
          exercise.audioEndTime !== undefined &&
          exercise.audioStartTime < exercise.audioEndTime,
        `${exercise.id}: invalid YouTube start/end bounds`,
      );
    }

    const segments = new Map(exercise.transcript.map((seg) => [seg.id, seg]));
    assert.equal(segments.size, exercise.transcript.length, `duplicate segment id in ${exercise.id}`);

    for (const seg of exercise.transcript) {
      if (seg.startTime !== undefined && seg.endTime !== undefined) {
        assert(seg.startTime < seg.endTime, `${exercise.id}/${seg.id}: startTime must be < endTime`);
      }
    }

    exercise.questions.forEach((q, idx) => {
      assert(!seenQuestionIds.has(q.id), `duplicate global question id: ${q.id}`);
      seenQuestionIds.add(q.id);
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

test("indicative band estimator maps 40-question raw scores accurately", () => {
  assert.equal(estimateListeningBand(0, 40), 0);
  assert.equal(estimateListeningBand(40, 40), 9.0);
  assert.equal(estimateListeningBand(37, 40), 8.5);
  assert.equal(estimateListeningBand(35, 40), 8.0);
  assert.equal(estimateListeningBand(32, 40), 7.5);
  assert.equal(estimateListeningBand(30, 40), 7.0);
  assert.equal(estimateListeningBand(26, 40), 6.5);
  assert.equal(estimateListeningBand(23, 40), 6.0);
  assert.equal(estimateListeningBand(16, 40), 5.0);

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

test("complete 4-part IELTS Listening tests number questions 1–40 and grade total, per-part scores and band", () => {
  assert.equal(listeningFullTests.length, 2);

  for (const fullTest of listeningFullTests) {
    listeningFullTestSchema.parse(fullTest);
    const parts = resolveFullTestParts(fullTest);
    assert.equal(parts.length, 4);

    const descriptors = buildFullTestQuestions(parts);
    assert.equal(descriptors.length, 40);
    assert.deepEqual(
      descriptors.map((d) => d.globalNumber),
      Array.from({ length: 40 }, (_, i) => i + 1),
    );

    // Trả lời đúng 10/10 Part 1, 8/10 Part 2, 7/10 Part 3, 5/10 Part 4 => 30/40 (Band 7.0)
    const targetPerPart = [10, 8, 7, 5];
    const answers: Record<string, string> = {};
    parts.forEach((part, pIdx) => {
      part.questions.forEach((q, qIdx) => {
        if (qIdx < targetPerPart[pIdx]) {
          answers[q.id] = q.kind === "gap_fill" ? q.acceptedAnswers[0] : q.answer;
        } else {
          answers[q.id] = "WRONG";
        }
      });
    });

    const graded = evaluateFullListeningTest(fullTest, parts, answers);
    assert.equal(graded.totalQuestions, 40);
    assert.equal(graded.totalCorrect, 30);
    assert.equal(graded.accuracyPct, 75);
    assert.equal(graded.estimatedBand, 7.0);
    assert.deepEqual(
      graded.partScores.map((p) => [p.part, p.startNumber, p.endNumber, p.correctCount, p.totalCount]),
      [
        [1, 1, 10, 10, 10],
        [2, 11, 20, 8, 10],
        [3, 21, 30, 7, 10],
        [4, 31, 40, 5, 10],
      ],
    );
  }
});

test("YouTube 2026 test grades Q5–7 in any order without double-counting duplicates and accepts IELTS variants", () => {
  const ytTest = listeningFullTests.find((t) => t.id === "ielts-2026-12-12");
  assert(ytTest, "YouTube 2026 full test must exist");
  const [p1, , p3, p4] = resolveFullTestParts(ytTest);

  // Q5-7 in reversed order (A, E, C) => all 3 correct
  const reversed = evaluateListeningExercise(p1, {
    "yt26-q5": "A",
    "yt26-q6": "E",
    "yt26-q7": "C",
    "yt26-q8": "well paid",
    "yt26-q9": "celebrities",
    "yt26-q10": "a detective",
  });
  assert.equal(reversed.items.find((i) => i.question.id === "yt26-q5")?.check.isCorrect, true);
  assert.equal(reversed.items.find((i) => i.question.id === "yt26-q6")?.check.isCorrect, true);
  assert.equal(reversed.items.find((i) => i.question.id === "yt26-q7")?.check.isCorrect, true);
  assert.equal(reversed.items.find((i) => i.question.id === "yt26-q8")?.check.isCorrect, true);
  assert.equal(reversed.items.find((i) => i.question.id === "yt26-q9")?.check.isCorrect, true);
  assert.equal(reversed.items.find((i) => i.question.id === "yt26-q10")?.check.isCorrect, true);

  // Duplicate letter in Q5-7 (A, A, C) => second A rejected with duplicate_in_group
  const dup = evaluateListeningExercise(p1, {
    "yt26-q5": "A",
    "yt26-q6": "A",
    "yt26-q7": "C",
  });
  assert.equal(dup.items.find((i) => i.question.id === "yt26-q5")?.check.isCorrect, true);
  const q6Check = dup.items.find((i) => i.question.id === "yt26-q6")?.check;
  assert.equal(q6Check?.isCorrect, false);
  assert.equal(q6Check?.diagnostic, "duplicate_in_group");
  assert.equal(dup.items.find((i) => i.question.id === "yt26-q7")?.check.isCorrect, true);

  // Part 3 & 4 variant answers
  const p3Eval = evaluateListeningExercise(p3, { "yt26-q24": "two thirds" });
  assert.equal(p3Eval.items.find((i) => i.question.id === "yt26-q24")?.check.isCorrect, true);
  const p4Eval = evaluateListeningExercise(p4, { "yt26-q38": "4", "yt26-q39": "decision-making" });
  assert.equal(p4Eval.items.find((i) => i.question.id === "yt26-q38")?.check.isCorrect, true);
  assert.equal(p4Eval.items.find((i) => i.question.id === "yt26-q39")?.check.isCorrect, true);
});

test("Study4 practice subset preserves global question numbers (11–20, 31–40) and builds question-type diagnostics", () => {
  const ytTest = listeningFullTests.find((t) => t.id === "ielts-2026-12-12")!;
  const allParts = resolveFullTestParts(ytTest);

  // Part 1 should report gap_fill and multi_select tags
  assert.deepEqual(partQuestionCategories(allParts[0]), ["gap_fill", "multi_select"]);

  // Select Parts 2 & 4 only => questions numbered 11..20 and 31..40
  const subset = buildSelectedTestQuestions(allParts, [2, 4]);
  assert.equal(subset.parts.length, 2);
  assert.deepEqual(subset.offsets, [10, 30]);
  assert.equal(subset.questions.length, 20);
  assert.equal(subset.questions[0].globalNumber, 11);
  assert.equal(subset.questions[9].globalNumber, 20);
  assert.equal(subset.questions[10].globalNumber, 31);
  assert.equal(subset.questions[19].globalNumber, 40);

  // Evaluate subset with a mix of correct, wrong, and blank answers
  const answers: Record<string, string> = {
    "yt26-q11": "B", // matching correct
    "yt26-q12": "A", // matching wrong
    "yt26-q16": "swimming lessons", // gap_fill correct
    "yt26-q36": "B", // mcq correct
  };
  const evalSubset = evaluateListeningSession(ytTest, allParts, [2, 4], answers);
  assert.equal(evalSubset.totalQuestions, 20);
  assert.equal(evalSubset.totalCorrect, 3);
  assert.deepEqual(
    evalSubset.partScores.map((p) => [p.part, p.startNumber, p.endNumber]),
    [
      [2, 11, 20],
      [4, 31, 40],
    ],
  );

  const diag = buildQuestionTypeDiagnostics(evalSubset, "all");
  const matchingRow = diag.find((r) => r.category === "matching");
  assert(matchingRow);
  assert.equal(matchingRow.correctCount, 1);
  assert.equal(matchingRow.incorrectCount, 1);
  assert.equal(matchingRow.skippedCount, 3);
  assert.equal(matchingRow.chips[0].globalNumber, 11);
});

test("listening repository degrades gracefully when migration 001 has not been applied (42P01)", async () => {
  const missingTableError = Object.assign(new Error('relation "listening_drafts" does not exist'), {
    code: "42P01",
  });
  assert.equal(isMissingListeningTableError(missingTableError), true);

  const failingDb: Queryable = {
    query: async () => {
      throw missingTableError;
    },
  };
  const failingPool: Connectable = {
    connect: async () =>
      ({
        query: async (sql: string) => {
          if (/^(BEGIN|COMMIT|ROLLBACK)$/i.test(sql.trim())) return { rows: [], rowCount: 0 };
          throw missingTableError;
        },
        release: () => {},
      }) as unknown as PoolClient,
  };

  const loaded = await loadListeningData(failingDb, "user-1");
  assert.deepEqual(loaded, { persisted: false, drafts: {}, attempts: [] });

  const saved = await saveListeningDraft(failingDb, "user-1", "ielts-2026-12-12", {
    answers: { "yt26-q1": "police officer" },
    flaggedIds: [],
    activePartIndex: 0,
    mode: "exam",
    layout: "v2",
    selectedParts: [1, 2, 3, 4],
    timeLimitMinutes: 40,
    elapsedSeconds: 12,
    notes: "",
  });
  assert.deepEqual(saved, { type: "unmigrated" });

  const deleted = await deleteListeningDraft(failingDb, "user-1", "ielts-2026-12-12");
  assert.deepEqual(deleted, { persisted: false });

  const submitted = await submitListeningAttempt(failingPool, "user-1", {
    testId: "ielts-2026-12-12",
    mode: "exam",
    selectedParts: [1, 2, 3, 4],
    answers: { "yt26-q1": "police officer" },
    elapsedSeconds: 45,
  });
  assert.deepEqual(submitted, { type: "unmigrated" });
});

test("listening repository grades submissions server-side, clears draft and logs learning_events", async () => {
  const executedSql: string[] = [];
  let insertedParams: unknown[] = [];

  const mockClient = {
    query: async (sql: string, params?: unknown[]) => {
      executedSql.push(sql.trim().split(/\s+/)[0].toUpperCase());
      if (sql.includes("INSERT INTO listening_attempts")) {
        insertedParams = params ?? [];
        return {
          rows: [
            {
              id: "11111111-1111-1111-1111-111111111111",
              test_id: params?.[1],
              mode: params?.[2],
              is_full_test: params?.[3],
              total_correct: params?.[4],
              total_questions: params?.[5],
              accuracy_pct: params?.[6],
              estimated_band: params?.[7],
              elapsed_seconds: params?.[8],
              answers_json: JSON.parse(String(params?.[9] ?? "{}")),
              part_scores_json: JSON.parse(String(params?.[10] ?? "[]")),
              completed_at: new Date("2026-12-13T09:00:00.000Z"),
            },
          ],
          rowCount: 1,
        };
      }
      return { rows: [], rowCount: 1 };
    },
    release: () => {},
  };

  const mockPool: Connectable = {
    connect: async () => mockClient as unknown as PoolClient,
  };

  // Unknown test returns not_found before touching DB
  const missing = await submitListeningAttempt(mockPool, "user-1", {
    testId: "does-not-exist",
    mode: "exam",
    selectedParts: [1, 2, 3, 4],
    answers: {},
    elapsedSeconds: 0,
  });
  assert.deepEqual(missing, { type: "not_found" });
  assert.equal(executedSql.length, 0);

  // Valid submission grades server-side in transaction, deletes draft and writes learning_events
  const res = await submitListeningAttempt(mockPool, "user-1", {
    testId: "ielts-2026-12-12",
    mode: "practice",
    selectedParts: [1],
    answers: {
      "yt26-q1": "police officer",
      "yt26-q2": "law",
      "yt26-q5": "E",
      "yt26-q6": "A",
      "yt26-q7": "C",
    },
    elapsedSeconds: 180,
  });
  assert.equal(res.type, "ok");
  assert.equal(res.attempt.totalCorrect, 5);
  assert.equal(res.attempt.totalQuestions, 10);
  assert.equal(res.attempt.isFullTest, false);
  assert.equal(insertedParams[4], 5);
  assert.deepEqual(executedSql, ["BEGIN", "INSERT", "DELETE", "INSERT", "COMMIT"]);
});

test("resuming picks the newest draft and keeps its settings without starting over", () => {
  const draft = (updatedAt: string) => ({
    answers: {}, flaggedIds: [], activePartIndex: 0, mode: "practice" as const, layout: "classic" as const,
    selectedParts: [2 as const], timeLimitMinutes: 10, elapsedSeconds: 5, notes: "", updatedAt,
  });
  assert.equal(latestListeningDraft({}), null);
  const latest = latestListeningDraft({ a: draft("2026-12-13T08:00:00.000Z"), b: draft("2026-12-13T09:00:00.000Z") });
  assert.equal(latest?.[0], "b");
  const href = listeningResumeHref(latest![0], latest![1]);
  assert.equal(href, "/listening/test?test=b&mode=practice&parts=2&layout=classic&time=10");
  assert(!href.includes("fresh"));
});
