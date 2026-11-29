import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { chooseCandidate, pickPrompt, recentCount } from "../src/server/repositories/prompt-pick";
import { changeSession, loadOpenSession, saveDraft, startSession, submitSession } from "../src/server/repositories/writing";
import { MAX_SUBMISSIONS_PER_HOUR } from "../src/domain/writing";

const candidates = [
  { id: "1", code: "a", weight: 1 },
  { id: "2", code: "b", weight: 3 },
  { id: "3", code: "c", weight: 1 },
];

test("random prompts follow weights and skip recently seen ones", () => {
  assert.equal(chooseCandidate([], []), null);
  assert.equal(chooseCandidate(candidates, [], () => 0)?.candidate.code, "a");
  assert.equal(chooseCandidate(candidates, [], () => 0.5)?.candidate.code, "b");
  assert.equal(chooseCandidate(candidates, [], () => 0.99)?.candidate.code, "c");
  assert.deepEqual(chooseCandidate(candidates, ["b", "a"], () => 0)?.candidate.code, "c");
});

test("when every prompt is recent the least recently seen one is offered again", () => {
  const picked = chooseCandidate(candidates, ["b", "c", "a"]);
  assert.deepEqual([picked?.candidate.code, picked?.repeated], ["a", true]);
});

test("the number of avoided prompts is configurable", () => {
  assert.deepEqual([recentCount(undefined), recentCount(""), recentCount("0"), recentCount("8"), recentCount("-1")], [5, 5, 0, 8, 5]);
});

// Chạy trên cơ sở dữ liệu thật khi có TEST_DATABASE_URL. Chỉ tạo tài khoản tạm rồi xóa.
const url = process.env.TEST_DATABASE_URL;

test("writing sessions on a real database", { skip: !url && "đặt TEST_DATABASE_URL để chạy" }, async (t) => {
  const pool = new Pool({ connectionString: url });
  const users: string[] = [];
  const newUser = async () => {
    const { rows } = await pool.query(
      "INSERT INTO users (email, display_name) VALUES ($1, 'Test writing') RETURNING id",
      [`bc-test-${randomUUID()}@example.com`],
    );
    users.push(rows[0].id);
    return rows[0].id as string;
  };
  const codes: string[] = (await pool.query(
    "SELECT DISTINCT code FROM prompts WHERE review_status = 'approved' AND NOT is_hidden AND license_status <> 'unknown' ORDER BY code",
  )).rows.map((row) => row.code);
  const start = async (userId: string, extra: object = {}) => {
    const result = await startSession(pool, userId, { promptCode: codes[0], mode: "practice", minutes: 20, ...extra });
    assert.equal(result.type, "created");
    return (result as Extract<typeof result, { type: "created" }>).session;
  };
  const shift = (sessionId: string, seconds: number) =>
    pool.query("UPDATE writing_sessions SET ends_at = now() + make_interval(secs => $2) WHERE id = $1", [sessionId, seconds]);
  const essay = "one two three four five six seven eight nine ten eleven";
  const key = () => `key-${randomUUID()}`;

  try {
    await t.test("a learner has at most one open session", async () => {
      const user = await newUser();
      const first = await start(user);
      assert.deepEqual([first.status, first.version, first.remainingSeconds, first.content], ["active", 0, 1200, ""]);
      const again = await startSession(pool, user, { promptCode: codes[1], mode: "practice", minutes: 40 });
      assert.equal(again.type, "session_open");
      const parallel = await Promise.all([1, 2, 3].map(() =>
        startSession(pool, user, { promptCode: codes[1], mode: "practice", minutes: 40, replaceSessionId: first.id })));
      assert.deepEqual(parallel.map((item) => item.type).sort(), ["created", "session_open", "session_open"]);
      assert.equal((await loadOpenSession(pool, user))?.promptCode, codes[1]);
      const missing = await startSession(pool, user, { promptCode: "khong-co", mode: "practice", minutes: 40 });
      assert.equal(missing.type, "prompt_unavailable");
    });

    await t.test("exam sessions are 40 minutes and cannot pause", async () => {
      const user = await newUser();
      const session = await start(user, { mode: "exam" });
      assert.equal(session.durationSeconds, 2400);
      assert.equal((await changeSession(pool, user, session.id, "pause")).type, "not_allowed");
    });

    await t.test("pausing keeps the remaining time", async () => {
      const user = await newUser();
      const session = await start(user);
      await shift(session.id, 600);
      const paused = await changeSession(pool, user, session.id, "pause");
      assert.equal(paused.type === "ok" && paused.session?.status, "paused");
      await pool.query("UPDATE writing_sessions SET paused_at = paused_at - interval '5 minutes', ends_at = ends_at - interval '5 minutes' WHERE id = $1", [session.id]);
      const resumed = await changeSession(pool, user, session.id, "resume");
      assert.ok(resumed.type === "ok" && resumed.session && resumed.session.remainingSeconds >= 598 && resumed.session.remainingSeconds <= 600);
      assert.equal((await changeSession(pool, user, session.id, "resume")).type, "ok");
    });

    await t.test("drafts are versioned, conflicts are detected and other users are refused", async () => {
      const user = await newUser();
      const stranger = await newUser();
      const session = await start(user);
      const saved = await saveDraft(pool, user, session.id, "first", 0);
      assert.equal(saved.type === "saved" && saved.session.version, 1);
      const retried = await saveDraft(pool, user, session.id, "first", 0);
      assert.equal(retried.type === "saved" && retried.session.version, 1);
      const stale = await saveDraft(pool, user, session.id, "from another device", 0);
      assert.equal(stale.type === "conflict" && stale.session.content, "first");
      for (let version = 1; version <= 14; version++) await saveDraft(pool, user, session.id, `text ${version}`, version);
      const kept = await pool.query("SELECT count(*)::int n, max(version_no)::int top FROM drafts WHERE session_id = $1", [session.id]);
      assert.deepEqual(kept.rows[0], { n: 10, top: 15 });
      const racing = await Promise.all(["tab one", "tab two", "tab three"].map((text) => saveDraft(pool, user, session.id, text, 15)));
      assert.deepEqual(racing.map((item) => item.type).sort(), ["conflict", "conflict", "saved"]);
      assert.equal((await saveDraft(pool, stranger, session.id, "intrude", 16)).type, "not_found");
      assert.equal((await changeSession(pool, stranger, session.id, "abandon")).type, "not_found");
      assert.equal((await submitSession(pool, stranger, session.id, { content: essay, baseVersion: 16, idempotencyKey: key() })).type, "not_found");
      assert.equal((await saveDraft(pool, user, "not-a-uuid", "x", 0)).type, "not_found");
    });

    await t.test("submitting twice creates one immutable submission", async () => {
      const user = await newUser();
      const session = await start(user);
      const short = await submitSession(pool, user, session.id, { content: "too short", baseVersion: 0, idempotencyKey: key() });
      assert.equal(short.type, "too_short");
      const input = { content: essay, baseVersion: 0, idempotencyKey: key() };
      const results = await Promise.all([1, 2, 3].map(() => submitSession(pool, user, session.id, input)));
      assert.ok(results.every((item) => item.type === "submitted"));
      assert.equal(new Set(results.map((item) => item.type === "submitted" && item.submission.id)).size, 1);
      assert.equal((await submitSession(pool, user, session.id, { ...input, idempotencyKey: key() })).type, "already_submitted");
      assert.equal((await saveDraft(pool, user, session.id, "late edit", 1)).type, "closed");
      assert.equal(await loadOpenSession(pool, user), null);
      const id = results[0].type === "submitted" ? results[0].submission.id : "";
      await assert.rejects(pool.query("UPDATE submissions SET content = 'changed' WHERE id = $1", [id]), /bất biến/);

      const revision = await start(user, { revisionOf: id, initialContent: essay });
      assert.deepEqual([revision.revisionOf, revision.content, revision.version], [id, essay, 1]);
      const second = await submitSession(pool, user, revision.id, { content: essay, baseVersion: 1, idempotencyKey: key() });
      assert.equal(second.type, "submitted");
      const attempts = await pool.query("SELECT attempt_no, parent_submission_id FROM submissions WHERE session_id = $1", [revision.id]);
      assert.deepEqual(attempts.rows[0], { attempt_no: 2, parent_submission_id: id });
      const other = await newUser();
      assert.equal((await start(other, { revisionOf: id })).revisionOf, null);
    });

    await t.test("after time is up the server keeps its own last draft", async () => {
      const user = await newUser();
      const session = await start(user);
      await saveDraft(pool, user, session.id, essay, 0);
      await shift(session.id, -5);
      const inGrace = await saveDraft(pool, user, session.id, `${essay} twelve`, 1);
      assert.equal(inGrace.type === "saved" && inGrace.session.status, "expired");
      await shift(session.id, -120);
      assert.equal((await saveDraft(pool, user, session.id, "far too late", 2)).type, "closed");
      const open = await loadOpenSession(pool, user);
      assert.deepEqual([open?.status, open?.remainingSeconds], ["expired", 0]);
      const result = await submitSession(pool, user, session.id, { content: `${essay} added after the deadline`, baseVersion: 2, idempotencyKey: key() });
      assert.equal(result.type === "submitted" && result.submission.content, `${essay} twelve`);
      assert.equal(result.type === "submitted" && result.submission.elapsedSeconds, 1200);
    });

    await t.test("abandoning keeps the draft", async () => {
      const user = await newUser();
      const session = await start(user);
      await saveDraft(pool, user, session.id, "keep me", 0);
      assert.equal((await changeSession(pool, user, session.id, "abandon")).type, "ok");
      assert.equal(await loadOpenSession(pool, user), null);
      assert.equal((await pool.query("SELECT content FROM drafts WHERE session_id = $1", [session.id])).rows[0].content, "keep me");
      assert.equal((await submitSession(pool, user, session.id, { content: essay, baseVersion: 1, idempotencyKey: key() })).type, "closed");
    });

    await t.test("submissions are rate limited per hour", async () => {
      const user = await newUser();
      for (let i = 0; i <= MAX_SUBMISSIONS_PER_HOUR; i++) {
        const session = await start(user);
        const result = await submitSession(pool, user, session.id, { content: essay, baseVersion: 0, idempotencyKey: key() });
        assert.equal(result.type, i < MAX_SUBMISSIONS_PER_HOUR ? "submitted" : "rate_limited");
      }
    });

    await t.test("random picking records history and avoids recent prompts", async () => {
      const user = await newUser();
      const pool3 = codes.slice(0, 3);
      const seen: string[] = [];
      for (let i = 0; i < 3; i++) seen.push((await pickPrompt(pool, user, pool3, 2))!.code);
      assert.equal(new Set(seen.slice(0, 3)).size, 3);
      assert.equal((await pickPrompt(pool, user, [seen[2]], 2))?.repeated, true);
      assert.equal(await pickPrompt(pool, user, ["khong-co"]), null);
      assert.equal((await pool.query("SELECT count(*)::int n FROM prompt_history WHERE user_id = $1", [user])).rows[0].n, 4);
    });
  } finally {
    await pool.query("DELETE FROM users WHERE id = ANY($1::uuid[])", [users]);
    await pool.end();
  }
});
