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

/** Các lượt nộp của học viên, mới nhất trước. Không kèm dữ liệu âm thanh. */
export async function listAttempts(db: Queryable, userId: string): Promise<SpeakingAttemptView[]> {
  const { rows } = await db.query(
    `SELECT ${COLUMNS} FROM speaking_attempts WHERE user_id = $1 ORDER BY created_at DESC, id LIMIT ${HISTORY_LIMIT}`,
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
