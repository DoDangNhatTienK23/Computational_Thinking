import type { ListeningFullTestAttempt } from "../src/domain/listening";
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { legacyRoutes } from "../src/domain/legacy-routes";
import {
  listeningSummary, recentActivity, speakingSummary, todaySteps, weakest, writingSummary, type SkillSummary,
} from "../src/domain/skills";
import { speakingScores } from "../src/domain/speaking-result";
import { suggestPromptCode, type SpeakingAttemptView } from "../src/domain/speaking";
import type { SubmissionRecord } from "../src/domain/submissions";

const record = (id: string, submittedAt: string, overall: number | null, scores = { TR: 6, CC: 6, LR: 6, GRA: 6 }, status: SubmissionRecord["status"] = "succeeded"): SubmissionRecord => ({
  id, promptCode: "p", content: "x", elapsedSeconds: 60, mode: "practice", submittedAt, revisionOf: null, status, errorCode: null, canRetry: false,
  report: overall === null ? null : {
    evaluation: { provider: "local-mistral", rubricVersion: "v", overall, scores, summary: "", findings: [] },
    confidence: null, limitations: [], ratings: {},
  },
});
const attempt = (id: string, createdAt: string, extra: Partial<SpeakingAttemptView> = {}): SpeakingAttemptView => ({
  id, promptCode: "a", part: 2, status: "succeeded", audioSeconds: 90, transcript: "hello", overallBand: 6, result: { criteria: { fluencyCoherence: { band: 6 }, lexicalResource: { band: 5 }, grammaticalRangeAccuracy: { band: 7 }, pronunciation: { band: null } } },
  errorCode: null, createdAt, ...extra,
});

test("weakest picks the lowest score and ignores missing ones", () => {
  assert.equal(weakest({ TR: 6, CC: 5, LR: null, GRA: 5 }, ["TR", "CC", "LR", "GRA"]), "CC");
  assert.equal(weakest({}, ["TR"]), null);
});

test("writing summary counts graded, pending and failed work and reports the latest band", () => {
  const summary = writingSummary([
    record("1", "2026-12-01T00:00:00Z", 5.5),
    record("2", "2026-12-05T00:00:00Z", 6.5, { TR: 7, CC: 6, LR: 6.5, GRA: 6 }),
    record("3", "2026-12-06T00:00:00Z", null, undefined, "queued"),
    record("4", "2026-12-07T00:00:00Z", null, undefined, "failed"),
  ]);
  assert.equal(summary.count, 2);
  assert.equal(summary.pending, 1);
  assert.equal(summary.failed, 1);
  assert.equal(summary.latestBand, 6.5);
  assert.equal(summary.weakestCriterion, "CC");
  assert.deepEqual(summary.series.map((point) => point.band), [5.5, 6.5]);
  assert.equal(summary.lastAt, "2026-12-07T00:00:00Z");
});

test("speaking summary only trusts valid scores from the AI result", () => {
  assert.deepEqual(speakingScores({ criteria: { fluencyCoherence: { band: 6 }, lexicalResource: { band: "x" }, grammaticalRangeAccuracy: { band: 12 }, pronunciation: { band: Number.NaN } } }), { FC: 6 });
  assert.deepEqual(speakingScores(null), {});
  const summary = speakingSummary([
    attempt("1", "2026-12-01T00:00:00Z", { overallBand: 5.5 }),
    attempt("2", "2026-12-02T00:00:00Z"),
    attempt("3", "2026-12-03T00:00:00Z", { status: "queued", overallBand: null, result: null }),
  ]);
  assert.equal(summary.count, 2);
  assert.equal(summary.pending, 1);
  assert.equal(summary.latestBand, 6);
  assert.equal(summary.weakestCriterion, "LR");
});

test("empty skills produce empty summaries", () => {
  assert.deepEqual(writingSummary([]).series, []);
  assert.equal(speakingSummary([]).latestBand, null);
  assert.equal(speakingSummary([]).lastAt, null);
});

const idle = (skill: "writing" | "speaking", extra: Partial<SkillSummary> = {}): SkillSummary => ({
  skill, count: 1, pending: 0, failed: 0, latestBand: 6, weakestCriterion: null, series: [], lastAt: "2026-12-10T00:00:00Z", ...extra,
});
const now = Date.parse("2026-12-11T00:00:00Z");

test("today's steps follow the priority order and never repeat a kind per skill", () => {
  const steps = todaySteps([
    idle("writing", { failed: 1, pending: 1, weakestCriterion: "TR" }),
    idle("speaking", { count: 0, lastAt: null }),
  ], { hasWritingDraft: true, now });
  assert.deepEqual(steps.map((step) => `${step.skill}:${step.kind}`), ["writing:draft", "writing:failed", "writing:pending", "speaking:first"]);
});

test("a skill not practised for days is reminded, a recent one is not", () => {
  assert.deepEqual(todaySteps([idle("writing", { lastAt: "2026-12-01T00:00:00Z" })], { hasWritingDraft: false, now }).map((step) => step.kind), ["stale"]);
  assert.deepEqual(todaySteps([idle("writing")], { hasWritingDraft: false, now }), []);
});

test("recent activity merges both skills, newest first and limited", () => {
  const items = recentActivity(
    [record("w1", "2026-12-02T00:00:00Z", 6), record("w2", "2026-12-04T00:00:00Z", 6.5)],
    [attempt("s1", "2026-12-03T00:00:00Z")],
    { writing: (code) => `W ${code}`, speaking: (code) => `S ${code}` },
    2,
  );
  assert.deepEqual(items.map((item) => item.skill), ["writing", "speaking"]);
  assert.equal(items[0].href, "/writing/history/w2");
  assert.equal(items[1].href, "/speaking/history");
});

test("the suggested speaking prompt is a new one, then the one done longest ago", () => {
  const codes = ["a", "b", "c"];
  const done = (promptCode: string, createdAt: string, status: SpeakingAttemptView["status"] = "succeeded") => ({ promptCode, createdAt, status });
  assert.equal(suggestPromptCode(codes, []), "a");
  assert.equal(suggestPromptCode(codes, [done("a", "2026-12-01T00:00:00Z")]), "b");
  // Bản ghi chấm lỗi không tính là đã làm.
  assert.equal(suggestPromptCode(codes, [done("a", "2026-12-01T00:00:00Z", "failed")]), "a");
  assert.equal(suggestPromptCode(codes, [done("a", "2026-12-03T00:00:00Z"), done("b", "2026-12-01T00:00:00Z"), done("c", "2026-12-02T00:00:00Z")]), "b");
  assert.equal(suggestPromptCode([], []), null);
});

test("every legacy address redirects to a page that exists", () => {
  for (const { destination } of legacyRoutes) {
    const folder = destination.replace(":id", "[id]");
    assert.ok(existsSync(`src/app/(learning)${folder}/page.tsx`), destination);
  }
  const sources = legacyRoutes.map((route) => route.source);
  assert.equal(new Set(sources).size, sources.length);
});

test("listening gives a band only for full tests and points at the weakest part", () => {
  const listening = (completedAt: string, totalQuestions: number, parts: [1 | 2 | 3 | 4, number][]): ListeningFullTestAttempt => ({
    id: completedAt, testId: "full-test-1", mode: "exam", isFullTest: totalQuestions === 40, answers: {},
    totalCorrect: 7, totalQuestions, accuracyPct: 70, estimatedBand: 6.5, elapsedSeconds: 60, completedAt,
    partScores: parts.map(([part, accuracyPct]) => ({
      part, exerciseId: "x", title: "x", titleEn: "x", startNumber: 1, endNumber: 10, correctCount: 1, totalCount: 10, accuracyPct,
    })),
  });
  const full = listening("2026-12-10T00:00:00Z", 40, [[1, 90], [2, 80], [3, 60], [4, 70]]);
  const practice = listening("2026-12-12T00:00:00Z", 10, [[2, 70]]);
  const summary = listeningSummary([practice, full]);
  assert.equal(summary.count, 2);
  assert.equal(summary.latestBand, 6.5);
  assert.equal(summary.series.length, 1);
  assert.equal(summary.latestResult, "7/10");
  assert.equal(summary.weakestCriterion, "P2");
  assert.equal(listeningSummary([listening("2026-12-12T00:00:00Z", 10, [[1, 100]])]).weakestCriterion, null);

  const items = recentActivity([], [], { writing: (code) => code, speaking: (code) => code, listening: () => "Đề 1" }, 6, [practice, full]);
  assert.deepEqual(items.map((item) => [item.skill, item.title, item.band, item.score]), [
    ["listening", "Đề 1", null, "7/10"], ["listening", "Đề 1", 6.5, "7/40"],
  ]);
});

