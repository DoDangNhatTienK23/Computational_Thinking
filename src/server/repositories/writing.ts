import { countWords } from "../../domain/models";
import {
  EXAM_MINUTES,
  MAX_SUBMISSIONS_PER_HOUR,
  MIN_SUBMIT_WORDS,
  SAVE_GRACE_SECONDS,
  type SessionView,
  type StartInput,
  type SubmissionView,
} from "../../domain/writing";
import { queueRun } from "./assessment-queue";
import { inTransaction, type Connectable, type Queryable } from "./queryable";

/** Số bản nháp gần nhất giữ lại cho mỗi phiên. */
const KEPT_DRAFTS = 10;
const OPEN = "('active','paused','expired')";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface SessionRow {
  id: string;
  code: string;
  mode: "practice" | "exam";
  status: "active" | "paused" | "submitted" | "expired" | "abandoned";
  duration_sec: number;
  remaining: number;
  /** Đã quá giờ kể cả thời gian bù trễ mạng. */
  late: boolean;
  revision_of: string | null;
  content: string | null;
  version_no: number | null;
  saved_at: Date | null;
}

const SESSION = `SELECT s.id, p.code, s.mode, s.status, s.duration_sec, s.revision_of,
  GREATEST(0, CEIL(EXTRACT(EPOCH FROM (s.ends_at - COALESCE(s.paused_at, now())))))::int AS remaining,
  (s.paused_at IS NULL AND now() > s.ends_at + interval '${SAVE_GRACE_SECONDS} seconds') AS late,
  d.content, d.version_no, d.saved_at
  FROM writing_sessions s JOIN prompts p ON p.id = s.prompt_id
  LEFT JOIN LATERAL (SELECT content, version_no, saved_at FROM drafts
    WHERE session_id = s.id ORDER BY version_no DESC LIMIT 1) d ON true`;

/** Đóng các phiên đã hết giờ. Không cần tác vụ nền: chạy trước mỗi lần đọc hoặc ghi. */
async function expire(db: Queryable, userId: string) {
  await db.query(
    `UPDATE writing_sessions SET status = 'expired'
      WHERE user_id = $1 AND status = 'active' AND ends_at <= now()`,
    [userId],
  );
}

/** Khóa dòng người dùng để mỗi học viên chỉ có một thao tác tạo phiên tại một thời điểm. */
async function lockUser(db: Queryable, userId: string) {
  await db.query("SELECT id FROM users WHERE id = $1 FOR UPDATE", [userId]);
}

async function findSession(db: Queryable, userId: string, sessionId: string, lock = false): Promise<SessionRow | null> {
  if (!uuid.test(sessionId)) return null;
  // Khóa bằng câu lệnh riêng: câu đọc sau đó mới thấy bản nháp mà giao dịch trước vừa ghi.
  if (lock) await db.query("SELECT id FROM writing_sessions WHERE id = $1 AND user_id = $2 FOR UPDATE", [sessionId, userId]);
  const { rows } = await db.query(`${SESSION} WHERE s.id = $1 AND s.user_id = $2`, [sessionId, userId]);
  return rows[0] ?? null;
}

/** Ghi bản nháp mới, xóa các bản quá cũ và trả về thời điểm lưu. */
async function writeDraft(db: Queryable, sessionId: string, content: string, version: number): Promise<string> {
  const { rows } = await db.query(
    "INSERT INTO drafts (session_id, content, word_count, version_no) VALUES ($1, $2, $3, $4) RETURNING saved_at",
    [sessionId, content, countWords(content), version],
  );
  if (version > KEPT_DRAFTS)
    await db.query("DELETE FROM drafts WHERE session_id = $1 AND version_no <= $2", [sessionId, version - KEPT_DRAFTS]);
  return new Date(rows[0].saved_at).toISOString();
}

function view(row: SessionRow): SessionView {
  return {
    id: row.id,
    promptCode: row.code,
    mode: row.mode,
    status: row.status as SessionView["status"],
    durationSeconds: row.duration_sec,
    remainingSeconds: row.remaining,
    content: row.content ?? "",
    version: row.version_no ?? 0,
    savedAt: row.saved_at ? new Date(row.saved_at).toISOString() : null,
    revisionOf: row.revision_of,
  };
}

/** Phiên còn dang dở. Nếu dữ liệu có nhiều phiên, giữ phiên mới nhất và bỏ các phiên còn lại. */
async function openSession(db: Queryable, userId: string): Promise<SessionRow | null> {
  await expire(db, userId);
  const { rows } = await db.query(
    `${SESSION} WHERE s.user_id = $1 AND s.status IN ${OPEN} ORDER BY s.started_at DESC, s.id`,
    [userId],
  );
  if (rows.length > 1)
    await db.query("UPDATE writing_sessions SET status = 'abandoned' WHERE id = ANY($1::uuid[])", [rows.slice(1).map((row) => row.id)]);
  return rows[0] ?? null;
}

export async function loadOpenSession(db: Queryable, userId: string): Promise<SessionView | null> {
  const row = await openSession(db, userId);
  return row ? view(row) : null;
}

export type StartResult =
  | { type: "created"; session: SessionView }
  | { type: "session_open"; session: SessionView }
  | { type: "prompt_unavailable" };

export async function startSession(pool: Connectable, userId: string, input: StartInput): Promise<StartResult> {
  return inTransaction(pool, async (db): Promise<StartResult> => {
    await lockUser(db, userId);
    const prompt = (await db.query(
      `SELECT id, is_hidden, license_status FROM prompts
        WHERE code = $1 AND review_status = 'approved' ORDER BY version DESC LIMIT 1`,
      [input.promptCode],
    )).rows[0];
    if (!prompt || prompt.is_hidden || prompt.license_status === "unknown") return { type: "prompt_unavailable" };

    const open = await openSession(db, userId);
    if (open) {
      if (open.id !== input.replaceSessionId) return { type: "session_open", session: view(open) };
      await db.query("UPDATE writing_sessions SET status = 'abandoned' WHERE id = $1", [open.id]);
    }

    // Chỉ liên kết bản sửa với bài nộp của chính học viên.
    let revisionOf: string | null = null;
    if (input.revisionOf && uuid.test(input.revisionOf)) {
      const parent = await db.query("SELECT id FROM submissions WHERE id = $1 AND user_id = $2", [input.revisionOf, userId]);
      revisionOf = parent.rows[0]?.id ?? null;
    }
    const seconds = (input.mode === "exam" ? EXAM_MINUTES : input.minutes) * 60;
    const created = (await db.query(
      `INSERT INTO writing_sessions (user_id, prompt_id, mode, revision_of, duration_sec, ends_at)
       VALUES ($1, $2, $3, $4, $5::int, now() + make_interval(secs => $5::int)) RETURNING id`,
      [userId, prompt.id, input.mode, revisionOf, seconds],
    )).rows[0];
    if (input.initialContent) await writeDraft(db, created.id, input.initialContent, 1);
    // Đề chọn thẳng từ thư viện cũng được tính là đã gặp; đề vừa ghi lúc chọn ngẫu nhiên thì không ghi lại.
    await db.query(
      `INSERT INTO prompt_history (user_id, prompt_id)
       SELECT $1, $2 WHERE $2 IS DISTINCT FROM
         (SELECT prompt_id FROM prompt_history WHERE user_id = $1 ORDER BY shown_at DESC LIMIT 1)`,
      [userId, prompt.id],
    );
    return { type: "created", session: view((await findSession(db, userId, created.id))!) };
  });
}

export type ChangeResult =
  | { type: "ok"; session: SessionView | null }
  | { type: "not_found" }
  | { type: "not_allowed" };

/** Tạm dừng, tiếp tục (chỉ tự luyện) hoặc bỏ phiên. Bản nháp luôn được giữ. */
export async function changeSession(pool: Connectable, userId: string, sessionId: string, action: "pause" | "resume" | "abandon"): Promise<ChangeResult> {
  return inTransaction(pool, async (db): Promise<ChangeResult> => {
    await expire(db, userId);
    const row = await findSession(db, userId, sessionId, true);
    if (!row) return { type: "not_found" };
    if (action === "abandon") {
      if (row.status === "submitted") return { type: "not_allowed" };
      await db.query("UPDATE writing_sessions SET status = 'abandoned' WHERE id = $1", [row.id]);
      return { type: "ok", session: null };
    }
    if (row.mode === "exam") return { type: "not_allowed" };
    // Gửi lại cùng yêu cầu thì trả về trạng thái hiện tại.
    const wanted = action === "pause" ? "paused" : "active";
    if (row.status !== wanted) {
      if (row.status !== (action === "pause" ? "active" : "paused")) return { type: "not_allowed" };
      await db.query(
        action === "pause"
          ? "UPDATE writing_sessions SET status = 'paused', paused_at = now() WHERE id = $1"
          : "UPDATE writing_sessions SET status = 'active', ends_at = ends_at + (now() - paused_at), paused_at = NULL WHERE id = $1",
        [row.id],
      );
    }
    return { type: "ok", session: view((await findSession(db, userId, row.id))!) };
  });
}

export type SaveResult =
  | { type: "saved"; session: SessionView }
  | { type: "conflict"; session: SessionView }
  | { type: "closed"; status: SessionRow["status"] }
  | { type: "not_found" };

export async function saveDraft(pool: Connectable, userId: string, sessionId: string, content: string, baseVersion: number): Promise<SaveResult> {
  return inTransaction(pool, async (db): Promise<SaveResult> => {
    await expire(db, userId);
    const row = await findSession(db, userId, sessionId, true);
    if (!row) return { type: "not_found" };
    if (row.status === "submitted" || row.status === "abandoned" || row.late) return { type: "closed", status: row.status };
    const latest = view(row);
    // Nội dung đã có trên máy chủ (ví dụ gửi lại sau khi mất phản hồi) thì không tạo phiên bản mới.
    if (content === latest.content) return { type: "saved", session: latest };
    if (baseVersion !== latest.version) return { type: "conflict", session: latest };
    const savedAt = await writeDraft(db, row.id, content, latest.version + 1);
    return { type: "saved", session: { ...latest, content, version: latest.version + 1, savedAt } };
  });
}

export type SubmitResult =
  | { type: "submitted"; submission: SubmissionView }
  | { type: "already_submitted" }
  | { type: "conflict"; session: SessionView }
  | { type: "closed"; status: SessionRow["status"] }
  | { type: "too_short" }
  | { type: "rate_limited" }
  | { type: "not_found" };

async function submissionView(db: Queryable, sessionId: string, key: string): Promise<SubmissionView | null> {
  const { rows } = await db.query(
    `SELECT b.id, b.content, b.elapsed_seconds, b.submitted_at, b.parent_submission_id, s.mode, s.duration_sec, p.code
       FROM submissions b JOIN writing_sessions s ON s.id = b.session_id JOIN prompts p ON p.id = s.prompt_id
      WHERE b.session_id = $1 AND b.idempotency_key = $2`,
    [sessionId, key],
  );
  const row = rows[0];
  return row ? {
    id: row.id,
    promptCode: row.code,
    mode: row.mode,
    content: row.content,
    durationSeconds: row.duration_sec,
    elapsedSeconds: row.elapsed_seconds,
    submittedAt: new Date(row.submitted_at).toISOString(),
    revisionOf: row.parent_submission_id,
  } : null;
}

export async function submitSession(
  pool: Connectable, userId: string, sessionId: string,
  input: { content: string; baseVersion: number; idempotencyKey: string },
): Promise<SubmitResult> {
  return inTransaction(pool, async (db): Promise<SubmitResult> => {
    await lockUser(db, userId);
    await expire(db, userId);
    const row = await findSession(db, userId, sessionId, true);
    if (!row) return { type: "not_found" };
    // Cùng khóa chống trùng thì trả lại kết quả của lần đầu.
    const earlier = await submissionView(db, row.id, input.idempotencyKey);
    if (earlier) return { type: "submitted", submission: earlier };
    if (row.status === "submitted") return { type: "already_submitted" };
    if (row.status === "abandoned") return { type: "closed", status: row.status };

    const latest = view(row);
    // Quá giờ thì nội dung chốt là bản nháp đã lưu trên máy chủ, không nhận chữ gửi thêm.
    const content = row.late ? latest.content : input.content;
    if (content !== latest.content && input.baseVersion !== latest.version)
      return { type: "conflict", session: latest };
    if (countWords(content) < MIN_SUBMIT_WORDS) return { type: "too_short" };
    const recent = await db.query(
      "SELECT count(*)::int AS n FROM submissions WHERE user_id = $1 AND submitted_at > now() - interval '1 hour'",
      [userId],
    );
    if (recent.rows[0].n >= MAX_SUBMISSIONS_PER_HOUR) return { type: "rate_limited" };
    if (content !== latest.content) await writeDraft(db, row.id, content, latest.version + 1);
    await db.query(
      `INSERT INTO submissions (session_id, user_id, content, word_count, elapsed_seconds, attempt_no, parent_submission_id, idempotency_key)
       VALUES ($1, $2, $3, $4, $5, COALESCE((SELECT attempt_no + 1 FROM submissions WHERE id = $6::uuid), 1), $6::uuid, $7)`,
      [row.id, userId, content, countWords(content), row.duration_sec - row.remaining, row.revision_of, input.idempotencyKey],
    );
    await db.query("UPDATE writing_sessions SET status = 'submitted', paused_at = NULL WHERE id = $1", [row.id]);
    const submission = (await submissionView(db, row.id, input.idempotencyKey))!;
    await queueRun(db, submission.id);
    return { type: "submitted", submission };
  });
}
