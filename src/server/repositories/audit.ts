import type { Queryable } from "./queryable";

/** Nhật ký thao tác quan trọng: chỉ ghi mã đối tượng, không ghi nội dung. */
export async function writeAudit(db: Queryable, userId: string | null, action: string, entity: string, entityId: string) {
  await db.query(
    "INSERT INTO audit_logs (user_id, action, entity, entity_id) VALUES ($1, $2, $3, $4)",
    [userId, action, entity, entityId],
  );
}
