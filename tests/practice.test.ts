import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { sampleSubmissions } from "../src/data/seed";
import { levelForBand } from "../src/domain/level";
import type { Evaluation, Finding } from "../src/domain/models";
import {
  attemptSchema, canComplete, chooseItem, practiceDataSchema, prioritiseFeedback, suggestedLevel,
  type Attempt, type ItemCandidate,
} from "../src/domain/practice";
import { learningProgress } from "../src/domain/progress";
import { roadmapSchema } from "../src/domain/roadmap";
import { processNext, type Grader } from "../src/server/grading/grader";
import { deleteAccountData } from "../src/server/repositories/account";
import { ensureSuggestions, loadPractice, openAttempt, updateAttempt } from "../src/server/repositories/practice";
import { loadRoadmap, regenerateRoadmap } from "../src/server/repositories/roadmap";
import { deleteSubmission, loadSubmissions, rateFeedback } from "../src/server/repositories/submissions";
import { startSession, submitSession } from "../src/server/repositories/writing";

test("band thresholds map to three practice levels", () => {
  assert.deepEqual([4, 5, 5.5, 6.5, 7].map(levelForBand), ["foundation", "foundation", "developing", "developing", "advanced"]);
});

test("practice level prefers the feedback, then the criterion band, then one band below the target", () => {
  assert.equal(suggestedLevel("foundation", 8, 8), "foundation");
  assert.equal(suggestedLevel(null, 7.5, 6), "advanced");
  assert.equal(suggestedLevel(null, null, 7.5), "developing");
});

test("an exercise matches the skill and level first, then another skill of the same criterion", () => {
  const items: ItemCandidate[] = [
    { id: "other", skill: "argument", criterion: "TR", level: "developing" },
    { id: "sibling", skill: "collocation", criterion: "LR", level: "developing" },
    { id: "level", skill: "precision", criterion: "LR", level: "advanced" },
    { id: "exact", skill: "precision", criterion: "LR", level: "developing" },
  ];
  const wanted = { skill: "precision", criterion: "LR", level: "developing" } as const;
  assert.equal(chooseItem(items, wanted)?.id, "exact");
  assert.equal(chooseItem(items, wanted, new Set(["exact"]))?.id, "level");
  assert.equal(chooseItem(items, wanted, new Set(["exact", "level"]))?.id, "sibling");
  assert.equal(chooseItem(items, wanted, new Set(["exact", "level", "sibling"])), null);
});

test("concrete feedback on weak criteria is practised first, one skill at a time", () => {
  const note = (id: string, criterion: "TR" | "LR" | "GRA", skill: string, actionable: boolean) => ({ id, criterion, skill, actionable, level: null });
  const ordered = prioritiseFeedback(
    [note("vague", "TR", "argument", false), note("grammar", "GRA", "sentence", true), note("grammar-2", "GRA", "sentence", true), note("word", "LR", "precision", true)],
    { TR: 5, LR: 5.5, GRA: 7 },
  );
  assert.deepEqual(ordered.map((item) => item.id), ["word", "grammar", "vague", "grammar-2"]);
});

test("an exercise needs fifteen words and all three checks", () => {
  const long = "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen";
  assert.ok(canComplete(long, [true, true, true]));
  assert.ok(!canComplete("too short", [true, true, true]));
  assert.ok(!canComplete(long, [true, false, true]));
});

test("the learning cycle counts only the learner's own essays and completed practice", () => {
  const samples = sampleSubmissions();
  assert.equal(learningProgress(samples, [], []).written, false);
  const mine = { ...samples[0], id: "mine", isDemo: false, createdAt: "2026-11-20T00:00:00.000Z" };
  const later = { ...mine, id: "later", promptId: "other-prompt", createdAt: "2026-11-28T00:00:00.000Z" };
  const done = { status: "done", completedAt: "2026-11-21T00:00:00.000Z", feedback: { submissionId: "mine" } } as Attempt;
  const progress = learningProgress([later, mine, ...samples], [done], ["later"]);
  assert.deepEqual([progress.latest?.id, progress.read, progress.practiced, progress.transferred], ["later", true, false, true]);
});

// Chạy trên cơ sở dữ liệu thật khi có TEST_DATABASE_URL. Mọi thao tác giới hạn trong tài khoản tạm rồi xóa.
const url = process.env.TEST_DATABASE_URL;

const essay = "Cities are crowded and people need better transport every day.\n\n"
  + "Governments should invest in buses because they carry many people at once.";
const finding = (extra: Partial<Finding>): Finding => ({
  id: "f", criterion: "TR", title: "Idea", evidence: "invest in buses", explanation: "Develop this idea.", action: "Add an example.",
  kind: "observation", skill: "argument", paragraph: 2, ...extra,
});
const sections = { TR: "TR reason", CC: "CC reason", LR: "LR reason", GRA: "GRA reason", overall: "Overall", improvement: "Next" };
const result = (findings: Finding[]): Evaluation => ({
  provider: "local-mistral", rubricVersion: "task2-reference-1.0", overall: 5.5, scores: { TR: 5, CC: 6, LR: 5.5, GRA: 6.5 },
  summary: "Overall", mistralFeedback: { feedback: sections, translations: {} }, findings,
});
const two = [finding({}), finding({ criterion: "LR", skill: "precision", evidence: "many people", title: "Words" })];

test("practice, roadmap and account deletion on a real database", { skip: !url && "đặt TEST_DATABASE_URL để chạy" }, async (t) => {
  const pool = new Pool({ connectionString: url });
  const users: string[] = [];
  const newUser = async () => {
    const { rows } = await pool.query(
      "INSERT INTO users (email, display_name, target_band) VALUES ($1, 'Test practice', 7) RETURNING id",
      [`bc-test-${randomUUID()}@example.com`],
    );
    users.push(rows[0].id);
    return rows[0].id as string;
  };
  const code: string = (await pool.query(
    "SELECT code FROM prompts WHERE review_status = 'approved' AND NOT is_hidden AND license_status <> 'unknown' ORDER BY code LIMIT 1",
  )).rows[0].code;
  const submit = async (userId: string) => {
    const started = await startSession(pool, userId, { promptCode: code, mode: "practice", minutes: 20 });
    const session = (started as Extract<typeof started, { type: "created" }>).session;
    const sent = await submitSession(pool, userId, session.id, { content: essay, baseVersion: 0, idempotencyKey: `key-${randomUUID()}` });
    return (sent as Extract<typeof sent, { type: "submitted" }>).submission.id;
  };
  const graded = async (userId: string, findings = two) => {
    const id = await submit(userId);
    const grader: Grader = { provider: "local-mistral", ready: async () => null, assess: async () => result(findings) };
    assert.equal(await processNext(pool, grader, { model: "test", translationModel: null, promptVersion: "test" }, { userId }), "succeeded");
    return id;
  };
  const data = async (userId: string) => practiceDataSchema.parse(await loadPractice(pool, userId));
  const answer = "Governments should invest in electric buses because they move many people while producing far less pollution.";
  const all = [true, true, true];

  try {
    await t.test("grading suggests two to four exercises linked to feedback and tracks skills", async () => {
      const user = await newUser();
      const id = await graded(user);
      const practice = await data(user);
      assert.ok(practice.attempts.length >= 2 && practice.attempts.length <= 4, String(practice.attempts.length));
      assert.ok(practice.attempts.every((a) => a.status === "suggested" && a.content && a.feedback?.submissionId === id));
      assert.equal(new Set(practice.attempts.map((a) => a.itemId)).size, practice.attempts.length);
      const skill = practice.skills.find((s) => s.skill === "argument")!;
      assert.deepEqual([skill.errorCount, skill.level, skill.completed], [1, 5, 0]);
      await ensureSuggestions(pool, user);
      assert.equal((await data(user)).attempts.length, practice.attempts.length);
    });

    await t.test("a report with one comment still gets two suggestions", async () => {
      const user = await newUser();
      await graded(user, [two[0]]);
      const practice = await data(user);
      assert.ok(practice.attempts.length >= 2);
      assert.ok(practice.attempts.some((a) => a.feedback?.source === "criterion-review"));
      assert.equal((await loadSubmissions(pool, user))[0].report!.evaluation.findings.length, 1);
    });

    await t.test("older reports get suggestions the first time practice is loaded", async () => {
      const user = await newUser();
      await graded(user);
      await pool.query("DELETE FROM practice_attempts WHERE user_id = $1", [user]);
      await ensureSuggestions(pool, user);
      assert.ok((await data(user)).attempts.length >= 2);
    });

    await t.test("a draft is kept, completion is checked and repeated requests change nothing", async () => {
      const user = await newUser();
      const other = await newUser();
      await graded(user);
      const [first] = (await data(user)).attempts;
      assert.equal((await updateAttempt(pool, other, first.id, { action: "draft", response: "x", checks: all })).type, "not_found");
      const draft = await updateAttempt(pool, user, first.id, { action: "draft", response: "half", checks: [true, false, false] });
      assert.equal(draft.type === "ok" && draft.attempt.status, "in_progress");
      const stored = attemptSchema.parse((await data(user)).attempts.find((a) => a.id === first.id));
      assert.deepEqual([stored.response, stored.checks], ["half", [true, false, false]]);
      assert.equal((await updateAttempt(pool, user, first.id, { action: "complete", response: "half", checks: all })).type, "incomplete");
      const saved = await updateAttempt(pool, user, first.id, { action: "save", response: answer, checks: all });
      assert.equal(saved.type === "ok" && saved.attempt.status, "saved");
      const results = await Promise.all([1, 2].map(() => updateAttempt(pool, user, first.id, { action: "complete", response: answer, checks: all })));
      assert.deepEqual(results.map((r) => r.type), ["ok", "ok"]);
      assert.equal((await updateAttempt(pool, user, first.id, { action: "draft", response: "changed", checks: all })).type, "closed");
      const events = await pool.query("SELECT count(*)::int AS n FROM learning_events WHERE user_id = $1 AND event_type = 'completed' AND entity = 'practice_item'", [user]);
      assert.equal(events.rows[0].n, 1);
      const after = await data(user);
      assert.equal(after.skills.find((s) => s.skill === first.skill)?.completed, 1);
      const again = await openAttempt(pool, user, { attemptId: first.id });
      assert.equal(again.type === "ok" && again.attempt.id !== first.id && again.attempt.itemId === first.itemId, true);
    });

    await t.test("choosing a comment reuses the open attempt and others cannot use it", async () => {
      const user = await newUser();
      const other = await newUser();
      await graded(user);
      const feedbackId = (await loadSubmissions(pool, user))[0].report!.evaluation.findings[0].id;
      const opened = await Promise.all([1, 2, 3].map(() => openAttempt(pool, user, { feedbackId })));
      assert.equal(new Set(opened.map((r) => r.type === "ok" && r.attempt.id)).size, 1);
      assert.equal((await openAttempt(pool, other, { feedbackId })).type, "not_found");
    });

    await t.test("skipping offers a different exercise", async () => {
      const user = await newUser();
      await graded(user);
      const first = (await data(user)).attempts.find((a) => a.feedback?.source === "ai")!;
      const skipped = await updateAttempt(pool, user, first.id, { action: "skip", response: "", checks: [false, false, false] });
      assert.equal(skipped.type, "ok");
      if (skipped.type !== "ok") return;
      assert.ok(skipped.replacement && skipped.replacement.itemId !== first.itemId && skipped.replacement.feedback?.id === first.feedback!.id);
      assert.equal(skipped.replacement.criterion, first.criterion);
    });

    await t.test("a hidden exercise cannot be completed", async () => {
      const user = await newUser();
      await graded(user);
      const [first] = (await data(user)).attempts;
      const client = await pool.connect();
      try {
        // Ẩn trong một giao dịch rồi hoàn tác, để bài luyện thật không bị đổi.
        await client.query("BEGIN");
        await client.query("UPDATE practice_items SET is_hidden = true WHERE id = $1", [first.itemId]);
        const view = await loadPractice(client, user);
        assert.equal(view.attempts.find((a) => a.id === first.id)!.content, null);
      } finally {
        await client.query("ROLLBACK");
        client.release();
      }
    });

    await t.test("a new learner gets a starting plan that stays the same", async () => {
      const user = await newUser();
      const plans = await Promise.all([1, 2].map(() => loadRoadmap(pool, user)));
      const roadmap = roadmapSchema.parse(plans[0]);
      assert.deepEqual(roadmap.weeks, [roadmap.currentWeek]);
      assert.deepEqual(roadmap.plan!.activities.map((a) => a.type), ["write", "guide"]);
      assert.ok(roadmap.plan!.activities.every((a) => a.reason && a.status === "pending"));
      assert.deepEqual(plans[1].plan!.activities.map((a) => a.id), roadmap.plan!.activities.map((a) => a.id));
      await submit(user);
      assert.equal((await loadRoadmap(pool, user)).plan!.activities[0].status, "done");
    });

    await t.test("the plan follows a report, marks finished practice and keeps it when rebuilt", async () => {
      const user = await newUser();
      await loadRoadmap(pool, user);
      const id = await graded(user);
      const rebuilt = await regenerateRoadmap(pool, user, id);
      assert.notEqual(rebuilt, "not_found");
      const plan = roadmapSchema.parse(rebuilt).plan!;
      assert.equal(plan.sourceSubmissionId, id);
      assert.equal(plan.targetBand, 7);
      const practice = plan.activities.filter((a) => a.type === "practice");
      assert.ok(practice.length >= 2 && practice.every((a) => a.practice && a.feedbackId && a.attemptId && a.reason));
      await updateAttempt(pool, user, practice[0].attemptId!, { action: "complete", response: answer, checks: all });
      await updateAttempt(pool, user, practice[1].attemptId!, { action: "save", response: "later", checks: [false, false, false] });
      const synced = (await loadRoadmap(pool, user)).plan!;
      const status = (activityId: string) => synced.activities.find((a) => a.id === activityId)?.status;
      assert.deepEqual([status(practice[0].id), status(practice[1].id)], ["done", "saved"]);
      await pool.query("UPDATE users SET target_band = 8 WHERE id = $1", [user]);
      const again = roadmapSchema.parse(await regenerateRoadmap(pool, user)).plan!;
      assert.equal(again.targetBand, 8);
      const newer = await graded(user);
      assert.equal(roadmapSchema.parse(await regenerateRoadmap(pool, user)).plan!.sourceSubmissionId, newer);
      assert.equal(again.activities.find((a) => a.id === practice[0].id)?.status, "done");
      const keys = again.activities.map((a) => `${a.type}:${a.practice?.itemId}:${a.feedbackId}`);
      assert.equal(new Set(keys).size, keys.length);
      assert.equal(await regenerateRoadmap(pool, await newUser(), id), "not_found");
    });

    await t.test("a new week closes the previous plan", async () => {
      const user = await newUser();
      const current = (await loadRoadmap(pool, user)).currentWeek;
      await pool.query("UPDATE roadmap_plans SET week_start = week_start - 7 WHERE user_id = $1", [user]);
      const next = await loadRoadmap(pool, user);
      assert.equal(next.weeks.length, 2);
      assert.equal(next.plan!.week, current);
      const old = (await pool.query("SELECT status FROM roadmap_plans WHERE user_id = $1 ORDER BY week_start", [user])).rows;
      assert.deepEqual(old.map((row) => row.status), ["completed", "active"]);
      assert.equal((await loadRoadmap(pool, user, next.weeks[1])).plan!.week, next.weeks[1]);
    });

    await t.test("deleting an essay recounts skills and keeps practice answers", async () => {
      const user = await newUser();
      const id = await graded(user);
      const [first] = (await data(user)).attempts;
      await updateAttempt(pool, user, first.id, { action: "complete", response: answer, checks: all });
      await regenerateRoadmap(pool, user, id);
      assert.equal(await deleteSubmission(pool, user, id), true);
      const left = await data(user);
      assert.ok(left.skills.every((s) => s.errorCount === 0 && s.level === 0));
      assert.ok(left.attempts.every((a) => a.feedback === null));
      assert.equal(left.attempts.find((a) => a.id === first.id)?.response, answer);
      assert.equal((await loadRoadmap(pool, user)).plan!.sourceSubmissionId, null);
      const audit = await pool.query("SELECT action, detail_json FROM audit_logs WHERE entity_id = $1", [id]);
      assert.deepEqual(audit.rows, [{ action: "submission.deleted", detail_json: null }]);
    });

    await t.test("deleting an account removes everything the learner owns", async () => {
      const user = await newUser();
      const id = await graded(user);
      const feedbackId = (await loadSubmissions(pool, user))[0].report!.evaluation.findings[0].id;
      await rateFeedback(pool, user, feedbackId, { report: true, note: "wrong" });
      await regenerateRoadmap(pool, user, id);
      const ratingId = (await pool.query("SELECT id FROM feedback_ratings WHERE user_id = $1", [user])).rows[0].id;
      await startSession(pool, user, { promptCode: code, mode: "practice", minutes: 20, revisionOf: id });
      assert.equal(await deleteAccountData(pool, user), true);
      for (const table of ["users", "writing_sessions", "submissions", "practice_attempts", "roadmap_plans", "learner_skill_states", "learning_events", "feedback_ratings", "prompt_history"]) {
        const column = table === "users" ? "id" : "user_id";
        assert.equal((await pool.query(`SELECT count(*)::int AS n FROM ${table} WHERE ${column} = $1`, [user])).rows[0].n, 0, table);
      }
      assert.equal((await pool.query("SELECT count(*)::int AS n FROM assessment_runs WHERE submission_id = $1", [id])).rows[0].n, 0);
      const audit = await pool.query("SELECT action, user_id FROM audit_logs WHERE entity_id = $1", [user]);
      assert.deepEqual(audit.rows, [{ action: "user.deleted", user_id: null }]);
      // Báo lỗi chấm chỉ còn thông tin phiên bản; dọn cả dòng đó sau khi kiểm tra.
      const trace = await pool.query("SELECT action, user_id FROM audit_logs WHERE entity_id = $1", [ratingId]);
      assert.deepEqual(trace.rows, [{ action: "error_report.removed", user_id: null }]);
      await pool.query("DELETE FROM audit_logs WHERE entity_id = ANY($1::uuid[])", [[user, ratingId]]);
    });

    await t.test("an administrator account is never deleted", async () => {
      const user = await newUser();
      await pool.query("UPDATE users SET role = 'admin' WHERE id = $1", [user]);
      assert.equal(await deleteAccountData(pool, user), false);
    });
  } finally {
    await pool.query("DELETE FROM audit_logs WHERE user_id = ANY($1::uuid[])", [users]);
    await pool.query("DELETE FROM users WHERE id = ANY($1::uuid[])", [users]);
    await pool.end();
  }
});
