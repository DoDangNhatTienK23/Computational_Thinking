// Lịch sử bài nộp, báo cáo, chấm lại, đánh giá nhận xét và xóa bài của học viên.
import { MAX_RUNS_PER_SUBMISSION, UNGRADABLE_INPUT, type FeedbackRating, type RatingInput, type SubmissionRecord } from "../../domain/submissions";
import { toEvaluation, type FeedbackRow, type ScoreRow } from "../grading/records";
import { queueRun } from "./assessment-queue";
import { keepErrorReportTrace, writeAudit } from "./audit";
import { lockLearner, refreshSkillStates } from "./practice";
import { inTransaction, type Connectable, type Queryable } from "./queryable";

const HISTORY_LIMIT = 100;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function groupBy<T extends { run_id: string }>(rows: T[]) {
  const groups = new Map<string, T[]>();
  for (const row of rows) groups.set(row.run_id, [...(groups.get(row.run_id) ?? []), row]);
  return groups;
}

/**
 * Bài nộp của học viên, mới nhất trước. Bài có báo cáo hiển thị lượt chấm thành công mới nhất;
 * bài chưa có thì hiển thị trạng thái của lượt mới nhất.
 */
export async function loadSubmissions(db: Queryable, userId: string, onlyId?: string): Promise<SubmissionRecord[]> {
  if (onlyId !== undefined && !uuid.test(onlyId)) return [];
  const { rows } = await db.query(
    `SELECT b.id, b.content, b.elapsed_seconds, b.submitted_at, b.parent_submission_id, s.mode, p.code,
        a.id AS run_id, a.status, a.error_code, a.provider, a.overall_band, a.summary, a.overall_feedback_original,
        a.improvement_original, a.improvement_vi, a.confidence, a.limitations_json, a.raw_result_json, r.name AS rubric,
        (SELECT count(*)::int FROM assessment_runs c WHERE c.submission_id = b.id) AS runs
       FROM submissions b
       JOIN writing_sessions s ON s.id = b.session_id
       JOIN prompts p ON p.id = s.prompt_id
       LEFT JOIN LATERAL (SELECT * FROM assessment_runs x WHERE x.submission_id = b.id
          ORDER BY (x.status = 'succeeded') DESC, x.created_at DESC, x.id LIMIT 1) a ON true
       LEFT JOIN rubric_versions r ON r.id = a.rubric_version_id
      WHERE b.user_id = $1 AND ($2::uuid IS NULL OR b.id = $2)
      ORDER BY b.submitted_at DESC, b.id LIMIT ${HISTORY_LIMIT}`,
    [userId, onlyId ?? null],
  );
  const runIds = rows.filter((row) => row.status === "succeeded").map((row) => row.run_id);
  let scores = new Map<string, (ScoreRow & { run_id: string })[]>();
  let feedback = new Map<string, (FeedbackRow & { run_id: string })[]>();
  let ratings = new Map<string, { run_id: string; id: string; rating: FeedbackRating["rating"]; is_error_report: boolean; note: string | null }[]>();
  if (runIds.length) {
    const [scoreRows, feedbackRows, ratingRows] = await Promise.all([
      db.query("SELECT run_id, criterion, band, explanation, explanation_vi FROM criterion_scores WHERE run_id = ANY($1::uuid[])", [runIds]),
      db.query(
        `SELECT f.*, k.code AS skill FROM feedback_items f LEFT JOIN skills k ON k.id = f.skill_id
          WHERE f.run_id = ANY($1::uuid[]) ORDER BY f.run_id, f.priority_rank`,
        [runIds],
      ),
      db.query(
        `SELECT f.run_id, f.id, g.rating, g.is_error_report, g.note
           FROM feedback_ratings g JOIN feedback_items f ON f.id = g.feedback_item_id
          WHERE g.user_id = $1 AND f.run_id = ANY($2::uuid[])`,
        [userId, runIds],
      ),
    ]);
    scores = groupBy(scoreRows.rows);
    feedback = groupBy(feedbackRows.rows);
    ratings = groupBy(ratingRows.rows);
  }
  return rows.map((row): SubmissionRecord => {
    // Bài chưa có lượt chấm nào (nộp trước đợt này) đang chờ worker xếp hàng.
    const status: SubmissionRecord["status"] = row.status ?? "queued";
    return {
      id: row.id,
      promptCode: row.code,
      content: row.content,
      elapsedSeconds: row.elapsed_seconds,
      mode: row.mode,
      submittedAt: new Date(row.submitted_at).toISOString(),
      revisionOf: row.parent_submission_id,
      status,
      errorCode: status === "failed" ? row.error_code : null,
      canRetry: status === "failed" && row.error_code !== UNGRADABLE_INPUT && row.runs < MAX_RUNS_PER_SUBMISSION,
      report: status === "succeeded" ? {
        evaluation: toEvaluation(row, scores.get(row.run_id) ?? [], feedback.get(row.run_id) ?? []),
        confidence: row.confidence,
        limitations: Array.isArray(row.limitations_json) ? row.limitations_json.filter((item: unknown) => typeof item === "string") : [],
        ratings: Object.fromEntries((ratings.get(row.run_id) ?? []).map((item) =>
          [item.id, { rating: item.rating, reported: item.is_error_report, note: item.note ?? "" }])),
      } : null,
    };
  });
}

/** Một bài của học viên. Ghi sự kiện đã xem báo cáo ở lần xem đầu tiên. */
export async function viewSubmission(db: Queryable, userId: string, submissionId: string): Promise<SubmissionRecord | null> {
  const record = (await loadSubmissions(db, userId, submissionId))[0] ?? null;
  if (record?.report)
    await db.query(
      `INSERT INTO learning_events (user_id, event_type, entity, entity_id)
       SELECT $1, 'viewed', 'submission', $2::uuid WHERE NOT EXISTS (SELECT 1 FROM learning_events
          WHERE user_id = $1 AND event_type = 'viewed' AND entity = 'submission' AND entity_id = $2::uuid)`,
      [userId, record.id],
    );
  return record;
}

export type ReassessResult = "queued" | "not_found" | "not_failed" | "limit" | typeof UNGRADABLE_INPUT;

/** Chấm lại bài có lượt chấm mới nhất bị lỗi. Gửi lặp lại không tạo thêm lượt. */
export async function reassess(pool: Connectable, userId: string, submissionId: string): Promise<ReassessResult> {
  if (!uuid.test(submissionId)) return "not_found";
  return inTransaction(pool, async (db): Promise<ReassessResult> => {
    const owned = await db.query("SELECT id FROM submissions WHERE id = $1 AND user_id = $2 FOR UPDATE", [submissionId, userId]);
    if (!owned.rows[0]) return "not_found";
    const { rows } = await db.query(
      "SELECT status, error_code FROM assessment_runs WHERE submission_id = $1 ORDER BY created_at DESC, id",
      [submissionId],
    );
    if (rows[0]?.status === "queued" || rows[0]?.status === "running") return "queued";
    if (rows.some((row) => row.status === "succeeded") || !rows.length) return "not_failed";
    if (rows[0].error_code === UNGRADABLE_INPUT) return UNGRADABLE_INPUT;
    if (rows.length >= MAX_RUNS_PER_SUBMISSION) return "limit";
    return (await queueRun(db, submissionId)) ? "queued" : "not_failed";
  });
}

/** Mỗi học viên một dòng đánh giá cho mỗi nhận xét; đánh giá mới thay đánh giá cũ, báo lỗi được giữ. */
export async function rateFeedback(pool: Connectable, userId: string, feedbackId: string, input: RatingInput): Promise<FeedbackRating | null> {
  if (!uuid.test(feedbackId)) return null;
  return inTransaction(pool, async (db): Promise<FeedbackRating | null> => {
    const owned = await db.query(
      `SELECT f.id FROM feedback_items f
         JOIN assessment_runs a ON a.id = f.run_id AND a.status = 'succeeded'
         JOIN submissions b ON b.id = a.submission_id
        WHERE f.id = $1 AND b.user_id = $2 FOR UPDATE OF f`,
      [feedbackId, userId],
    );
    if (!owned.rows[0]) return null;
    const { rows } = await db.query(
      `INSERT INTO feedback_ratings AS g (feedback_item_id, user_id, rating, is_error_report, note, admin_status)
       VALUES ($1, $2, $3, $4, $5, CASE WHEN $4 THEN 'new' END)
       ON CONFLICT (feedback_item_id, user_id) DO UPDATE SET
         rating = COALESCE(EXCLUDED.rating, g.rating),
         is_error_report = g.is_error_report OR EXCLUDED.is_error_report,
         note = CASE WHEN EXCLUDED.is_error_report THEN EXCLUDED.note ELSE g.note END,
         admin_status = CASE WHEN EXCLUDED.is_error_report THEN 'new' ELSE g.admin_status END
       RETURNING rating, is_error_report, note`,
      [feedbackId, userId, input.rating ?? null, input.report ?? false, input.report ? input.note || null : null],
    );
    if (input.rating === "helpful")
      await db.query(
        `INSERT INTO learning_events (user_id, event_type, entity, entity_id)
         SELECT $1, 'helpful', 'feedback_item', $2::uuid WHERE NOT EXISTS (SELECT 1 FROM learning_events
            WHERE user_id = $1 AND event_type = 'helpful' AND entity_id = $2::uuid)`,
        [userId, feedbackId],
      );
    return { rating: rows[0].rating, reported: rows[0].is_error_report, note: rows[0].note ?? "" };
  });
}

/** Xóa bài nộp cùng phiên viết, bản nháp, lượt chấm, nhận xét và đánh giá của bài đó. */
export async function deleteSubmission(pool: Connectable, userId: string, submissionId: string): Promise<boolean> {
  if (!uuid.test(submissionId)) return false;
  return inTransaction(pool, async (db) => {
    await lockLearner(db, userId);
    const { rows } = await db.query(
      "SELECT session_id FROM submissions WHERE id = $1 AND user_id = $2 FOR UPDATE",
      [submissionId, userId],
    );
    if (!rows[0]) return false;
    await keepErrorReportTrace(db, { submissionId });
    await db.query(
      `DELETE FROM learning_events WHERE user_id = $1 AND (entity_id = $2 OR entity_id IN (
          SELECT f.id FROM feedback_items f JOIN assessment_runs a ON a.id = f.run_id WHERE a.submission_id = $2))`,
      [userId, submissionId],
    );
    await db.query("DELETE FROM writing_sessions WHERE id = $1 AND user_id = $2", [rows[0].session_id, userId]);
    await refreshSkillStates(db, userId);
    await writeAudit(db, userId, "submission.deleted", "submissions", submissionId);
    return true;
  });
}
