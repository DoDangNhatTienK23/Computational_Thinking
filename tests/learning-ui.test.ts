import test from "node:test";
import assert from "node:assert/strict";
import { createSeed } from "../src/data/seed";
import { stateSchema } from "../src/domain/models";
import { withoutServerEssays } from "../src/repositories/learning-repository";
import { applyLearningAction, deleteSubmission } from "../src/domain/learning";
import { applyAndPersist } from "../src/services/learning-state";

test("essays and reports from the account are never written to the browser", () => {
  const seed = createSeed();
  const personal = { ...seed.submissions[0], id: "server-essay", isDemo: false };
  let stored = seed;
  const repository = withoutServerEssays({
    load: () => stored, save: (state) => { stored = state; }, clear: () => {},
  });
  const state = { ...seed, submissions: [personal, ...seed.submissions] };
  const result = applyAndPersist(state, { type: "report/view", id: personal.id }, repository);
  assert.ok(result.saved);
  assert.ok(result.state.submissions.some((item) => item.id === personal.id));
  assert.ok(stored.submissions.length > 0);
  assert.ok(stored.submissions.every((item) => item.isDemo));
  assert.deepEqual(stored.reportViews, [personal.id]);
});

test("old backups receive private Vietnamese defaults and support band 4", () => {
  const old = JSON.parse(JSON.stringify(createSeed()));
  delete old.profile.language;
  delete old.profile.privateProfile;
  delete old.feedbackNotes;
  delete old.practiceStatuses;
  delete old.archivedDrafts;
  delete old.roadmapPlans;
  old.profile.targetBand = 4;
  const state = stateSchema.parse(old);
  assert.equal(state.profile.targetBand, 4);
  assert.equal(state.profile.language, "vi");
  assert.equal(state.profile.privateProfile, true);
  assert.deepEqual(state.feedbackNotes, {});
  assert.deepEqual(state.practiceStatuses, {});
  assert.deepEqual(state.archivedDrafts, []);
  assert.deepEqual(state.roadmapPlans, {});
});

test("unhelpful ratings differ from error notes and reject oversized notes", () => {
  const state = createSeed();
  const target = { submissionId: "demo-03", findingId: "demo-argument" };
  const rated = applyLearningAction(state, { type: "finding/vote", ...target, vote: "unhelpful" });
  assert.equal(rated.feedbackVotes["demo-03:demo-argument"], "unhelpful");
  const reported = applyLearningAction(rated, { type: "finding/vote", ...target, vote: "issue", note: "Please check the evidence." });
  assert.equal(reported.feedbackNotes["demo-03:demo-argument"], "Please check the evidence.");
  assert.deepEqual(applyLearningAction(reported, { type: "finding/vote", ...target, vote: "issue", note: "x".repeat(1001) }), reported);
  const deleted = deleteSubmission(reported, "demo-03");
  assert.deepEqual(deleted.feedbackNotes, {});
});

test("saved and skipped practice validate references and completed work clears the status", () => {
  const state = createSeed();
  assert.deepEqual(applyLearningAction(state, { type: "practice/status", key: "missing:missing", status: "saved" }), state);
  const key = "demo-03:demo-argument";
  const saved = applyLearningAction(state, { type: "practice/status", key, status: "saved" });
  assert.equal(saved.practiceStatuses[key], "saved");
  const done = applyLearningAction(saved, { type: "practice/complete", attempt: {
    id: "practice-1", submissionId: "demo-03", findingId: "demo-argument", response: "Teachers support their students by asking questions and giving them concrete examples from familiar everyday situations.", checks: [true, true, true], completedAt: new Date().toISOString(),
  } });
  assert.equal(done.attempts.length, 1);
  assert.equal(done.practiceStatuses[key], undefined);
});

test("deleting a submission removes its new local planning and feedback references", () => {
  const state = createSeed();
  state.roadmapPlans["2026-11-23"] = { week: "2026-11-23", targetBand: 7,
    activities: [{ id: "demo-03:demo-argument", kind: "practice", submissionId: "demo-03", findingId: "demo-argument" }] };
  state.practiceStatuses["demo-03:demo-argument"] = "saved";
  const cleaned = deleteSubmission(state, "demo-03");
  assert.equal(cleaned.roadmapPlans["2026-11-23"].activities.length, 0);
  assert.deepEqual(cleaned.practiceStatuses, {});
});
