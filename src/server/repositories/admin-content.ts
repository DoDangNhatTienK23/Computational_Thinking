// Ngân hàng đề, bài luyện và duyệt nội dung (UC-ADM-01, 02, 03).
import { randomBytes } from "node:crypto";
import {
  isNearDuplicate, itemContentInput, reviewError, statusForSave,
  type AdminContent, type HistoryEntry, type ItemInput, type PromptInput, type ReviewInput,
} from "../../domain/admin";
import { writeAudit } from "./audit";
import { inTransaction, type Connectable, type Queryable } from "./queryable";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type Kind = "prompt" | "item";
const tables = { prompt: "prompts", item: "practice_items" } as const;
const names = { prompt: "prompt", item: "practice_item" } as const;

const iso = (value: Date) => new Date(value).toISOString();
const answerText = (value: unknown) => {
  if (!value || typeof value !== "object") return "";
  const record = value as Record<string, unknown>;
  return typeof record.example === "string" ? record.example : typeof record.text === "string" ? record.text : JSON.stringify(value);
};

export async function loadAdminContent(db: Queryable): Promise<AdminContent> {
  const [prompts, items, skills, history] = await Promise.all([
    db.query(
      `SELECT p.*, md5(p::text) AS fingerprint, c.display_name AS creator, r.display_name AS reviewer,
          (p.review_status = 'approved' AND p.version = (SELECT max(version) FROM prompts q WHERE q.code = p.code AND q.review_status = 'approved')) AS in_use
         FROM prompts p LEFT JOIN users c ON c.id = p.created_by LEFT JOIN users r ON r.id = p.reviewed_by
        ORDER BY p.created_at DESC, p.code, p.version DESC`,
    ),
    db.query(
      `SELECT i.*, md5(i::text) AS fingerprint, k.name AS skill_name, k.criterion, c.display_name AS creator, r.display_name AS reviewer,
          (SELECT count(*)::int FROM practice_attempts a WHERE a.practice_item_id = i.id) AS attempts
         FROM practice_items i JOIN skills k ON k.id = i.skill_id
         LEFT JOIN users c ON c.id = i.created_by LEFT JOIN users r ON r.id = i.reviewed_by
        ORDER BY i.created_at DESC, i.title, i.id`,
    ),
    db.query("SELECT id, name, criterion FROM skills ORDER BY criterion, name"),
    db.query(
      `SELECT a.entity_id, a.action, a.created_at, a.detail_json ->> 'note' AS note, u.display_name AS actor
         FROM audit_logs a LEFT JOIN users u ON u.id = a.user_id
        WHERE a.entity IN ('prompts','practice_items') ORDER BY a.created_at DESC LIMIT 500`,
    ),
  ]);
  const log = new Map<string, HistoryEntry[]>();
  for (const row of history.rows)
    log.set(row.entity_id, [...(log.get(row.entity_id) ?? []), { action: row.action, at: iso(row.created_at), actor: row.actor, note: row.note }]);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const common = (row: any) => ({
    id: row.id,
    title: row.title,
    status: row.review_status,
    hidden: row.is_hidden,
    reviewNote: row.review_note ?? "",
    source: row.source ?? "",
    license: row.license_status,
    creator: row.creator,
    reviewer: row.reviewer,
    createdAt: iso(row.created_at),
    fingerprint: row.fingerprint,
    history: log.get(row.id) ?? [],
  });
  return {
    prompts: prompts.rows.map((row) => ({
      ...common(row),
      code: row.code,
      version: row.version,
      inUse: row.in_use,
      text: row.prompt_text,
      instruction: row.instruction,
      topic: row.topic,
      questionType: row.question_type,
      focus: row.focus_criterion,
      difficulty: row.difficulty,
      minutes: row.suggested_minutes,
      weight: Number(row.weight),
    })),
    items: items.rows.map((row) => ({
      ...common(row),
      skillId: row.skill_id,
      skillName: row.skill_name,
      criterion: row.criterion,
      type: row.type,
      level: row.level,
      difficulty: row.difficulty,
      minutes: row.minutes,
      instruction: row.instruction,
      content: row.content_json,
      contentValid: itemContentInput.safeParse(row.content_json).success,
      answerKey: answerText(row.answer_key_json),
      attempts: row.attempts,
    })),
    skills: skills.rows,
  };
}

export type SaveResult =
  | { type: "saved"; id: string }
  | { type: "duplicate"; titles: string[] }
  | { type: "not_found" }
  | { type: "invalid_skill" };

/** Mã đề từ tiêu đề, thêm hậu tố để không trùng. */
function promptCode(title: string) {
  const slug = title.normalize("NFD").replace(/\p{M}/gu, "").replace(/đ/gi, "d").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "de";
  return `${slug}-${randomBytes(3).toString("hex")}`;
}

/**
 * Thêm đề (id = null) hoặc sửa đề. Đề đã duyệt hoặc đã có học viên làm thì tạo phiên bản mới,
 * để bài cũ vẫn trỏ đúng nội dung đã làm.
 */
export async function savePrompt(pool: Connectable, adminId: string, id: string | null, input: PromptInput): Promise<SaveResult> {
  if (id !== null && !uuid.test(id)) return { type: "not_found" };
  return inTransaction(pool, async (db): Promise<SaveResult> => {
    const base = id ? (await db.query(
      `SELECT p.*, EXISTS (SELECT 1 FROM writing_sessions w WHERE w.prompt_id = p.id)
             OR EXISTS (SELECT 1 FROM prompt_history h WHERE h.prompt_id = p.id) AS used
         FROM prompts p WHERE p.id = $1 FOR UPDATE OF p`,
      [id],
    )).rows[0] : null;
    if (id && !base) return { type: "not_found" };
    if (!input.allowDuplicate) {
      const others = await db.query("SELECT code, title, prompt_text FROM prompts WHERE code IS DISTINCT FROM $1", [base?.code ?? null]);
      const titles = [...new Set(others.rows.filter((row) => isNearDuplicate(row.prompt_text, input.text)).map((row) => row.title as string))];
      if (titles.length) return { type: "duplicate", titles };
    }
    const values = [input.title, input.text, input.instruction, input.focus, input.topic, input.questionType, input.difficulty,
      input.minutes, input.weight, input.source, input.license, statusForSave(input)];
    const fields = `title, prompt_text, instruction, focus_criterion, topic, question_type, difficulty,
      suggested_minutes, weight, source, license_status, review_status`;
    let saved: string;
    if (base && base.review_status !== "approved" && !base.used) {
      await db.query(
        `UPDATE prompts SET (${fields}) = ($2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13),
            review_note = NULL, reviewed_by = NULL WHERE id = $1`,
        [base.id, ...values],
      );
      saved = base.id;
    } else {
      const code = base?.code ?? promptCode(input.title);
      saved = (await db.query(
        `INSERT INTO prompts (code, version, is_hidden, created_by, ${fields})
         VALUES ($1, COALESCE((SELECT max(version) FROM prompts WHERE code = $1), 0) + 1, $2, $3,
           $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15) RETURNING id`,
        [code, base?.is_hidden ?? false, adminId, ...values],
      )).rows[0].id;
    }
    await writeAudit(db, adminId, base ? "prompt.updated" : "prompt.created", "prompts", saved);
    return { type: "saved", id: saved };
  });
}

/**
 * Thêm hoặc sửa bài luyện. Bài đã duyệt hoặc đã có lượt làm được giữ nguyên: bản sửa là một bài mới,
 * bài cũ chỉ ẩn khi bản mới được duyệt.
 */
export async function saveItem(pool: Connectable, adminId: string, id: string | null, input: ItemInput): Promise<SaveResult> {
  if (id !== null && !uuid.test(id)) return { type: "not_found" };
  return inTransaction(pool, async (db): Promise<SaveResult> => {
    const base = id ? (await db.query(
      `SELECT i.*, EXISTS (SELECT 1 FROM practice_attempts a WHERE a.practice_item_id = i.id)
             OR EXISTS (SELECT 1 FROM roadmap_activities r WHERE r.practice_item_id = i.id) AS used
         FROM practice_items i WHERE i.id = $1 FOR UPDATE OF i`,
      [id],
    )).rows[0] : null;
    if (id && !base) return { type: "not_found" };
    if (!(await db.query("SELECT 1 FROM skills WHERE id = $1", [input.skillId])).rows[0]) return { type: "invalid_skill" };
    const values = [input.skillId, input.title, input.level, input.minutes, input.instruction, JSON.stringify(input.content),
      input.answerKey ? JSON.stringify({ example: input.answerKey }) : null, input.difficulty, input.source, input.license, statusForSave(input)];
    const fields = `skill_id, title, level, minutes, instruction, content_json, answer_key_json, difficulty,
      source, license_status, review_status`;
    const replaces = base && (base.review_status === "approved" || base.used) ? base.id as string : null;
    let saved: string;
    if (base && !replaces) {
      await db.query(
        `UPDATE practice_items SET (${fields}) = ($2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9, $10, $11, $12),
            review_note = NULL, reviewed_by = NULL WHERE id = $1`,
        [base.id, ...values],
      );
      saved = base.id;
    } else {
      saved = (await db.query(
        `INSERT INTO practice_items (type, topic, is_hidden, created_by, ${fields})
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11::jsonb, $12, $13, $14, $15) RETURNING id`,
        [base?.type ?? "self-review", base?.topic ?? null, base?.is_hidden ?? false, adminId, ...values],
      )).rows[0].id;
    }
    await writeAudit(db, adminId, base ? "practice_item.updated" : "practice_item.created", "practice_items", saved,
      replaces ? { replaces } : undefined);
    return { type: "saved", id: saved };
  });
}

/** Ẩn hoặc hiện. Với đề, áp dụng cho mọi phiên bản của đề; lượt đã làm giữ nguyên. */
export async function setVisibility(pool: Connectable, adminId: string, kind: Kind, id: string, hidden: boolean): Promise<boolean> {
  if (!uuid.test(id)) return false;
  return inTransaction(pool, async (db) => {
    const result = await db.query(
      kind === "prompt"
        ? "UPDATE prompts SET is_hidden = $2 WHERE code = (SELECT code FROM prompts WHERE id = $1) RETURNING id"
        : "UPDATE practice_items SET is_hidden = $2 WHERE id = $1 RETURNING id",
      [id, hidden],
    );
    if (!result.rows.length) return false;
    await writeAudit(db, adminId, `${names[kind]}.${hidden ? "hidden" : "shown"}`, tables[kind], id);
    return true;
  });
}

export type ReviewResult = { type: "ok" } | { type: "not_found" } | { type: "changed" } | { type: "invalid"; message: string };

export async function reviewContent(pool: Connectable, adminId: string, kind: Kind, id: string, input: ReviewInput): Promise<ReviewResult> {
  if (!uuid.test(id)) return { type: "not_found" };
  const table = tables[kind];
  return inTransaction(pool, async (db): Promise<ReviewResult> => {
    const row = (await db.query(`SELECT t.*, md5(t::text) AS fingerprint FROM ${table} t WHERE t.id = $1 FOR UPDATE`, [id])).rows[0];
    if (!row) return { type: "not_found" };
    // Người khác vừa sửa hoặc duyệt: phải tải lại rồi xem.
    if (row.review_status !== "pending" || row.fingerprint !== input.fingerprint) return { type: "changed" };
    const problem = reviewError({
      kind,
      source: row.source ?? "",
      license: row.license_status,
      answerKey: answerText(row.answer_key_json),
      contentValid: kind === "prompt" || itemContentInput.safeParse(row.content_json).success,
    }, input.decision, input.note);
    if (problem) return { type: "invalid", message: problem };
    const status = input.decision === "approve" ? "approved" : input.decision === "reject" ? "rejected" : "pending";
    await db.query(
      `UPDATE ${table} SET review_status = $2, review_note = NULLIF($3, ''), reviewed_by = $4 WHERE id = $1`,
      [id, status, input.note, adminId],
    );
    if (kind === "item" && status === "approved") {
      // Bản sửa được duyệt thì ẩn bài mà nó thay thế.
      await db.query(
        `UPDATE practice_items SET is_hidden = true WHERE id::text IN (
            SELECT detail_json ->> 'replaces' FROM audit_logs WHERE entity = 'practice_items' AND entity_id = $1 AND detail_json ? 'replaces')`,
        [id],
      );
    }
    const action = input.decision === "approve" ? "approved" : input.decision === "reject" ? "rejected" : "changes_requested";
    await writeAudit(db, adminId, `${names[kind]}.${action}`, table, id, input.note ? { note: input.note } : undefined);
    return { type: "ok" };
  });
}
