import test from "node:test";
import assert from "node:assert/strict";
import { createSeed } from "../src/data/seed";
import { stateSchema, newDraft, draftsConflict, elapsedTime } from "../src/domain/models";
import { applyLearningAction, deleteSubmission } from "../src/domain/learning";
import { applyAndPersist } from "../src/services/learning-state";

test("submitting freezes the timer and essay across persistence and retries", () => {
  const now = 1700000000000;
  const draft = newDraft("education-ai", "exam", 40, "This essay has more than ten words so it can be submitted.");
  const writing = applyLearningAction({ ...createSeed(), draft }, { type: "timer/start", now });
  const action = { type: "draft/submit", id: draft.id, now: now + 15000 } as const;
  assert.equal(applyAndPersist(writing, action, null).state, writing);
  const state = stateSchema.parse(applyLearningAction(writing, action));
  assert.equal(state.draft?.deadlineAt, null);
  assert.equal(elapsedTime(state.draft!, now + 180000), 15);
  assert.equal(state.draft?.submittedAt, new Date(now + 15000).toISOString());
  assert.equal(applyLearningAction(state, { type: "timer/start", now: now + 180000 }), state);
  assert.equal(applyLearningAction(state, { type: "draft/update", patch: { essay: "changed" }, updatedAt: draft.updatedAt }), state);
  assert.equal(applyLearningAction(state, action), state);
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

test("abandoning a writing session preserves its text in archived drafts", () => {
  const initial = createSeed();
  const draft = newDraft("education-ai", "exam", 40, "My original words must survive.");
  const state = applyLearningAction(initial, { type: "draft/start", draft });
  const archived = applyLearningAction(state, { type: "draft/archive" });
  assert.equal(archived.draft, null);
  assert.equal(archived.archivedDrafts[0].essay, draft.essay);
  const restored = applyLearningAction(archived, { type: "draft/restore", id: draft.id });
  assert.equal(restored.draft?.essay, draft.essay);
  assert.equal(restored.archivedDrafts.length, 0);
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

test("draft conflict detection protects text but allows matching text and metadata updates", () => {
  const draft = newDraft("education-ai", "practice", 40, "My text");
  assert.equal(draftsConflict(draft, { ...draft, essay: "Other text" }), true);
  assert.equal(draftsConflict(draft, null), true);
  assert.equal(draftsConflict(draft, { ...draft, updatedAt: new Date().toISOString() }), false);
  assert.equal(draftsConflict(null, draft), false);
});
