// Hàng chờ chấm: bảng assessment_runs.
import type { RunRecords } from "../grading/records";
import { inTransaction, type Connectable, type Queryable } from "./queryable";

/** Số lần worker tự thử lại khi dịch vụ chấm lỗi tạm thời. */
export const MAX_RETRIES = 3;
/** Thời gian chờ trước lần thử lại thứ n là n × giá trị này. */
export const RETRY_DELAY_SECONDS = 30;
/** Lượt chấm running quá thời gian này được coi là worker đã dừng giữa chừng. */
export const STALE_SECONDS = 600;

/** Tạo lượt chấm chờ xử lý bằng rubric đang dùng. Không có rubric đang dùng thì không tạo. */
export async function queueRun(db: Queryable, submissionId: string): Promise<boolean> {
  const { rows } = await db.query(
    `INSERT INTO assessment_runs (submission_id, rubric_version_id)
     SELECT $1, id FROM rubric_versions WHERE is_active RETURNING id`,
    [submissionId],
  );
  return rows.length > 0;
}

/**
 * Chuẩn bị hàng chờ: xếp hàng cho bài nộp chưa có lượt chấm nào và
 * đưa lượt chấm bị bỏ dở về hàng chờ. `userId` giới hạn phạm vi (dùng khi thử).
 */
export async function maintainQueue(pool: Connectable, userId: string | null = null) {
  await inTransaction(pool, async (db) => {
    // Nhiều worker cùng chạy: lần lượt từng worker, để một bài không bị xếp hàng hai lần.
    await db.query("SELECT pg_advisory_xact_lock(hashtext('bandcraft.assessment_queue'))");
    await db.query(
      `INSERT INTO assessment_runs (submission_id, rubric_version_id)
       SELECT s.id, r.id FROM submissions s JOIN rubric_versions r ON r.is_active
        WHERE ($1::uuid IS NULL OR s.user_id = $1)
          AND NOT EXISTS (SELECT 1 FROM assessment_runs a WHERE a.submission_id = s.id)`,
      [userId],
    );
    await db.query(
      `UPDATE assessment_runs a SET
          status = CASE WHEN a.retry_count >= $2 THEN 'failed' ELSE 'queued' END,
          error_code = CASE WHEN a.retry_count >= $2 THEN 'timeout' END,
          finished_at = CASE WHEN a.retry_count >= $2 THEN now() END,
          retry_count = LEAST(a.retry_count + 1, $2)
         FROM submissions s
        WHERE s.id = a.submission_id AND ($1::uuid IS NULL OR s.user_id = $1)
          AND a.status = 'running' AND a.started_at < now() - make_interval(secs => $3::int)`,
      [userId, MAX_RETRIES, STALE_SECONDS],
    );
  });
}

export interface ClaimedRun {
  id: string;
  retryCount: number;
  essay: string;
  prompt: { id: string; text: string; instruction: string };
}

/** Lấy lượt chấm cũ nhất đang chờ. SKIP LOCKED để hai worker không chấm trùng một bài. */
export async function claimRun(pool: Connectable, userId: string | null = null): Promise<ClaimedRun | null> {
  return inTransaction(pool, async (db) => {
    const { rows } = await db.query(
      `SELECT a.id, a.retry_count, s.content, p.code, p.prompt_text, p.instruction
         FROM assessment_runs a
         JOIN submissions s ON s.id = a.submission_id
         JOIN writing_sessions w ON w.id = s.session_id
         JOIN prompts p ON p.id = w.prompt_id
        WHERE a.status = 'queued' AND ($1::uuid IS NULL OR s.user_id = $1)
          AND (a.started_at IS NULL OR a.started_at <= now() - make_interval(secs => a.retry_count * $2::int))
        ORDER BY a.created_at, a.id LIMIT 1
        FOR UPDATE OF a SKIP LOCKED`,
      [userId, RETRY_DELAY_SECONDS],
    );
    const row = rows[0];
    if (!row) return null;
    await db.query("UPDATE assessment_runs SET status = 'running', started_at = now() WHERE id = $1", [row.id]);
    return {
      id: row.id,
      retryCount: row.retry_count,
      essay: row.content,
      prompt: { id: row.code, text: row.prompt_text, instruction: row.instruction },
    };
  });
}

export interface RunMeta {
  provider: "local-mistral" | "basic-checks";
  model: string | null;
  translationModel: string | null;
  promptVersion: string | null;
  latencyMs: number;
}

/** Điều kiện "lượt chấm vẫn thuộc về lần nhận việc này". */
const OWNED = "id = $1 AND status = 'running' AND retry_count = $2";

/** Lưu kết quả trong một giao dịch. Trả false nếu lượt chấm đã bị xóa hoặc đã giao lại. */
export async function completeRun(pool: Connectable, run: ClaimedRun, records: RunRecords, meta: RunMeta): Promise<boolean> {
  return inTransaction(pool, async (db) => {
    const owned = await db.query(`SELECT id FROM assessment_runs WHERE ${OWNED} FOR UPDATE`, [run.id, run.retryCount]);
    if (!owned.rows[0]) return false;
    for (const score of records.criteria)
      await db.query(
        "INSERT INTO criterion_scores (run_id, criterion, band, explanation, explanation_vi) VALUES ($1, $2, $3, $4, $5)",
        [run.id, score.criterion, score.band, score.explanation, score.explanationVi],
      );
    if (records.feedback.length)
      await db.query(
        `INSERT INTO feedback_items (run_id, criterion, source, priority_rank, title, kind, level, comment, explanation_en,
            action, suggestion, evidence_text, paragraph_no, paragraph_offset, evidence_start, evidence_end, skill_id)
         SELECT $1, f.criterion, f.source, f.rank, f.title, f.kind, f.level, f.comment, f.explanation_en,
            f.action, f.suggestion, f.evidence_text, f.paragraph_no, f.paragraph_offset, f.evidence_start, f.evidence_end, k.id
           FROM jsonb_to_recordset($2::jsonb) AS f(criterion text, source text, rank int, title text, kind text, level text,
              comment text, explanation_en text, action text, suggestion text, evidence_text text, paragraph_no int,
              paragraph_offset int, evidence_start int, evidence_end int, skill text)
           LEFT JOIN skills k ON k.code = f.skill`,
        [run.id, JSON.stringify(records.feedback.map((item) => ({
          criterion: item.finding.criterion,
          source: item.source,
          rank: item.rank,
          title: item.finding.title,
          kind: item.finding.kind,
          level: item.finding.level ?? null,
          comment: item.finding.explanation,
          explanation_en: item.finding.explanationEn ?? null,
          action: item.finding.action || null,
          suggestion: item.finding.suggestion || null,
          evidence_text: item.finding.evidence,
          paragraph_no: item.paragraph,
          paragraph_offset: item.offset,
          evidence_start: item.start,
          evidence_end: item.end,
          skill: item.finding.skill,
        })))],
      );
    await db.query(
      `UPDATE assessment_runs SET status = 'succeeded', finished_at = now(), error_code = NULL,
          provider = $2, model = $3, translation_model = $4, prompt_version = $5, latency_ms = $6,
          overall_band = $7, summary = $8, overall_feedback_original = $9, improvement_original = $10,
          improvement_vi = $11, confidence = $12, limitations_json = $13::jsonb, raw_result_json = $14::jsonb
        WHERE id = $1`,
      [run.id, meta.provider, meta.model, meta.translationModel, meta.promptVersion, meta.latencyMs,
        records.overall, records.summary, records.overallOriginal, records.improvementOriginal,
        records.improvementVi, records.confidence, JSON.stringify(records.limitations), JSON.stringify(records.raw)],
    );
    return true;
  });
}

/** Lỗi tạm thời được xếp hàng lại cho đến khi hết số lần thử; lỗi khác dừng ngay. */
export async function failRun(
  db: Queryable, run: ClaimedRun, errorCode: string, transient: boolean, meta: Pick<RunMeta, "provider" | "latencyMs">,
): Promise<"retry" | "failed"> {
  const retry = transient && run.retryCount < MAX_RETRIES;
  await db.query(
    `UPDATE assessment_runs SET status = $3, error_code = $4, retry_count = $5, provider = $6, latency_ms = $7,
        finished_at = CASE WHEN $3 = 'failed' THEN now() END
      WHERE ${OWNED}`,
    [run.id, run.retryCount, retry ? "queued" : "failed", errorCode,
      retry ? run.retryCount + 1 : run.retryCount, meta.provider, meta.latencyMs],
  );
  return retry ? "retry" : "failed";
}

/** Trả lượt chấm đang giữ về hàng chờ khi worker được yêu cầu dừng. */
export async function releaseRun(db: Queryable, run: ClaimedRun) {
  await db.query(`UPDATE assessment_runs SET status = 'queued', started_at = NULL WHERE ${OWNED}`, [run.id, run.retryCount]);
}
