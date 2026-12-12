import { z } from "zod";
import { profileSchema, type Profile } from "../../domain/models";
import { keepErrorReportTrace, writeAudit } from "./audit";
import { inTransaction, type Connectable, type Queryable } from "./queryable";

export type { Profile };
export interface AccountData { profile: Profile; bookmarks: string[] }

const DEFAULT_TARGET_BAND = 7.5;
export const profileInput = profileSchema.extend({
  name: z.string().trim().min(1).max(60),
  language: z.enum(["vi", "en"]),
  privateProfile: z.boolean(),
  // Chỉ nhận ngày có thật (ví dụ từ chối 2027-02-30).
  examDate: z.union([z.literal(""), z.iso.date()]),
});

/** Mọi truy vấn lọc theo userId lấy từ phiên đăng nhập, không lấy từ dữ liệu gửi lên. */
export async function loadAccount(db: Queryable, userId: string): Promise<AccountData | null> {
  const [user, saved] = await Promise.all([
    db.query(
      `SELECT display_name, target_band, to_char(exam_date, 'YYYY-MM-DD') AS exam_date, ui_language, private_profile
         FROM users WHERE id = $1 AND status = 'active'`,
      [userId],
    ),
    db.query(
      `SELECT p.code FROM prompt_bookmarks b JOIN prompts p ON p.id = b.prompt_id
        WHERE b.user_id = $1 GROUP BY p.code ORDER BY min(b.created_at), p.code`,
      [userId],
    ),
  ]);
  const row = user.rows[0];
  if (!row) return null;
  return {
    profile: {
      // Tên từ Google có thể dài hơn giới hạn của biểu mẫu.
      name: String(row.display_name).slice(0, 60) || "Bạn",
      targetBand: row.target_band === null ? DEFAULT_TARGET_BAND : Number(row.target_band),
      examDate: row.exam_date ?? "",
      language: row.ui_language,
      privateProfile: row.private_profile,
    },
    bookmarks: saved.rows.map((item) => item.code),
  };
}

/** Đề Writing mà người học đã lưu. */
export async function loadBookmarks(db: Queryable, userId: string): Promise<string[]> {
  const { rows } = await db.query(
    `SELECT p.code FROM prompt_bookmarks b JOIN prompts p ON p.id = b.prompt_id
      WHERE b.user_id = $1 GROUP BY p.code ORDER BY min(b.created_at), p.code`,
    [userId],
  );
  return rows.map((item) => item.code);
}

export async function saveProfile(db: Queryable, userId: string, profile: Profile): Promise<boolean> {
  const result = await db.query(
    `UPDATE users SET display_name = $2, target_band = $3, exam_date = NULLIF($4, '')::date,
            ui_language = $5, private_profile = $6, updated_at = now()
      WHERE id = $1 AND status = 'active'`,
    [userId, profile.name, profile.targetBand, profile.examDate, profile.language, profile.privateProfile],
  );
  return result.rowCount === 1;
}

/** Trả về false nếu mã đề không có hoặc không còn mở để lưu. */
export async function addBookmark(db: Queryable, userId: string, code: string): Promise<boolean> {
  const prompt = await db.query(
    `SELECT id, (is_hidden OR license_status = 'unknown') AS is_hidden FROM prompts WHERE code = $1 AND review_status = 'approved'
      ORDER BY version DESC LIMIT 1`,
    [code],
  );
  if (!prompt.rows[0] || prompt.rows[0].is_hidden) return false;
  await db.query(
    `INSERT INTO prompt_bookmarks (user_id, prompt_id) VALUES ($1, $2)
     ON CONFLICT (user_id, prompt_id) DO NOTHING`,
    [userId, prompt.rows[0].id],
  );
  return true;
}

export async function removeBookmark(db: Queryable, userId: string, code: string): Promise<void> {
  await db.query(
    `DELETE FROM prompt_bookmarks WHERE user_id = $1 AND prompt_id IN (SELECT id FROM prompts WHERE code = $2)`,
    [userId, code],
  );
}

/**
 * Xóa tài khoản học viên và toàn bộ dữ liệu cá nhân (các bảng con xóa theo khóa ngoại).
 * Nhật ký chỉ giữ mã tài khoản đã xóa.
 */
export async function deleteAccountData(pool: Connectable, userId: string): Promise<boolean> {
  return inTransaction(pool, async (db) => {
    const user = await db.query("SELECT role FROM users WHERE id = $1 FOR UPDATE", [userId]);
    // Tài khoản quản trị không tự xóa, để hệ thống luôn còn người quản trị.
    if (!user.rows[0] || user.rows[0].role === "admin") return false;
    await keepErrorReportTrace(db, { userId });
    await db.query("DELETE FROM verifications WHERE value = $1", [userId]);
    await db.query("DELETE FROM users WHERE id = $1", [userId]);
    await writeAudit(db, null, "user.deleted", "users", userId);
    return true;
  });
}
