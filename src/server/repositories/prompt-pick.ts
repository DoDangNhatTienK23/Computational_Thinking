import { inTransaction, type Connectable } from "./queryable";

export interface Candidate { id: string; code: string; weight: number }

/**
 * Chọn đề ngẫu nhiên theo trọng số, tránh các đề gặp gần đây.
 * `recent` xếp từ mới đến cũ. Hết đề mới thì lấy đề đã lâu nhất chưa gặp (UC-LRN-03 AF-02).
 */
export function chooseCandidate(
  candidates: Candidate[], recent: string[], random: () => number = Math.random,
): { candidate: Candidate; repeated: boolean } | null {
  if (!candidates.length) return null;
  const fresh = candidates.filter((item) => !recent.includes(item.code));
  if (!fresh.length) {
    const oldest = candidates.reduce((best, item) => (recent.indexOf(item.code) > recent.indexOf(best.code) ? item : best));
    return { candidate: oldest, repeated: true };
  }
  let ticket = random() * fresh.reduce((sum, item) => sum + item.weight, 0);
  const candidate = fresh.find((item) => (ticket -= item.weight) < 0) ?? fresh[fresh.length - 1];
  return { candidate, repeated: false };
}

/** Số đề gần nhất bị loại khi chọn ngẫu nhiên; đổi bằng biến môi trường PROMPT_RECENT_COUNT. */
export function recentCount(value = process.env.PROMPT_RECENT_COUNT): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 && value?.trim() ? parsed : 5;
}

/** Chọn trong các mã đề đã qua bộ lọc của giao diện, chỉ lấy đề đang mở, rồi ghi lịch sử. */
export async function pickPrompt(pool: Connectable, userId: string, codes: string[], limit = recentCount()) {
  return inTransaction(pool, async (db) => {
    const candidates = await db.query(
      `SELECT id, code, weight::float AS weight FROM (
         SELECT DISTINCT ON (code) id, code, weight, is_hidden, license_status FROM prompts
          WHERE review_status = 'approved' AND code = ANY($1::text[]) ORDER BY code, version DESC
       ) latest WHERE NOT is_hidden AND license_status <> 'unknown'`,
      [codes],
    );
    const recent = await db.query(
      `SELECT p.code FROM prompt_history h JOIN prompts p ON p.id = h.prompt_id
        WHERE h.user_id = $1 GROUP BY p.code ORDER BY max(h.shown_at) DESC LIMIT $2`,
      [userId, limit],
    );
    const chosen = chooseCandidate(candidates.rows, recent.rows.map((row) => row.code));
    if (!chosen) return null;
    await db.query("INSERT INTO prompt_history (user_id, prompt_id) VALUES ($1, $2)", [userId, chosen.candidate.id]);
    return { code: chosen.candidate.code, repeated: chosen.repeated };
  });
}
