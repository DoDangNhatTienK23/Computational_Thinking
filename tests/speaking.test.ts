import test from "node:test";
import assert from "node:assert/strict";
import { baseMime, uploadProblem } from "../src/domain/speaking";
import { speakingPrompt, speakingPrompts } from "../src/data/speaking-prompts";
import { createAttempt, deleteAttempt, loadAudio, viewAttempt } from "../src/server/repositories/speaking";
import type { Connectable, Queryable } from "../src/server/repositories/queryable";

const good = { mime: "audio/webm;codecs=opus", bytes: 500_000, seconds: 90, part: 2 };

test("upload checks accept a normal Part 2 recording and drop codec parameters", () => {
  assert.equal(uploadProblem(good), null);
  assert.equal(baseMime("audio/webm;codecs=opus"), "audio/webm");
});

test("upload checks reject wrong type, empty, heavy, short, long and other parts", () => {
  assert.equal(uploadProblem({ ...good, mime: "video/mp4" }), "mime");
  assert.equal(uploadProblem({ ...good, mime: "" }), "mime");
  assert.equal(uploadProblem({ ...good, bytes: 0 }), "empty");
  assert.equal(uploadProblem({ ...good, bytes: 5 * 1024 * 1024 }), "size");
  assert.equal(uploadProblem({ ...good, seconds: 2 }), "short");
  assert.equal(uploadProblem({ ...good, seconds: Number.NaN }), "short");
  assert.equal(uploadProblem({ ...good, seconds: 300 }), "long");
  assert.equal(uploadProblem({ ...good, part: 1 }), "part");
});

test("speaking prompts have unique codes and the lookup finds them", () => {
  const codes = speakingPrompts.map((item) => item.code);
  assert.equal(new Set(codes).size, codes.length);
  assert.ok(speakingPrompts.every((item) => item.points.length >= 3 && item.source));
  assert.equal(speakingPrompt(codes[0])?.code, codes[0]);
  assert.equal(speakingPrompt("missing"), undefined);
});

function fakePool(answer: (sql: string, params: unknown[]) => { rows: object[]; rowCount?: number }) {
  const calls: { sql: string; params: unknown[] }[] = [];
  const client = {
    query: async (sql: string, params: unknown[] = []) => { calls.push({ sql, params }); return answer(sql, params); },
    release: () => undefined,
  };
  return { pool: { connect: async () => client } as unknown as Connectable, calls };
}

const input = { promptCode: "sp2-place-relax", part: 2, idempotencyKey: "key-12345678", mime: "audio/webm", seconds: 60, data: Buffer.from("abc") };
const row = { id: "11111111-1111-4111-8111-111111111111", prompt_code: "sp2-place-relax", part: 2, status: "queued", audio_seconds: "60.0", transcript: null, overall_band: null, result_json: null, error_code: null, created_at: "2026-12-10T00:00:00Z" };

test("a new recording is stored with its audio and queued", async () => {
  const { pool, calls } = fakePool((sql) => {
    if (sql.includes("count(*)")) return { rows: [{ recent: 0, stored: 0 }] };
    if (sql.includes("INSERT INTO speaking_attempts")) return { rows: [row] };
    return { rows: [] };
  });
  const result = await createAttempt(pool, "u1", input);
  assert.equal(result.type, "created");
  assert.ok(calls.some((call) => call.sql.includes("INSERT INTO speaking_audio")));
  assert.equal(calls.at(-1)?.sql, "COMMIT");
});

test("sending the same key again returns the earlier attempt without inserting", async () => {
  const { pool, calls } = fakePool((sql) => (sql.includes("idempotency_key = $2") ? { rows: [row] } : { rows: [] }));
  const result = await createAttempt(pool, "u1", input);
  assert.equal(result.type, "existing");
  assert.ok(!calls.some((call) => call.sql.includes("INSERT")));
});

test("the hourly limit and the storage limit stop new recordings", async () => {
  for (const [counts, expected] of [[{ recent: 10, stored: 10 }, "rate_limited"], [{ recent: 0, stored: 50 }, "storage_full"]] as const) {
    const { pool, calls } = fakePool((sql) => (sql.includes("count(*)") ? { rows: [counts] } : { rows: [] }));
    assert.equal((await createAttempt(pool, "u1", input)).type, expected);
    assert.ok(!calls.some((call) => call.sql.includes("INSERT")));
  }
});

test("reading, hearing and deleting need a valid id and belong to the owner", async () => {
  const asked: unknown[][] = [];
  const db = { query: async (_sql: string, params: unknown[]) => { asked.push(params); return { rows: [], rowCount: 0 }; } } as unknown as Queryable;
  assert.equal(await viewAttempt(db, "u1", "not-a-uuid"), null);
  assert.equal(await loadAudio(db, "u1", "../etc"), null);
  assert.equal(await deleteAttempt(db, "u1", "x"), false);
  assert.equal(asked.length, 0);
  assert.equal(await viewAttempt(db, "u1", row.id), null);
  assert.deepEqual(asked[0], [row.id, "u1"]);
});

// Chạy trên cơ sở dữ liệu thật khi có TEST_DATABASE_URL; cần đã chạy migration 001_speaking_attempts.sql.
const url = process.env.TEST_DATABASE_URL;

test("deleting an account removes its recordings, audio and transcripts", { skip: !url && "đặt TEST_DATABASE_URL để chạy" }, async () => {
  const { Pool } = await import("pg");
  const { randomUUID } = await import("node:crypto");
  const { deleteAccountData } = await import("../src/server/repositories/account");
  const pool = new Pool({ connectionString: url });
  const email = `bc-test-${randomUUID()}@example.com`;
  try {
    const user: string = (await pool.query("INSERT INTO users (email, display_name, target_band) VALUES ($1, 'Test speaking', 7) RETURNING id", [email])).rows[0].id;
    const created = await createAttempt(pool, user, {
      promptCode: speakingPrompts[0].code, part: 2, idempotencyKey: `key-${randomUUID()}`,
      mime: "audio/webm", seconds: 60, data: Buffer.from("fake audio"),
    });
    assert.equal(created.type, "created");
    const id = (created as Extract<typeof created, { type: "created" }>).attempt.id;
    await pool.query("UPDATE speaking_attempts SET transcript = 'secret words' WHERE id = $1", [id]);
    assert.equal(await deleteAccountData(pool, user), true);
    assert.equal((await pool.query("SELECT count(*)::int AS n FROM speaking_attempts WHERE user_id = $1", [user])).rows[0].n, 0);
    assert.equal((await pool.query("SELECT count(*)::int AS n FROM speaking_audio WHERE attempt_id = $1", [id])).rows[0].n, 0);
    await pool.query("DELETE FROM audit_logs WHERE entity_id = $1", [user]);
  } finally {
    await pool.query("DELETE FROM users WHERE email = $1", [email]);
    await pool.end();
  }
});
