import test from "node:test";
import assert from "node:assert/strict";
import { createSeed } from "../src/data/seed";
import { stateSchema } from "../src/domain/models";
import { weekStart, buildWeeklyPlan, activityStatus } from "../src/domain/roadmap";
import { applyLearningAction } from "../src/domain/learning";

test("week boundaries use local Monday even on Sunday", () => {
  assert.equal(weekStart(new Date(2026, 10, 29, 23, 59)), "2026-11-23");
  assert.equal(weekStart(new Date(2026, 10, 30, 0, 1)), "2026-11-30");
});

test("new learners get a starting plan without claiming demo progress", () => {
  const state = createSeed();
  const plan = buildWeeklyPlan(state, "2026-11-23");
  assert.equal(plan.targetBand, state.profile.targetBand);
  assert.equal(plan.activities[0].kind, "write");
  assert.equal(activityStatus(state, plan.activities[0], plan.week), "pending");
});

test("a saved weekly plan stays stable until explicitly regenerated", () => {
  const initial = createSeed();
  const state = applyLearningAction(initial, { type: "roadmap/create", week: "2026-11-23" });
  const original = state.roadmapPlans["2026-11-23"];
  const changed = { ...state, profile: { ...state.profile, targetBand: 8 } };
  const unchanged = applyLearningAction(changed, { type: "roadmap/create", week: "2026-11-23" });
  assert.equal(unchanged.roadmapPlans["2026-11-23"].targetBand, original.targetBand);
  const rebuilt = applyLearningAction(changed, { type: "roadmap/create", week: "2026-11-23", regenerate: true });
  assert.equal(rebuilt.roadmapPlans["2026-11-23"].targetBand, 8);
  assert.equal(applyLearningAction(state, { type: "roadmap/create", week: "bad" }), state);
});

test("regenerating a busy week retains completed activities without blocking storage", () => {
  let state = createSeed();
  for (let index = 0; index < 10; index++) {
    const createdAt = `2026-11-23T${String(index).padStart(2, "0")}:00:00.000Z`;
    const submission = { ...createSeed().submissions[0], id: `personal-${index}`, isDemo: false, createdAt };
    state = { ...state, submissions: [submission, ...state.submissions] };
    state = applyLearningAction(state, { type: "roadmap/create", week: "2026-11-23", regenerate: true });
    for (const activity of state.roadmapPlans["2026-11-23"].activities.filter((a) => a.kind === "practice")) {
      state = applyLearningAction(state, { type: "practice/complete", attempt: { id: activity.id, submissionId: activity.submissionId!, findingId: activity.findingId!, response: "Teachers support their students by asking questions and giving them concrete examples from familiar everyday situations.", checks: [true, true, true], completedAt: createdAt } });
    }
  }
  assert(state.roadmapPlans["2026-11-23"].activities.length > 30);
  assert.equal(stateSchema.safeParse(state).success, true);
});

test("repeating practice in a later week preserves the earlier week's completion", () => {
  let state = createSeed();
  const submission = { ...state.submissions[0], isDemo: false };
  state = { ...state, submissions: [submission] };
  state = applyLearningAction(state, { type: "roadmap/create", week: "2026-11-23" });
  const activity = state.roadmapPlans["2026-11-23"].activities.find((a) => a.kind === "practice")!;
  const attempt = { id: "first", submissionId: activity.submissionId!, findingId: activity.findingId!, response: "Teachers support their students by asking questions and giving them concrete examples from familiar everyday situations.", checks: [true, true, true], completedAt: "2026-11-24T12:00:00.000Z" };
  state = applyLearningAction(state, { type: "practice/complete", attempt });
  assert.equal(activityStatus(state, state.roadmapPlans["2026-11-23"].activities.find((a) => a.id === activity.id)!, "2026-11-23"), "done");
  state = applyLearningAction(state, { type: "roadmap/create", week: "2026-11-30" });
  assert.equal(activityStatus(state, state.roadmapPlans["2026-11-30"].activities.find((a) => a.id === activity.id)!, "2026-11-30"), "pending");
  state = applyLearningAction(state, { type: "practice/complete", attempt: { ...attempt, id: "repeat", completedAt: "2026-12-01T12:00:00.000Z" } });
  for (const week of ["2026-11-23", "2026-11-30"]) {
    assert.equal(activityStatus(state, state.roadmapPlans[week].activities.find((a) => a.id === activity.id)!, week), "done");
  }
  assert.equal(stateSchema.safeParse(state).success, true);
});
