import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import {
  isNearDuplicate, itemInput, promptInput, reviewError, rubricConfig, statusForSave, userStatusInput,
  type ItemInput, type PromptInput,
} from "../src/domain/admin";
import type { Evaluation } from "../src/domain/models";
import { processNext, type Grader } from "../src/server/grading/grader";
import { loadAdminContent, reviewContent, saveItem, savePrompt, setVisibility } from "../src/server/repositories/admin-content";
import {
  activateRubric, createRubric, loadErrorReports, loadRubrics, loadUsers, setUserStatus, updateErrorReport,
} from "../src/server/repositories/admin-system";
import { loadExercises, loadPrompts } from "../src/server/repositories/catalog";
import { loadItems } from "../src/server/repositories/practice";
import { deleteSubmission, loadSubmissions, rateFeedback } from "../src/server/repositories/submissions";
import { startSession, submitSession } from "../src/server/repositories/writing";

const prompt: PromptInput = {
  title: "Đề thử quản trị", text: "Zebra libraries should lend telescopes to curious residents in every coastal village.",
  instruction: "To what extent do you agree or disagree?", topic: "Community", questionType: "Opinion", focus: "TR",
  difficulty: 2, minutes: 40, weight: 1, source: "Nhóm tự soạn", license: "owned", allowDuplicate: false,
};
const content = {
  steps: ["Step one"], starter: "Write here", checklist: ["a", "b", "c"], example: "An example sentence.",
  transferPrompt: "Try another topic.", focus: ["Focus point"],
};

test("content without a source or license stays a draft and cannot be approved", () => {
  assert.equal(statusForSave({ source: "", license: "owned" }), "draft");
  assert.equal(statusForSave({ source: "x", license: "unknown" }), "draft");
  assert.equal(statusForSave({ source: "x", license: "permitted" }), "pending");
  assert.match(reviewError({ kind: "prompt", source: "", license: "owned" }, "approve", ""), /nguồn/);
  assert.match(reviewError({ kind: "item", source: "x", license: "owned", contentValid: true, answerKey: " " }, "approve", ""), /đáp án/);
  assert.match(reviewError({ kind: "item", source: "x", license: "owned", contentValid: false, answerKey: "a" }, "approve", ""), /cấu trúc/);
  assert.match(reviewError({ kind: "prompt", source: "x", license: "owned" }, "reject", "  "), /lý do/);
  assert.equal(reviewError({ kind: "item", source: "x", license: "owned", contentValid: true, answerKey: "a" }, "approve", ""), "");
});

test("near duplicates are detected regardless of punctuation and case", () => {
  assert.ok(isNearDuplicate(prompt.text, prompt.text.toUpperCase().replace(".", " !")));
  assert.ok(!isNearDuplicate(prompt.text, "Cities should invest in public transport."));
});

test("admin input is validated", () => {
  assert.ok(promptInput.safeParse(prompt).success);
  assert.ok(!promptInput.safeParse({ ...prompt, text: " " }).success);
  const item = { title: "t", instruction: "i", skillId: randomUUID(), level: "developing", difficulty: 2, minutes: 5, source: "", license: "unknown", content, answerKey: "" };
  assert.ok(itemInput.safeParse(item).success);
  assert.ok(!itemInput.safeParse({ ...item, content: { ...content, checklist: ["a"] } }).success);
  const config = { criteria: ["TR", "CC", "LR", "GRA"], band_step: 0.5, weights: { TR: 0.25, CC: 0.25, LR: 0.25, GRA: 0.25 } };
  assert.ok(rubricConfig.safeParse(config).success);
  assert.ok(!rubricConfig.safeParse({ ...config, criteria: ["TR", "TR", "LR", "GRA"] }).success);
  assert.ok(!rubricConfig.safeParse({ ...config, weights: { ...config.weights, TR: 0.5 } }).success);
  assert.ok(!userStatusInput.safeParse({ status: "disabled", reason: "  " }).success);
  assert.ok(userStatusInput.safeParse({ status: "active" }).success);
});

// Chạy trên cơ sở dữ liệu thật khi có TEST_DATABASE_URL. Toàn bộ nằm trong một giao dịch rồi hoàn tác.
const url = process.env.TEST_DATABASE_URL;

test("administration on a real database", { skip: !url && "đặt TEST_DATABASE_URL để chạy" }, async (t) => {
  const real = new Pool({ connectionString: url });
  const client = await real.connect();
  let depth = 0;
  // Giao dịch bên trong mã được đổi thành điểm lưu, để cuối cùng hoàn tác được tất cả.
  const run = (text: string, values?: unknown[]) => client.query(text, values);
  const pool = {
    query: run,
    connect: async () => {
      const name = `sp${++depth}`;
      return {
        query: (text: string, values?: unknown[]) => run(
          text === "BEGIN" ? `SAVEPOINT ${name}` : text === "COMMIT" ? `RELEASE SAVEPOINT ${name}` : text === "ROLLBACK" ? `ROLLBACK TO SAVEPOINT ${name}` : text,
          values,
        ),
        release() {},
      };
    },
  } as unknown as Pool;
  const one = async (text: string, values?: unknown[]) => (await run(text, values)).rows[0];
  const newUser = async (role = "learner") => (await one(
    "INSERT INTO users (email, display_name, role) VALUES ($1, 'Test admin', $2) RETURNING id",
    [`bc-test-${randomUUID()}@example.com`, role],
  )).id as string;
  const contentOf = async (id: string) => {
    const all = await loadAdminContent(pool);
    return [...all.prompts, ...all.items].find((entry) => entry.id === id)!;
  };
  const approve = async (admin: string, kind: "prompt" | "item", id: string) =>
    reviewContent(pool, admin, kind, id, { decision: "approve", note: "", fingerprint: (await contentOf(id)).fingerprint });
  const saved = (result: Awaited<ReturnType<typeof savePrompt>>) => {
    assert.equal(result.type, "saved", JSON.stringify(result));
    return (result as { id: string }).id;
  };

  await client.query("BEGIN");
  try {
    const admin = await newUser("admin");
    let promptId = "";
    let code = "";

    await t.test("a new prompt waits for review and duplicates are flagged", async () => {
      const draft = saved(await savePrompt(pool, admin, null, { ...prompt, source: "", license: "unknown" }));
      assert.equal((await contentOf(draft)).status, "draft");
      promptId = saved(await savePrompt(pool, admin, draft, prompt));
      assert.equal(promptId, draft);
      const entry = (await loadAdminContent(pool)).prompts.find((p) => p.id === promptId)!;
      code = entry.code;
      assert.deepEqual([entry.status, entry.version, entry.creator], ["pending", 1, "Test admin"]);
      assert.ok(!(await loadPrompts(pool)).some((p) => p.id === code));
      assert.equal((await savePrompt(pool, admin, null, { ...prompt, title: "Khác" })).type, "duplicate");
      saved(await savePrompt(pool, admin, null, { ...prompt, title: "Khác", allowDuplicate: true }));
    });

    await t.test("review needs a reason, notices stale views and makes content visible", async () => {
      const first = await contentOf(promptId);
      assert.equal((await reviewContent(pool, admin, "prompt", promptId, { decision: "changes", note: "", fingerprint: first.fingerprint })).type, "invalid");
      assert.equal((await reviewContent(pool, admin, "prompt", promptId, { decision: "changes", note: "Sửa câu hỏi", fingerprint: first.fingerprint })).type, "ok");
      assert.deepEqual([(await contentOf(promptId)).status, (await contentOf(promptId)).reviewNote], ["pending", "Sửa câu hỏi"]);
      assert.equal((await reviewContent(pool, admin, "prompt", promptId, { decision: "approve", note: "", fingerprint: first.fingerprint })).type, "changed");
      assert.equal((await approve(admin, "prompt", promptId)).type, "ok");
      assert.ok((await loadPrompts(pool)).some((p) => p.id === code && p.available));
      assert.equal((await approve(admin, "prompt", promptId)).type, "changed");
      const entry = await contentOf(promptId);
      assert.deepEqual(entry.history.map((h) => h.action).sort(), ["prompt.approved", "prompt.changes_requested", "prompt.created", "prompt.updated"]);
    });

    await t.test("editing an approved prompt creates a version; old work keeps the old text", async () => {
      const learner = await newUser();
      const session = await startSession(pool, learner, { promptCode: code, mode: "practice", minutes: 20 });
      assert.equal(session.type, "created");
      const next = saved(await savePrompt(pool, admin, promptId, { ...prompt, text: `${prompt.text} Discuss.`, allowDuplicate: true }));
      assert.notEqual(next, promptId);
      assert.equal((await loadPrompts(pool)).find((p) => p.id === code)!.text, prompt.text);
      assert.equal((await approve(admin, "prompt", next)).type, "ok");
      assert.equal((await loadPrompts(pool)).find((p) => p.id === code)!.version, "2.0");
      const used = await one("SELECT p.version FROM writing_sessions w JOIN prompts p ON p.id = w.prompt_id WHERE w.user_id = $1", [learner]);
      assert.equal(used.version, 1);
      assert.equal(await setVisibility(pool, admin, "prompt", next, true), true);
      assert.equal((await loadPrompts(pool)).find((p) => p.id === code)!.available, false);
      assert.equal((await startSession(pool, await newUser(), { promptCode: code, mode: "practice", minutes: 20 })).type, "prompt_unavailable");
    });

    await t.test("an exercise needs an answer key, and a revision replaces the old one only when approved", async () => {
      const skill = await one("SELECT id FROM skills WHERE code = 'argument'");
      const input: ItemInput = {
        title: "Bài thử quản trị", instruction: "Practise.", skillId: skill.id, level: "developing", difficulty: 2, minutes: 5,
        source: "Nhóm tự soạn", license: "owned", content, answerKey: "",
      };
      assert.equal((await saveItem(pool, admin, null, { ...input, skillId: randomUUID() })).type, "invalid_skill");
      const first = saved(await saveItem(pool, admin, null, input));
      assert.equal((await approve(admin, "item", first)).type, "invalid");
      assert.equal(saved(await saveItem(pool, admin, first, { ...input, answerKey: "Answer" })), first);
      assert.equal((await approve(admin, "item", first)).type, "ok");
      const visible = async () => (await loadItems(pool)).map((item) => item.id);
      assert.ok((await visible()).includes(first));
      assert.equal((await loadExercises(pool)).argument?.developing?.title, input.title);
      const second = saved(await saveItem(pool, admin, first, { ...input, title: "Bản sửa", answerKey: "Answer" }));
      assert.notEqual(second, first);
      assert.ok((await visible()).includes(first) && !(await visible()).includes(second));
      assert.equal((await approve(admin, "item", second)).type, "ok");
      assert.ok(!(await visible()).includes(first) && (await visible()).includes(second));
      assert.equal((await contentOf(first)).hidden, true);
    });

    await t.test("only one rubric is active and new assessments use it", async () => {
      const config = rubricConfig.parse({ criteria: ["TR", "CC", "LR", "GRA"], band_step: 0.5, weights: { TR: 0.25, CC: 0.25, LR: 0.25, GRA: 0.25 } });
      const name = `thu-${randomUUID()}`;
      const id = (await createRubric(pool, admin, { name, sourceNote: "thử", config }))!;
      assert.equal(await createRubric(pool, admin, { name: name.toUpperCase(), sourceNote: "thử", config }), null);
      assert.equal((await loadRubrics(pool)).find((r) => r.id === id)!.active, false);
      assert.equal(await activateRubric(pool, admin, id), true);
      assert.deepEqual((await loadRubrics(pool)).filter((r) => r.active).map((r) => r.id), [id]);
      assert.equal(await activateRubric(pool, admin, randomUUID()), false);
      const learner = await newUser();
      const open = (await loadPrompts(pool)).find((p) => p.available)!;
      const session = await startSession(pool, learner, { promptCode: open.id, mode: "practice", minutes: 20 });
      assert.equal(session.type, "created");
      const sent = await submitSession(pool, learner, (session as { session: { id: string } }).session.id, { content: "one two three four five six seven eight nine ten eleven", baseVersion: 0, idempotencyKey: `key-${randomUUID()}` });
      assert.equal(sent.type, "submitted");
      assert.equal((await one("SELECT rubric_version_id FROM assessment_runs WHERE submission_id = $1", [(sent as { submission: { id: string } }).submission.id])).rubric_version_id, id);
    });

    await t.test("locking signs the user out and protects yourself and the last administrator", async () => {
      const learner = await newUser();
      await run("INSERT INTO sessions (user_id, token, expires_at) VALUES ($1, $2, now() + interval '1 day')", [learner, randomUUID()]);
      assert.equal(await setUserStatus(pool, admin, admin, "disabled", "x"), "self");
      assert.equal(await setUserStatus(pool, admin, learner, "disabled", "Vi phạm thử"), "ok");
      assert.equal((await one("SELECT count(*)::int AS n FROM sessions WHERE user_id = $1", [learner])).n, 0);
      const email = (await one("SELECT email FROM users WHERE id = $1", [learner])).email;
      const found = await loadUsers(pool, email, 1);
      assert.deepEqual([found.total, found.users[0].status, found.users[0].lockReason], [1, "disabled", "Vi phạm thử"]);
      assert.deepEqual(Object.keys(found.users[0]).sort(), ["createdAt", "email", "id", "lockReason", "name", "role", "status", "submissions"]);
      assert.equal((await loadUsers(pool, "%", 1)).total, 0);
      assert.equal(await setUserStatus(pool, admin, learner, "active", ""), "ok");
      const other = await newUser("admin");
      await run("UPDATE users SET status = 'disabled' WHERE role = 'admin' AND id <> $1", [other]);
      assert.equal(await setUserStatus(pool, admin, other, "disabled", "x"), "last_admin");
      assert.equal(await setUserStatus(pool, admin, randomUUID(), "disabled", "x"), "not_found");
    });

    await t.test("error reports show only the excerpt, and survive essay deletion without it", async () => {
      const learner = await newUser();
      const essay = "Governments should invest in buses because they carry many people at once every day.";
      const open = (await loadPrompts(pool)).find((p) => p.available)!;
      const session = await startSession(pool, learner, { promptCode: open.id, mode: "practice", minutes: 20 });
      const sent = await submitSession(pool, learner, (session as { session: { id: string } }).session.id, { content: essay, baseVersion: 0, idempotencyKey: `key-${randomUUID()}` });
      const id = (sent as { submission: { id: string } }).submission.id;
      const result: Evaluation = {
        provider: "local-mistral", rubricVersion: "x", overall: 6, scores: { TR: 6, CC: 6, LR: 6, GRA: 6 }, summary: "s",
        findings: [{ id: "f", criterion: "TR", title: "Idea", evidence: "invest in buses", explanation: "Why?", action: "", kind: "observation", skill: "argument" }],
      };
      const grader: Grader = { provider: "local-mistral", ready: async () => null, assess: async () => result };
      assert.equal(await processNext(pool, grader, { model: "model-thu", translationModel: null, promptVersion: "p1" }, { userId: learner }), "succeeded");
      const feedback = (await loadSubmissions(pool, learner))[0].report!.evaluation.findings[0].id;
      await rateFeedback(pool, learner, feedback, { report: true, note: "Sai rồi" });
      const report = (await loadErrorReports(pool)).reports.find((r) => r.learnerNote === "Sai rồi")!;
      assert.match(report.learner, /^HV-[0-9A-F]{8}$/);
      assert.deepEqual([report.excerpt, report.status, report.model], ["invest in buses", "new", "model-thu"]);
      assert.ok(!JSON.stringify(report).includes("example.com") && !JSON.stringify(report).includes("carry many people"));
      assert.equal(await updateErrorReport(pool, admin, report.id, "acknowledged", "Đã ghi"), true);
      assert.equal((await loadErrorReports(pool)).reports.find((r) => r.id === report.id)!.adminNote, "Đã ghi");
      assert.equal(await deleteSubmission(pool, learner, id), true);
      const after = await loadErrorReports(pool);
      assert.ok(!after.reports.some((r) => r.id === report.id));
      const trace = after.removed.find((r) => r.model === "model-thu")!;
      assert.deepEqual([trace.criterion, trace.promptVersion], ["TR", "p1"]);
      const stored = await one("SELECT detail_json::text AS d, user_id FROM audit_logs WHERE action = 'error_report.removed' AND entity_id = $1", [report.id]);
      assert.ok(!stored.d.includes("buses") && !stored.d.includes("Sai") && stored.user_id === null);
    });

    await t.test("failed assessments list only technical details", async () => {
      const learner = await newUser();
      const open = (await loadPrompts(pool)).find((p) => p.available)!;
      const session = await startSession(pool, learner, { promptCode: open.id, mode: "practice", minutes: 20 });
      await submitSession(pool, learner, (session as { session: { id: string } }).session.id, { content: "secret words that must stay private for this learner today always", baseVersion: 0, idempotencyKey: `key-${randomUUID()}` });
      const grader: Grader = { provider: "local-mistral", ready: async () => null, assess: async () => { throw new Error("boom"); } };
      for (let i = 0; i < 5; i++) {
        await run("UPDATE assessment_runs SET started_at = started_at - interval '1 hour' WHERE status = 'queued' AND submission_id IN (SELECT id FROM submissions WHERE user_id = $1)", [learner]);
        await processNext(pool, grader, { model: null, translationModel: null, promptVersion: null }, { userId: learner });
      }
      const failed = (await loadErrorReports(pool)).failed.find((r) => r.errorCode === "internal")!;
      assert.ok(failed.retries > 0 && !JSON.stringify(failed).includes("secret"));
    });
  } finally {
    await client.query("ROLLBACK");
    client.release();
    await real.end();
  }
});
