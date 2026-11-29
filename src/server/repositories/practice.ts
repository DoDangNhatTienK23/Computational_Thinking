// Bài luyện của học viên: gợi ý sau khi chấm, làm bài, và mức theo dõi từng kỹ năng.
import { exerciseContentSchema } from "../../domain/content";
import { criterionIds, levelIds, type CriterionId, type LevelId } from "../../domain/models";
import {
  MAX_SUGGESTIONS, MIN_SUGGESTIONS, canComplete, chooseItem, isOpen, prioritiseFeedback, suggestedLevel,
  type Attempt, type AttemptActionInput, type OpenAttemptInput, type PracticeData, type SkillState,
} from "../../domain/practice";
import { inTransaction, type Connectable, type Queryable } from "./queryable";

const ATTEMPT_LIMIT = 300;
const DEFAULT_TARGET_BAND = 7.5;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Điều kiện để học viên được thấy một bài luyện (alias i). */
const VISIBLE = "i.review_status = 'approved' AND NOT i.is_hidden AND i.license_status <> 'unknown'";

/** Khóa dòng người dùng để các thao tác tạo bài luyện của một học viên chạy lần lượt. */
export async function lockLearner(db: Queryable, userId: string) {
  await db.query("SELECT id FROM users WHERE id = $1 FOR UPDATE", [userId]);
}

export async function loadItems(db: Queryable) {
  const { rows } = await db.query(
    `SELECT i.id, k.code AS skill, k.criterion, i.level, i.content_json
       FROM practice_items i JOIN skills k ON k.id = i.skill_id
      WHERE ${VISIBLE} ORDER BY i.created_at DESC, i.id`,
  );
  // Bài thiếu nội dung không được đề xuất.
  return rows.flatMap((row) => exerciseContentSchema.safeParse(row.content_json).success ? [{
    id: row.id as string,
    skill: row.skill as string,
    criterion: row.criterion as CriterionId,
    level: (levelIds as readonly string[]).includes(row.level) ? row.level as LevelId : null,
  }] : []);
}

const ATTEMPT = `SELECT a.id, a.status, a.response_json, a.checklist_json, a.created_at, a.completed_at,
    i.id AS item_id, i.title, i.instruction, i.level, i.minutes, i.content_json, (${VISIBLE}) AS visible,
    k.code AS skill, k.name AS skill_name, k.criterion AS skill_criterion,
    f.id AS feedback_id, f.criterion, f.source, f.title AS feedback_title, f.evidence_text, f.comment, f.explanation_en,
    f.action, f.suggestion, f.paragraph_no, f.paragraph_offset, r.submission_id
  FROM practice_attempts a
  JOIN practice_items i ON i.id = a.practice_item_id
  JOIN skills k ON k.id = i.skill_id
  LEFT JOIN feedback_items f ON f.id = a.feedback_item_id
  LEFT JOIN assessment_runs r ON r.id = f.run_id`;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toAttempt(row: any): Attempt {
  const content = exerciseContentSchema.safeParse(row.content_json);
  const checked: unknown[] = Array.isArray(row.checklist_json?.checked) ? row.checklist_json.checked : [];
  return {
    id: row.id,
    status: row.status,
    itemId: row.item_id,
    title: row.title,
    intro: row.instruction,
    skill: row.skill,
    skillName: row.skill_name,
    criterion: row.criterion ?? row.skill_criterion,
    level: (levelIds as readonly string[]).includes(row.level) ? row.level : null,
    minutes: row.minutes,
    content: row.visible && content.success ? content.data : null,
    feedback: row.feedback_id ? {
      id: row.feedback_id,
      submissionId: row.submission_id,
      criterion: row.criterion,
      source: row.source,
      title: row.feedback_title,
      evidence: row.evidence_text ?? "",
      explanation: row.comment,
      explanationEn: row.explanation_en,
      action: row.action ?? "",
      suggestion: row.suggestion,
      paragraph: row.paragraph_no,
      offset: row.paragraph_offset,
    } : null,
    response: typeof row.response_json?.text === "string" ? row.response_json.text : "",
    checks: [0, 1, 2].map((index) => checked[index] === true),
    createdAt: new Date(row.created_at).toISOString(),
    completedAt: row.completed_at ? new Date(row.completed_at).toISOString() : null,
  };
}

async function findAttempt(db: Queryable, userId: string, attemptId: string): Promise<Attempt | null> {
  if (!uuid.test(attemptId)) return null;
  const { rows } = await db.query(`${ATTEMPT} WHERE a.id = $1 AND a.user_id = $2`, [attemptId, userId]);
  return rows[0] ? toAttempt(rows[0]) : null;
}

/**
 * Tính lại mức theo dõi kỹ năng từ báo cáo còn lại và bài luyện đã xong.
 * Tính lại từ đầu nên xóa bài viết không để lại số liệu cũ.
 */
export async function refreshSkillStates(db: Queryable, userId: string) {
  await db.query(
    `WITH latest AS (
        SELECT DISTINCT ON (r.submission_id) r.id, b.submitted_at
          FROM assessment_runs r JOIN submissions b ON b.id = r.submission_id
         WHERE b.user_id = $1 AND r.status = 'succeeded'
         ORDER BY r.submission_id, r.created_at DESC
      ),
      errors AS (
        SELECT f.skill_id, count(*)::int AS n FROM feedback_items f JOIN latest l ON l.id = f.run_id
         WHERE f.kind = 'observation' AND f.source <> 'criterion-review' AND f.skill_id IS NOT NULL
         GROUP BY f.skill_id
      ),
      bands AS (
        SELECT DISTINCT ON (c.criterion) c.criterion, c.band FROM criterion_scores c JOIN latest l ON l.id = c.run_id
         WHERE c.band IS NOT NULL ORDER BY c.criterion, l.submitted_at DESC
      ),
      wanted AS (
        SELECT k.id AS skill_id, COALESCE(e.n, 0) AS error_count,
               CASE WHEN k.code IN ('argument','cohesion','precision','sentence') OR e.n IS NOT NULL THEN COALESCE(b.band, 0) ELSE 0 END AS level,
               (e.n IS NOT NULL
                 OR (b.band IS NOT NULL AND k.code IN ('argument','cohesion','precision','sentence'))
                 OR EXISTS (SELECT 1 FROM practice_attempts a JOIN practice_items i ON i.id = a.practice_item_id
                             WHERE a.user_id = $1 AND a.status = 'done' AND i.skill_id = k.id)
                 OR EXISTS (SELECT 1 FROM learner_skill_states s WHERE s.user_id = $1 AND s.skill_id = k.id)) AS present
          FROM skills k LEFT JOIN errors e ON e.skill_id = k.id LEFT JOIN bands b ON b.criterion = k.criterion
      )
      INSERT INTO learner_skill_states AS s (user_id, skill_id, level, error_count)
      SELECT $1, skill_id, level, error_count FROM wanted WHERE present
      ON CONFLICT (user_id, skill_id) DO UPDATE
        SET level = EXCLUDED.level, error_count = EXCLUDED.error_count,
            last_updated = CASE WHEN s.level IS DISTINCT FROM EXCLUDED.level OR s.error_count <> EXCLUDED.error_count
                                THEN now() ELSE s.last_updated END`,
    [userId],
  );
}

/**
 * Tạo 2–4 gợi ý bài luyện cho một lượt chấm thành công, mỗi gợi ý nối với một nhận xét.
 * Lượt đã có gợi ý thì bỏ qua. Trả về số gợi ý vừa tạo.
 */
export async function suggestPractice(pool: Connectable, runId: string): Promise<number> {
  return inTransaction(pool, async (db) => {
    const run = (await db.query(
      `SELECT r.id, r.provider, b.user_id, u.target_band FROM assessment_runs r
         JOIN submissions b ON b.id = r.submission_id JOIN users u ON u.id = b.user_id
        WHERE r.id = $1 AND r.status = 'succeeded'`,
      [runId],
    )).rows[0];
    if (!run) return 0;
    await lockLearner(db, run.user_id);
    await refreshSkillStates(db, run.user_id);
    const existing = await db.query(
      `SELECT 1 FROM practice_attempts a JOIN feedback_items f ON f.id = a.feedback_item_id WHERE f.run_id = $1 LIMIT 1`,
      [runId],
    );
    if (existing.rows[0]) return 0;

    const target = run.target_band === null ? DEFAULT_TARGET_BAND : Number(run.target_band);
    const scores = (await db.query("SELECT criterion, band, explanation, explanation_vi FROM criterion_scores WHERE run_id = $1", [runId])).rows;
    const bands: Partial<Record<CriterionId, number | null>> =
      Object.fromEntries(scores.map((row) => [row.criterion, row.band === null ? null : Number(row.band)]));
    const items = await loadItems(db);
    const loadFeedback = async () => (await db.query(
      `SELECT f.id, f.criterion, f.level, f.action, f.suggestion, f.priority_rank, k.code AS skill
         FROM feedback_items f LEFT JOIN skills k ON k.id = f.skill_id WHERE f.run_id = $1 ORDER BY f.priority_rank`,
      [runId],
    )).rows.map((row) => ({
      id: row.id as string,
      criterion: row.criterion as CriterionId,
      skill: (row.skill ?? row.criterion) as string,
      level: (row.level ?? null) as LevelId | null,
      actionable: Boolean(row.action || row.suggestion),
    }));
    let findings = await loadFeedback();

    // Ít nhận xét cụ thể: thêm nhận xét theo tiêu chí còn dưới mục tiêu, lấy từ giải thích điểm.
    if (new Set(findings.map((item) => item.skill)).size < MIN_SUGGESTIONS) {
      const weak = scores
        .filter((row) => row.explanation && !findings.some((item) => item.criterion === row.criterion))
        .sort((a, b) => Number(a.band ?? 10) - Number(b.band ?? 10))
        .filter((row) => row.band === null || Number(row.band) < target)
        .slice(0, MIN_SUGGESTIONS);
      let rank = findings.length;
      for (const row of weak)
        await db.query(
          `INSERT INTO feedback_items (run_id, criterion, source, priority_rank, title, kind, comment, explanation_en, skill_id)
           SELECT $1, $2, 'criterion-review', $3, $4, 'reflection', $5, $6,
                  (SELECT id FROM skills WHERE criterion = $2 AND code IN ('argument','cohesion','precision','sentence') LIMIT 1)`,
          [runId, row.criterion, ++rank, `Rà lại tiêu chí ${row.criterion}`, row.explanation_vi ?? row.explanation, row.explanation],
        );
      if (weak.length) findings = await loadFeedback();
    }

    // Không đề xuất lại bài đang chờ làm.
    const pending = await db.query(
      "SELECT practice_item_id FROM practice_attempts WHERE user_id = $1 AND status IN ('suggested','in_progress','saved')",
      [run.user_id],
    );
    const used = new Set<string>(pending.rows.map((row) => row.practice_item_id));
    const chosen: { itemId: string; feedbackId: string }[] = [];
    for (const finding of prioritiseFeedback(findings, bands)) {
      if (chosen.length >= MAX_SUGGESTIONS) break;
      const wanted = { skill: finding.skill, criterion: finding.criterion, level: suggestedLevel(finding.level, bands[finding.criterion], target) };
      // Hết bài chưa dùng thì chấp nhận lặp lại với bài đang chờ, nhưng không lặp trong cùng lượt.
      const item = chooseItem(items, wanted, used) ?? chooseItem(items, wanted, new Set(chosen.map((entry) => entry.itemId)));
      if (!item) continue;
      used.add(item.id);
      chosen.push({ itemId: item.id, feedbackId: finding.id });
    }
    for (const entry of chosen)
      await db.query(
        "INSERT INTO practice_attempts (user_id, practice_item_id, feedback_item_id) VALUES ($1, $2, $3)",
        [run.user_id, entry.itemId, entry.feedbackId],
      );
    return chosen.length;
  });
}

/** Bù gợi ý cho báo cáo mới nhất nếu chưa có (bài chấm trước khi có chức năng này, hoặc lần tạo trước bị lỗi). */
export async function ensureSuggestions(pool: Connectable & Queryable, userId: string) {
  const { rows } = await pool.query(
    `SELECT latest.id FROM (
        SELECT r.id FROM assessment_runs r JOIN submissions b ON b.id = r.submission_id
         WHERE b.user_id = $1 AND r.status = 'succeeded'
         ORDER BY b.submitted_at DESC, r.created_at DESC LIMIT 1) latest
      WHERE NOT EXISTS (SELECT 1 FROM practice_attempts a JOIN feedback_items f ON f.id = a.feedback_item_id
                         WHERE f.run_id = latest.id)`,
    [userId],
  );
  if (rows[0]) await suggestPractice(pool, rows[0].id);
}

export async function loadPractice(db: Queryable, userId: string): Promise<PracticeData> {
  const [attempts, skills, viewed] = await Promise.all([
    db.query(`${ATTEMPT} WHERE a.user_id = $1 ORDER BY a.created_at DESC, f.priority_rank, a.id LIMIT ${ATTEMPT_LIMIT}`, [userId]),
    db.query(
      `SELECT k.code, k.name, k.criterion, s.level, s.error_count, s.last_updated,
          (SELECT count(*)::int FROM practice_attempts a JOIN practice_items i ON i.id = a.practice_item_id
            WHERE a.user_id = s.user_id AND a.status = 'done' AND i.skill_id = k.id) AS completed
         FROM learner_skill_states s JOIN skills k ON k.id = s.skill_id
        WHERE s.user_id = $1 ORDER BY s.error_count DESC, s.level, k.code`,
      [userId],
    ),
    db.query("SELECT DISTINCT entity_id FROM learning_events WHERE user_id = $1 AND event_type = 'viewed' AND entity = 'submission'", [userId]),
  ]);
  return {
    attempts: attempts.rows.map(toAttempt),
    skills: skills.rows
      .filter((row) => (criterionIds as readonly string[]).includes(row.criterion))
      .map((row): SkillState => ({
        skill: row.code,
        name: row.name,
        criterion: row.criterion,
        level: Number(row.level),
        errorCount: row.error_count,
        completed: row.completed,
        updatedAt: new Date(row.last_updated).toISOString(),
      })),
    viewed: viewed.rows.map((row) => row.entity_id),
  };
}

export type OpenResult = { type: "ok"; attempt: Attempt } | { type: "not_found" } | { type: "unavailable" };

/** Học viên chọn luyện một nhận xét (hoặc luyện lại). Dùng lại lần làm đang mở nếu có. */
export async function openAttempt(pool: Connectable, userId: string, input: OpenAttemptInput): Promise<OpenResult> {
  return inTransaction(pool, async (db): Promise<OpenResult> => {
    await lockLearner(db, userId);
    let itemId: string;
    let feedbackId: string | null;
    if ("itemId" in input) {
      const items = await loadItems(db);
      if (!items.some((item) => item.id === input.itemId)) return { type: "unavailable" };
      const earlier = await db.query(
        `SELECT id FROM practice_attempts WHERE user_id = $1 AND practice_item_id = $2 AND feedback_item_id IS NULL
            AND status <> 'skipped' ORDER BY (status <> 'done') DESC, created_at DESC LIMIT 1`,
        [userId, input.itemId],
      );
      if (earlier.rows[0]) return { type: "ok", attempt: (await findAttempt(db, userId, earlier.rows[0].id))! };
      itemId = input.itemId;
      feedbackId = null;
    } else if ("attemptId" in input) {
      const previous = await findAttempt(db, userId, input.attemptId);
      if (!previous) return { type: "not_found" };
      if (isOpen(previous.status)) return { type: "ok", attempt: previous };
      if (!previous.content) return { type: "unavailable" };
      itemId = previous.itemId;
      feedbackId = previous.feedback?.id ?? null;
    } else {
      const feedback = (await db.query(
        `SELECT f.id, f.criterion, f.level, k.code AS skill, c.band, u.target_band
           FROM feedback_items f
           JOIN assessment_runs r ON r.id = f.run_id AND r.status = 'succeeded'
           JOIN submissions b ON b.id = r.submission_id
           JOIN users u ON u.id = b.user_id
           LEFT JOIN skills k ON k.id = f.skill_id
           LEFT JOIN criterion_scores c ON c.run_id = r.id AND c.criterion = f.criterion
          WHERE f.id = $1 AND b.user_id = $2`,
        [input.feedbackId, userId],
      )).rows[0];
      if (!feedback) return { type: "not_found" };
      // Ưu tiên lần đang mở, rồi lần mới nhất đã có (để xem lại bài đã làm).
      const earlier = await db.query(
        `SELECT id FROM practice_attempts WHERE user_id = $1 AND feedback_item_id = $2 AND status <> 'skipped'
          ORDER BY (status <> 'done') DESC, created_at DESC LIMIT 1`,
        [userId, feedback.id],
      );
      if (earlier.rows[0]) return { type: "ok", attempt: (await findAttempt(db, userId, earlier.rows[0].id))! };
      const skipped = await db.query(
        "SELECT practice_item_id FROM practice_attempts WHERE user_id = $1 AND feedback_item_id = $2",
        [userId, feedback.id],
      );
      const items = await loadItems(db);
      const wanted = {
        skill: feedback.skill ?? feedback.criterion,
        criterion: feedback.criterion,
        level: suggestedLevel(feedback.level, feedback.band === null ? null : Number(feedback.band),
          feedback.target_band === null ? DEFAULT_TARGET_BAND : Number(feedback.target_band)),
      };
      // Học viên chủ động chọn lại thì được mở cả bài đã bỏ qua khi không còn bài khác.
      const item = chooseItem(items, wanted, new Set(skipped.rows.map((row) => row.practice_item_id))) ?? chooseItem(items, wanted);
      if (!item) return { type: "unavailable" };
      itemId = item.id;
      feedbackId = feedback.id;
    }
    const { rows } = await db.query(
      "INSERT INTO practice_attempts (user_id, practice_item_id, feedback_item_id) VALUES ($1, $2, $3) RETURNING id",
      [userId, itemId, feedbackId],
    );
    return { type: "ok", attempt: (await findAttempt(db, userId, rows[0].id))! };
  });
}

export type ActionResult =
  | { type: "ok"; attempt: Attempt; replacement: Attempt | null }
  | { type: "not_found" }
  | { type: "unavailable" }
  | { type: "closed" }
  | { type: "incomplete" };

export async function updateAttempt(pool: Connectable, userId: string, attemptId: string, input: AttemptActionInput): Promise<ActionResult> {
  return inTransaction(pool, async (db): Promise<ActionResult> => {
    await lockLearner(db, userId);
    const current = await findAttempt(db, userId, attemptId);
    if (!current) return { type: "not_found" };
    if (current.status === "done") {
      // Gửi lại yêu cầu hoàn thành (mất mạng) trả về đúng kết quả đã lưu.
      return input.action === "complete" && input.response === current.response
        ? { type: "ok", attempt: current, replacement: null }
        : { type: "closed" };
    }
    if (!current.content) return { type: "unavailable" };
    if (input.action === "complete" && !canComplete(input.response, input.checks)) return { type: "incomplete" };

    const status = input.action === "complete" ? "done"
      : input.action === "save" ? "saved"
      : input.action === "skip" ? "skipped"
      : "in_progress";
    await db.query(
      `UPDATE practice_attempts SET status = $2, response_json = $3::jsonb, checklist_json = $4::jsonb,
          completed_at = CASE WHEN $2::text = 'done' THEN now() END
        WHERE id = $1`,
      [current.id, status, JSON.stringify({ text: input.response }), JSON.stringify({ checked: input.checks })],
    );
    if (status === "done" || status === "skipped") {
      // Bỏ qua lặp lại không ghi thêm sự kiện.
      if (status === "done" || current.status !== "skipped")
        await db.query(
          "INSERT INTO learning_events (user_id, event_type, entity, entity_id) VALUES ($1, $2, 'practice_item', $3)",
          [userId, status === "done" ? "completed" : "skipped", current.itemId],
        );
    }
    if (status === "done") {
      // Chỉ ghi thời điểm luyện; không tự nâng mức thành thạo.
      await db.query(
        `INSERT INTO learner_skill_states (user_id, skill_id)
         SELECT $1, skill_id FROM practice_items WHERE id = $2
         ON CONFLICT (user_id, skill_id) DO UPDATE SET last_updated = now()`,
        [userId, current.itemId],
      );
    }
    let replacement: Attempt | null = null;
    if (status === "skipped" && current.status !== "skipped" && current.feedback) {
      const tried = await db.query(
        `SELECT practice_item_id FROM practice_attempts
          WHERE user_id = $1 AND (feedback_item_id = $2 OR status IN ('suggested','in_progress','saved'))`,
        [userId, current.feedback.id],
      );
      const item = chooseItem(
        await loadItems(db),
        { skill: current.skill, criterion: current.criterion, level: current.level ?? "developing" },
        new Set(tried.rows.map((row) => row.practice_item_id)),
      );
      if (item) {
        const { rows } = await db.query(
          "INSERT INTO practice_attempts (user_id, practice_item_id, feedback_item_id) VALUES ($1, $2, $3) RETURNING id",
          [userId, item.id, current.feedback.id],
        );
        replacement = await findAttempt(db, userId, rows[0].id);
      }
    }
    return { type: "ok", attempt: (await findAttempt(db, userId, current.id))!, replacement };
  });
}
