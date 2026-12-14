// Lượt nộp bản ghi Speaking: nhận bản ghi, liệt kê, xem, nghe lại và xóa của chính học viên.
import { SPEAKING_MAX_PER_HOUR, SPEAKING_MAX_STORED, type SpeakingAttemptView } from "../../domain/speaking";
import { inTransaction, type Connectable, type Queryable } from "./queryable";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HISTORY_LIMIT = 50;
const COLUMNS = `id, prompt_code, part, status, audio_seconds, transcript, overall_band, result_json, error_code, created_at`;

export interface NewAttempt {
  promptCode: string;
  part: number;
  idempotencyKey: string;
  mime: string;
  seconds: number;
  data: Buffer;
}

export type CreateResult =
  | { type: "created"; attempt: SpeakingAttemptView }
  | { type: "existing"; attempt: SpeakingAttemptView }
  | { type: "rate_limited" }
  | { type: "storage_full" };

function view(row: Record<string, unknown>): SpeakingAttemptView {
  return {
    id: row.id as string,
    promptCode: row.prompt_code as string,
    part: row.part as number,
    status: row.status as SpeakingAttemptView["status"],
    audioSeconds: Number(row.audio_seconds),
    transcript: (row.transcript as string | null) ?? null,
    overallBand: row.overall_band === null || row.overall_band === undefined ? null : Number(row.overall_band),
    result: row.result_json ?? null,
    errorCode: row.status === "failed" ? ((row.error_code as string | null) ?? "failed") : null,
    createdAt: new Date(row.created_at as string).toISOString(),
  };
}

/**
 * Lưu bản ghi và xếp vào hàng chờ chấm. Gửi lại cùng khóa (idempotencyKey) trả lại lượt cũ, không tạo thêm.
 * Khóa theo học viên để hai lượt nộp cùng lúc của một người không vượt giới hạn.
 */
export async function createAttempt(pool: Connectable, userId: string, input: NewAttempt): Promise<CreateResult> {
  return inTransaction(pool, async (db) => {
    await db.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`speaking:${userId}`]);
    const existing = await db.query(`SELECT ${COLUMNS} FROM speaking_attempts WHERE user_id = $1 AND idempotency_key = $2`, [userId, input.idempotencyKey]);
    if (existing.rows[0]) return { type: "existing", attempt: view(existing.rows[0]) };
    const { rows: counts } = await db.query(
      `SELECT count(*) FILTER (WHERE created_at > now() - interval '1 hour')::int AS recent, count(*)::int AS stored
         FROM speaking_attempts WHERE user_id = $1`,
      [userId],
    );
    if (counts[0].recent >= SPEAKING_MAX_PER_HOUR) return { type: "rate_limited" };
    if (counts[0].stored >= SPEAKING_MAX_STORED) return { type: "storage_full" };
    const { rows } = await db.query(
      `INSERT INTO speaking_attempts (user_id, prompt_code, part, idempotency_key, audio_mime, audio_bytes, audio_seconds)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING ${COLUMNS}`,
      [userId, input.promptCode, input.part, input.idempotencyKey, input.mime, input.data.length, input.seconds],
    );
    await db.query("INSERT INTO speaking_audio (attempt_id, data) VALUES ($1, $2)", [rows[0].id, input.data]);
    return { type: "created", attempt: view(rows[0]) };
  });
}

/** Tóm tắt các lượt nộp của học viên. Kết quả căn chỉnh chỉ tải theo từng bản ghi. */
export async function listAttempts(db: Queryable, userId: string): Promise<SpeakingAttemptView[]> {
  const { rows } = await db.query(
    `SELECT id, prompt_code, part, status, audio_seconds, transcript, overall_band, error_code, created_at,
            result_json - 'pronunciationDetail' - 'segments' - 'transcript' AS result_json
       FROM speaking_attempts WHERE user_id = $1 ORDER BY created_at DESC, id LIMIT ${HISTORY_LIMIT}`,
    [userId],
  );
  return rows.map(view);
}

export async function viewAttempt(db: Queryable, userId: string, id: string): Promise<SpeakingAttemptView | null> {
  if (!uuid.test(id)) return null;
  const { rows } = await db.query(`SELECT ${COLUMNS} FROM speaking_attempts WHERE id = $1 AND user_id = $2`, [id, userId]);
  return rows[0] ? view(rows[0]) : null;
}

/** Âm thanh để nghe lại; chỉ chủ bản ghi lấy được. */
export async function loadAudio(db: Queryable, userId: string, id: string): Promise<{ mime: string; data: Buffer } | null> {
  if (!uuid.test(id)) return null;
  const { rows } = await db.query(
    `SELECT a.audio_mime AS mime, d.data FROM speaking_attempts a JOIN speaking_audio d ON d.attempt_id = a.id
      WHERE a.id = $1 AND a.user_id = $2`,
    [id, userId],
  );
  return rows[0] ? { mime: rows[0].mime, data: rows[0].data } : null;
}

export async function deleteAttempt(db: Queryable, userId: string, id: string): Promise<boolean> {
  if (!uuid.test(id)) return false;
  const { rowCount } = await db.query("DELETE FROM speaking_attempts WHERE id = $1 AND user_id = $2", [id, userId]);
  return (rowCount ?? 0) > 0;
}

// ---- Hàng chờ chấm, dùng bởi worker/speaking.ts ----

export const MAX_RETRIES = 3;
export const RETRY_DELAY_SECONDS = 30;
export const STALE_SECONDS = 600;

export interface ClaimedAttempt { id: string; promptCode: string; retryCount: number; mime: string; data: Buffer }

/** Đưa lượt chấm bị bỏ dở (worker dừng giữa chừng) về hàng chờ, hoặc đánh lỗi khi đã hết số lần thử. */
export async function requeueStaleAttempts(db: Queryable) {
  await db.query(
    `UPDATE speaking_attempts SET
        status = CASE WHEN retry_count >= $1 THEN 'failed' ELSE 'queued' END,
        error_code = CASE WHEN retry_count >= $1 THEN 'timeout' END,
        finished_at = CASE WHEN retry_count >= $1 THEN now() END,
        retry_count = LEAST(retry_count + 1, $1)
      WHERE status = 'running' AND started_at < now() - make_interval(secs => $2::int)`,
    [MAX_RETRIES, STALE_SECONDS],
  );
}

/** Lấy lượt chờ cũ nhất kèm âm thanh. SKIP LOCKED để hai worker không chấm trùng. */
export async function claimAttempt(pool: Connectable): Promise<ClaimedAttempt | null> {
  return inTransaction(pool, async (db) => {
    const { rows } = await db.query(
      `SELECT a.id, a.prompt_code, a.retry_count, a.audio_mime, d.data
         FROM speaking_attempts a JOIN speaking_audio d ON d.attempt_id = a.id
        WHERE a.status = 'queued'
          AND (a.started_at IS NULL OR a.started_at <= now() - make_interval(secs => a.retry_count * $1::int))
        ORDER BY a.created_at, a.id LIMIT 1
        FOR UPDATE OF a SKIP LOCKED`,
      [RETRY_DELAY_SECONDS],
    );
    const row = rows[0];
    if (!row) return null;
    await db.query("UPDATE speaking_attempts SET status = 'running', started_at = now() WHERE id = $1", [row.id]);
    return { id: row.id, promptCode: row.prompt_code, retryCount: row.retry_count, mime: row.audio_mime, data: row.data };
  });
}

/** Điều kiện "lượt chấm vẫn thuộc về lần nhận việc này". */
const OWNED = "id = $1 AND status = 'running' AND retry_count = $2";

/** Lưu bản chép lời và kết quả. Trả false nếu học viên đã xóa bản ghi hoặc lượt đã giao lại. */
export async function completeAttempt(
  db: Queryable, run: ClaimedAttempt, output: { transcript: string; result: unknown; model: string; latencyMs: number; overallBand?: number | null },
): Promise<boolean> {
  const { rowCount } = await db.query(
    `UPDATE speaking_attempts SET status = 'succeeded', finished_at = now(), error_code = NULL,
        transcript = $3, result_json = $4::jsonb, model = $5, latency_ms = $6, overall_band = $7 WHERE ${OWNED}`,
    [run.id, run.retryCount, output.transcript, JSON.stringify(output.result), output.model, output.latencyMs, output.overallBand ?? null],
  );
  return (rowCount ?? 0) > 0;
}

export async function failAttempt(
  db: Queryable, run: ClaimedAttempt, errorCode: string, transient: boolean, latencyMs: number,
): Promise<"retry" | "failed"> {
  const retry = transient && run.retryCount < MAX_RETRIES;
  await db.query(
    `UPDATE speaking_attempts SET status = $3, error_code = $4, retry_count = $5, latency_ms = $6,
        finished_at = CASE WHEN $3 = 'failed' THEN now() END WHERE ${OWNED}`,
    [run.id, run.retryCount, retry ? "queued" : "failed", errorCode, retry ? run.retryCount + 1 : run.retryCount, latencyMs],
  );
  return retry ? "retry" : "failed";
}

/** Trả lượt đang giữ về hàng chờ, không tính là một lần thử (worker dừng, hoặc dịch vụ đang bận). */
export async function releaseAttempt(db: Queryable, run: ClaimedAttempt) {
  await db.query(`UPDATE speaking_attempts SET status = 'queued', started_at = NULL WHERE ${OWNED}`, [run.id, run.retryCount]);
}
