// Rubric, người dùng và báo lỗi chấm (UC-ADM-04, 05, 06).
import {
  USERS_PER_PAGE,
  type AdminRubric, type AdminUserPage, type ErrorReports, type ReportStatus, type RubricInput,
} from "../../domain/admin";
import { writeAudit } from "./audit";
import { inTransaction, type Connectable, type Queryable } from "./queryable";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const iso = (value: Date) => new Date(value).toISOString();
const LIST_LIMIT = 200;

export async function loadRubrics(db: Queryable): Promise<AdminRubric[]> {
  const { rows } = await db.query(
    `SELECT r.*, u.display_name AS creator, (SELECT count(*)::int FROM assessment_runs a WHERE a.rubric_version_id = r.id) AS runs
       FROM rubric_versions r LEFT JOIN users u ON u.id = r.created_by ORDER BY r.created_at DESC, r.name`,
  );
  return rows.map((row) => ({
    id: row.id, name: row.name, sourceNote: row.source_note ?? "", active: row.is_active, config: row.config_json,
    runs: row.runs, createdAt: iso(row.created_at), creator: row.creator,
  }));
}

/** Phiên bản mới luôn ở trạng thái chưa kích hoạt. Trả null khi trùng tên. */
export async function createRubric(pool: Connectable, adminId: string, input: RubricInput): Promise<string | null> {
  return inTransaction(pool, async (db) => {
    await db.query("SELECT pg_advisory_xact_lock(hashtext('bandcraft.rubric'))");
    if ((await db.query("SELECT 1 FROM rubric_versions WHERE lower(name) = lower($1)", [input.name])).rows[0]) return null;
    const { rows } = await db.query(
      "INSERT INTO rubric_versions (name, source_note, config_json, created_by) VALUES ($1, $2, $3::jsonb, $4) RETURNING id",
      [input.name, input.sourceNote, JSON.stringify(input.config), adminId],
    );
    await writeAudit(db, adminId, "rubric_version.created", "rubric_versions", rows[0].id);
    return rows[0].id as string;
  });
}

/** Chỉ một phiên bản đang dùng. Lượt chấm đã tạo giữ phiên bản đã gán. */
export async function activateRubric(pool: Connectable, adminId: string, rubricId: string): Promise<boolean> {
  if (!uuid.test(rubricId)) return false;
  return inTransaction(pool, async (db) => {
    await db.query("SELECT pg_advisory_xact_lock(hashtext('bandcraft.rubric'))");
    const found = (await db.query("SELECT is_active FROM rubric_versions WHERE id = $1 FOR UPDATE", [rubricId])).rows[0];
    if (!found) return false;
    if (found.is_active) return true;
    await db.query("UPDATE rubric_versions SET is_active = false WHERE is_active");
    await db.query("UPDATE rubric_versions SET is_active = true WHERE id = $1", [rubricId]);
    await writeAudit(db, adminId, "rubric_version.activated", "rubric_versions", rubricId);
    return true;
  });
}

/** Danh sách tài khoản: chỉ thông tin tài khoản và số lượng bài, không có nội dung bài viết. */
export async function loadUsers(db: Queryable, search: string, page: number): Promise<AdminUserPage> {
  const pattern = `%${search.trim().replace(/[\\%_]/g, "\\$&")}%`;
  const where = "(u.email ILIKE $1 OR u.display_name ILIKE $1)";
  const total = (await db.query(`SELECT count(*)::int AS n FROM users u WHERE ${where}`, [pattern])).rows[0].n;
  const current = Math.min(Math.max(1, page), Math.max(1, Math.ceil(total / USERS_PER_PAGE)));
  const [users, deleted] = await Promise.all([
    db.query(
      `SELECT u.id, u.email, u.display_name, u.role, u.status, u.created_at,
          (SELECT count(*)::int FROM submissions s WHERE s.user_id = u.id) AS submissions,
          CASE WHEN u.status = 'disabled' THEN (SELECT detail_json ->> 'reason' FROM audit_logs a
             WHERE a.entity = 'users' AND a.entity_id = u.id AND a.action = 'user.disabled' ORDER BY a.created_at DESC LIMIT 1) END AS reason
         FROM users u WHERE ${where} ORDER BY u.created_at, u.id LIMIT ${USERS_PER_PAGE} OFFSET $2`,
      [pattern, (current - 1) * USERS_PER_PAGE],
    ),
    db.query("SELECT entity_id, created_at FROM audit_logs WHERE action = 'user.deleted' ORDER BY created_at DESC LIMIT 20"),
  ]);
  return {
    total,
    page: current,
    users: users.rows.map((row) => ({
      id: row.id, email: row.email, name: row.display_name, role: row.role, status: row.status,
      createdAt: iso(row.created_at), submissions: row.submissions, lockReason: row.reason,
    })),
    deleted: deleted.rows.map((row) => ({ id: row.entity_id, at: iso(row.created_at) })),
  };
}

export type StatusResult = "ok" | "not_found" | "self" | "last_admin" | "deleted";

export async function setUserStatus(
  pool: Connectable, adminId: string, userId: string, status: "active" | "disabled", reason: string,
): Promise<StatusResult> {
  if (!uuid.test(userId)) return "not_found";
  return inTransaction(pool, async (db): Promise<StatusResult> => {
    // Khóa các tài khoản quản trị để hai thao tác cùng lúc không khóa hết quản trị viên.
    const admins = await db.query("SELECT id, status FROM users WHERE role = 'admin' ORDER BY id FOR UPDATE");
    const target = (await db.query("SELECT role, status FROM users WHERE id = $1 FOR UPDATE", [userId])).rows[0];
    if (!target) return "not_found";
    if (target.status === "deleted") return "deleted";
    if (status === "disabled") {
      if (userId === adminId) return "self";
      if (target.role === "admin" && !admins.rows.some((row) => row.id !== userId && row.status === "active")) return "last_admin";
    }
    if (target.status === status) return "ok";
    await db.query("UPDATE users SET status = $2, updated_at = now() WHERE id = $1", [userId, status]);
    // Đăng xuất mọi thiết bị của tài khoản bị khóa.
    if (status === "disabled") await db.query("DELETE FROM sessions WHERE user_id = $1", [userId]);
    await writeAudit(db, adminId, status === "disabled" ? "user.disabled" : "user.enabled", "users", userId,
      reason ? { reason } : undefined);
    return "ok";
  });
}

/** Báo lỗi chấm kèm đoạn trích liên quan; người học chỉ hiện bằng mã ẩn danh. */
export async function loadErrorReports(db: Queryable): Promise<ErrorReports> {
  const [reports, removed, failed] = await Promise.all([
    db.query(
      `SELECT g.id, 'HV-' || upper(substr(md5(g.user_id::text), 1, 8)) AS learner, g.created_at, g.note, g.admin_status, g.admin_note,
          f.criterion, f.title, f.comment, f.evidence_text, r.provider, r.model, r.prompt_version, v.name AS rubric
         FROM feedback_ratings g
         JOIN feedback_items f ON f.id = g.feedback_item_id
         JOIN assessment_runs r ON r.id = f.run_id
         JOIN rubric_versions v ON v.id = r.rubric_version_id
        WHERE g.is_error_report ORDER BY g.created_at DESC, g.id LIMIT ${LIST_LIMIT}`,
    ),
    db.query(
      `SELECT id, created_at, detail_json AS d FROM audit_logs WHERE action = 'error_report.removed'
        ORDER BY created_at DESC LIMIT ${LIST_LIMIT}`,
    ),
    db.query(
      `SELECT r.id, COALESCE(r.finished_at, r.created_at) AS at, r.error_code, r.retry_count, r.latency_ms, r.provider, r.model, v.name AS rubric
         FROM assessment_runs r JOIN rubric_versions v ON v.id = r.rubric_version_id
        WHERE r.status = 'failed' ORDER BY at DESC LIMIT ${LIST_LIMIT}`,
    ),
  ]);
  return {
    reports: reports.rows.map((row) => ({
      id: row.id, learner: row.learner, reportedAt: iso(row.created_at), criterion: row.criterion, title: row.title,
      comment: row.comment, excerpt: row.evidence_text ?? "", learnerNote: row.note ?? "", rubric: row.rubric, provider: row.provider,
      model: row.model, promptVersion: row.prompt_version, status: row.admin_status ?? "new", adminNote: row.admin_note ?? "",
    })),
    removed: removed.rows.map((row) => ({
      id: row.id, at: iso(row.created_at), criterion: row.d?.criterion ?? "", rubric: row.d?.rubric ?? "",
      provider: row.d?.provider ?? "", model: row.d?.model ?? null, promptVersion: row.d?.promptVersion ?? null,
    })),
    failed: failed.rows.map((row) => ({
      id: row.id, at: iso(row.at), errorCode: row.error_code, retries: row.retry_count, latencyMs: row.latency_ms,
      rubric: row.rubric, provider: row.provider, model: row.model,
    })),
  };
}

export async function updateErrorReport(pool: Connectable, adminId: string, reportId: string, status: ReportStatus, note: string): Promise<boolean> {
  if (!uuid.test(reportId)) return false;
  return inTransaction(pool, async (db) => {
    const { rows } = await db.query(
      `UPDATE feedback_ratings SET admin_status = $2, admin_note = NULLIF($3, ''), handled_by = $4
        WHERE id = $1 AND is_error_report RETURNING id`,
      [reportId, status, note, adminId],
    );
    if (!rows[0]) return false;
    await writeAudit(db, adminId, "feedback_rating.reviewed", "feedback_ratings", reportId, { admin_status: status });
    return true;
  });
}
