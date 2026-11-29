import type { Queryable } from "./queryable";

/** Nhật ký thao tác quan trọng: chỉ ghi mã đối tượng và lý do quản trị, không ghi nội dung bài viết. */
export async function writeAudit(
  db: Queryable, userId: string | null, action: string, entity: string, entityId: string, detail?: Record<string, string>,
) {
  await db.query(
    "INSERT INTO audit_logs (user_id, action, entity, entity_id, detail_json) VALUES ($1, $2, $3, $4, $5::jsonb)",
    [userId, action, entity, entityId, detail ? JSON.stringify(detail) : null],
  );
}

/**
 * Gọi trước khi xóa bài hoặc tài khoản: giữ thông tin phiên bản của các báo lỗi chấm (UC-ADM-06),
 * không giữ đoạn trích, ghi chú hay mã người học.
 */
export async function keepErrorReportTrace(db: Queryable, by: { submissionId: string } | { userId: string }) {
  const submission = "submissionId" in by;
  await db.query(
    `INSERT INTO audit_logs (action, entity, entity_id, detail_json)
     SELECT 'error_report.removed', 'feedback_ratings', g.id, jsonb_build_object(
         'criterion', f.criterion, 'rubric', v.name, 'provider', r.provider, 'model', r.model, 'promptVersion', r.prompt_version)
       FROM feedback_ratings g
       JOIN feedback_items f ON f.id = g.feedback_item_id
       JOIN assessment_runs r ON r.id = f.run_id
       JOIN submissions b ON b.id = r.submission_id
       JOIN rubric_versions v ON v.id = r.rubric_version_id
      WHERE g.is_error_report AND ${submission ? "b.id" : "b.user_id"} = $1`,
    [submission ? by.submissionId : by.userId],
  );
}
