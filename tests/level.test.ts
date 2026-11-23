import test from "node:test";
import assert from "node:assert/strict";
import { createSeed } from "../src/data/seed";
import { exerciseFor, exercises } from "../src/data/exercises";
import { lessons } from "../src/data/lessons";
import { levelIds, stateSchema } from "../src/domain/models";
import { levelForBand, practiceLevel } from "../src/domain/level";
import { buildWeeklyPlan } from "../src/domain/roadmap";
import { runBasicChecks } from "../src/services/evaluator";

test("band thresholds map to three practice levels", () => {
  assert.equal(levelForBand(4), "foundation");
  assert.equal(levelForBand(5), "foundation");
  assert.equal(levelForBand(5.5), "developing");
  assert.equal(levelForBand(6.5), "developing");
  assert.equal(levelForBand(7), "advanced");
});

test("practice level prefers feedback, then the criterion score, then the learner's target", () => {
  const state = createSeed();
  const submission = state.submissions[0];
  const finding = submission.evaluation.findings[0];
  assert.deepEqual(practiceLevel(state, submission, { ...finding, level: "foundation" }), { level: "foundation", source: "feedback" });
  assert.deepEqual(practiceLevel(state, submission, finding), { level: "developing", source: "score" });
  const unscored = { ...submission, evaluation: runBasicChecks(submission.essay) };
  const target = { ...state, profile: { ...state.profile, targetBand: 7.5 } };
  assert.deepEqual(practiceLevel(target, unscored, unscored.evaluation.findings[0]), { level: "developing", source: "target" });
});

test("weekly practice activities carry their level and older plans still load", () => {
  const state = createSeed();
  const submission = { ...state.submissions[0], isDemo: false };
  const plan = buildWeeklyPlan({ ...state, submissions: [submission] }, "2026-11-23");
  const practice = plan.activities.filter((a) => a.kind === "practice");
  assert(practice.length > 0);
  assert(practice.every((a) => a.level && levelIds.includes(a.level)));
  const legacy = { ...state, roadmapPlans: { "2026-11-23": { week: "2026-11-23", targetBand: 7, activities: [{ id: "demo-03:demo-argument", kind: "practice", submissionId: "demo-03", findingId: "demo-argument" }] } } };
  assert.equal(stateSchema.safeParse(legacy).success, true);
});

test("every skill has complete lesson content at every level", () => {
  for (const skill of Object.keys(exercises) as (keyof typeof exercises)[]) {
    for (const level of levelIds) {
      const lesson = lessons[skill][level];
      assert.equal(lesson.focus.length, 3, `${skill}/${level}`);
      assert(lesson.example.trim() && lesson.transferPrompt.trim(), `${skill}/${level}`);
      const exercise = exerciseFor(skill, level);
      assert.equal(exercise.title, exercises[skill].title);
      assert.equal(exercise.transferPrompt, lesson.transferPrompt);
    }
  }
});
