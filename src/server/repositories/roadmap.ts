// Lộ trình tuần: roadmap_plans và roadmap_activities.
import { criteria, criterionIds, levelIds, type CriterionId } from "../../domain/models";
import { chooseItem, suggestedLevel } from "../../domain/practice";
import { PLAN_HISTORY, PLAN_TIME_ZONE, type ActivityStatus, type Plan, type PlanActivity, type Roadmap } from "../../domain/roadmap";
import { loadItems, lockLearner } from "./practice";
import { inTransaction, type Connectable, type Queryable } from "./queryable";

const MAX_PRACTICE = 3;
const MIN_PRACTICE = 2;
/** Ngày (theo múi giờ lớp học) của một mốc thời gian. */
const localDay = (column: string) => `(${column} AT TIME ZONE '${PLAN_TIME_ZONE}')::date`;
const inWeek = (column: string, week: string) => `${localDay(column)} >= ${week} AND ${localDay(column)} < ${week} + 7`;

export async function currentWeek(db: Queryable): Promise<string> {
  const { rows } = await db.query(
    `SELECT to_char(date_trunc('week', now() AT TIME ZONE '${PLAN_TIME_ZONE}'), 'YYYY-MM-DD') AS week`,
  );
  return rows[0].week;
}

/**
 * Cập nhật trạng thái hoạt động của một kế hoạch theo bài đã nộp và bài luyện đã làm trong tuần đó.
 * Hoạt động đã đánh dấu xong thì không bị hạ trạng thái.
 */
async function syncPlan(db: Queryable, userId: string, planId: string) {
  // Lần làm khớp hoạt động: cùng bài luyện và cùng nhận xét (alias t, a, p).
  const attempts = `FROM practice_attempts t WHERE t.user_id = p.user_id AND t.practice_item_id = a.practice_item_id
    AND t.feedback_item_id IS NOT DISTINCT FROM a.feedback_item_id`;
  const finished = `${attempts} AND t.status = 'done' AND ${inWeek("t.completed_at", "p.week_start")}`;
  const target = `p.id = a.plan_id AND p.id = $1 AND p.user_id = $2 AND a.activity_type = 'practice' AND a.status <> 'done'`;
  await db.query(
    `UPDATE roadmap_activities a SET status = 'done', completed_at = (SELECT min(t.completed_at) ${finished})
       FROM roadmap_plans p WHERE ${target} AND EXISTS (SELECT 1 ${finished})`,
    [planId, userId],
  );
  // Lần làm mới nhất đang lưu hoặc bỏ qua thì hoạt động theo trạng thái đó.
  const latest = `(SELECT t.status ${attempts} ORDER BY t.created_at DESC LIMIT 1)`;
  await db.query(
    `UPDATE roadmap_activities a SET status = CASE WHEN ${latest} IN ('saved','skipped') THEN ${latest} ELSE 'pending' END
       FROM roadmap_plans p WHERE ${target} AND ${latest} <> 'done'`,
    [planId, userId],
  );
  // Mỗi bài nộp trong tuần hoàn thành một hoạt động viết, theo thứ tự.
  await db.query(
    `WITH plan AS (SELECT id, week_start FROM roadmap_plans WHERE id = $1 AND user_id = $2),
       written AS (SELECT count(*)::int AS n FROM submissions s, plan WHERE s.user_id = $2 AND ${inWeek("s.submitted_at", "plan.week_start")}),
       slots AS (SELECT a.id, row_number() OVER (ORDER BY a.order_no, a.id) AS slot
                   FROM roadmap_activities a, plan WHERE a.plan_id = plan.id AND a.activity_type = 'write')
     UPDATE roadmap_activities a SET status = 'done', completed_at = COALESCE(a.completed_at, now())
       FROM slots, written WHERE a.id = slots.id AND slots.slot <= written.n AND a.status <> 'done'`,
    [planId, userId],
  );
}

interface NewActivity {
  type: "write" | "practice" | "guide";
  itemId: string | null;
  feedbackId: string | null;
  promptId: string | null;
  level: string | null;
  reason: string;
}

/** Hoạt động đề xuất từ bài luyện đang chờ, kỹ năng còn yếu và một đề viết mới. */
async function proposeActivities(db: Queryable, userId: string, sourceId: string | null) {
  const target = (await db.query("SELECT target_band FROM users WHERE id = $1", [userId])).rows[0]?.target_band;
  const targetBand = target === null || target === undefined ? 7.5 : Number(target);
  const latest = (await db.query(
    `SELECT b.id AS submission_id, r.id AS run_id FROM assessment_runs r JOIN submissions b ON b.id = r.submission_id
      WHERE b.user_id = $1 AND r.status = 'succeeded' AND ($2::uuid IS NULL OR b.id = $2)
      ORDER BY b.submitted_at DESC, r.created_at DESC LIMIT 1`,
    [userId, sourceId],
  )).rows[0];
  const scores = latest
    ? (await db.query("SELECT criterion, band FROM criterion_scores WHERE run_id = $1 AND band IS NOT NULL ORDER BY band", [latest.run_id])).rows
    : [];
  const weakest: CriterionId | null = scores[0]?.criterion ?? null;
  const items = await loadItems(db);

  const practice: NewActivity[] = [];
  const usedItems = new Set<string>();
  // Bài luyện đang chờ, ưu tiên của bài viết được chọn.
  const waiting = (await db.query(
    `SELECT t.practice_item_id, t.feedback_item_id, i.level, f.criterion, f.title, r.submission_id
       FROM practice_attempts t
       JOIN practice_items i ON i.id = t.practice_item_id
       JOIN feedback_items f ON f.id = t.feedback_item_id
       JOIN assessment_runs r ON r.id = f.run_id
      WHERE t.user_id = $1 AND t.status IN ('suggested','in_progress','saved')
        AND ($2::uuid IS NULL OR r.submission_id = $2)
      ORDER BY (r.submission_id = $3::uuid) DESC NULLS LAST, t.created_at DESC, f.priority_rank`,
    [userId, sourceId, latest?.submission_id ?? null],
  )).rows;
  const available = new Set(items.map((item) => item.id));
  for (const row of waiting) {
    if (practice.length >= MAX_PRACTICE) break;
    if (usedItems.has(row.practice_item_id) || !available.has(row.practice_item_id)) continue;
    usedItems.add(row.practice_item_id);
    practice.push({
      type: "practice", itemId: row.practice_item_id, feedbackId: row.feedback_item_id, promptId: null, level: row.level,
      reason: `Luyện theo nhận xét ${criteria[row.criterion as CriterionId].short.toLowerCase()}: ${String(row.title).slice(0, 160)}`,
    });
  }
  // Chưa đủ bài từ nhận xét: bổ sung theo kỹ năng được nhắc nhiều nhất.
  if (practice.length < MIN_PRACTICE && !sourceId) {
    const weak = (await db.query(
      `SELECT k.code, k.name, k.criterion, s.level, s.error_count FROM learner_skill_states s JOIN skills k ON k.id = s.skill_id
        WHERE s.user_id = $1 AND s.error_count > 0 ORDER BY s.error_count DESC, s.level, k.code`,
      [userId],
    )).rows;
    for (const skill of weak) {
      if (practice.length >= MIN_PRACTICE) break;
      const item = chooseItem(items, {
        skill: skill.code, criterion: skill.criterion,
        level: suggestedLevel(null, Number(skill.level) || null, targetBand),
      }, usedItems);
      if (!item) continue;
      usedItems.add(item.id);
      practice.push({
        type: "practice", itemId: item.id, feedbackId: null, promptId: null, level: item.level,
        reason: `Kỹ năng “${skill.name}” được nhắc ${skill.error_count} lần trong nhận xét bài viết.`,
      });
    }
  }

  // Một đề chưa làm, ưu tiên đề nhấn vào tiêu chí đang thấp nhất.
  const prompt = (await db.query(
    `SELECT p.id FROM (SELECT DISTINCT ON (code) * FROM prompts WHERE review_status = 'approved' ORDER BY code, version DESC) p
      WHERE NOT p.is_hidden AND p.license_status <> 'unknown'
      ORDER BY EXISTS (SELECT 1 FROM writing_sessions w JOIN prompts q ON q.id = w.prompt_id
                        WHERE w.user_id = $1 AND q.code = p.code AND w.status = 'submitted'),
               (p.focus_criterion = $2) DESC NULLS LAST, p.difficulty NULLS LAST, p.code
      LIMIT 1`,
    [userId, weakest],
  )).rows[0];
  const write: NewActivity = {
    type: "write", itemId: null, feedbackId: null, promptId: prompt?.id ?? null, level: null,
    reason: latest
      ? "Viết một bài mới để kiểm tra việc áp dụng điều vừa luyện."
      : "Viết bài đầu tiên để nhận phản hồi và biết nên luyện gì.",
  };
  const guide: NewActivity = {
    type: "guide", itemId: null, feedbackId: null, promptId: null, level: null,
    reason: "Hiểu bốn tiêu chí trước khi tự đọc lại bài viết.",
  };
  return {
    targetBand,
    sourceId: (latest?.submission_id as string | undefined) ?? null,
    goal: weakest
      ? `Cải thiện ${criteria[weakest].short.toLowerCase()} và áp dụng vào một bài viết mới.`
      : latest ? "Luyện theo nhận xét gần nhất và viết thêm một bài." : "Làm quen quy trình viết, đọc phản hồi và luyện tập.",
    activities: latest ? [...practice, write] : [write, ...practice, guide],
  };
}

/** Tạo hoặc dựng lại kế hoạch của một tuần, giữ các hoạt động đã làm. */
async function buildPlan(db: Queryable, userId: string, week: string, sourceId: string | null) {
  const proposal = await proposeActivities(db, userId, sourceId);
  const { rows } = await db.query(
    `INSERT INTO roadmap_plans (user_id, week_start, source_submission_id, goal, target_band, status)
     VALUES ($1, $2, $3, $4, $5, 'active')
     ON CONFLICT (user_id, week_start) DO UPDATE SET source_submission_id = EXCLUDED.source_submission_id,
       goal = EXCLUDED.goal, target_band = EXCLUDED.target_band, status = 'active'
     RETURNING id`,
    // Cột target_band chỉ nhận 4.0–9.0.
    [userId, week, proposal.sourceId, proposal.goal, Math.min(9, Math.max(4, proposal.targetBand))],
  );
  const planId = rows[0].id;
  await db.query("DELETE FROM roadmap_activities WHERE plan_id = $1 AND status <> 'done'", [planId]);
  const kept = (await db.query(
    "SELECT id, activity_type, practice_item_id, feedback_item_id FROM roadmap_activities WHERE plan_id = $1 ORDER BY order_no, id",
    [planId],
  )).rows;
  let order = 0;
  for (const row of kept) await db.query("UPDATE roadmap_activities SET order_no = $2 WHERE id = $1", [row.id, ++order]);
  for (const activity of proposal.activities) {
    const done = kept.some((row) => row.activity_type === activity.type
      && (activity.type !== "practice" || (row.practice_item_id === activity.itemId && row.feedback_item_id === activity.feedbackId)));
    if (done) continue;
    await db.query(
      `INSERT INTO roadmap_activities (plan_id, activity_type, practice_item_id, feedback_item_id, prompt_id, level, reason, order_no)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [planId, activity.type, activity.itemId, activity.feedbackId, activity.promptId, activity.level, activity.reason, ++order],
    );
  }
  await syncPlan(db, userId, planId);
}

async function readPlan(db: Queryable, userId: string, week: string): Promise<Plan | null> {
  const plan = (await db.query(
    "SELECT id, goal, target_band, source_submission_id FROM roadmap_plans WHERE user_id = $1 AND week_start = $2",
    [userId, week],
  )).rows[0];
  if (!plan) return null;
  const { rows } = await db.query(
    `SELECT a.id, a.activity_type, a.status, a.level, a.reason, a.feedback_item_id, p.code AS prompt_code,
        i.id AS item_id, i.title, i.minutes, k.criterion,
        (i.review_status = 'approved' AND NOT i.is_hidden AND i.license_status <> 'unknown') AS available,
        f.criterion AS feedback_criterion,
        (SELECT t.id FROM practice_attempts t WHERE t.user_id = $2 AND t.practice_item_id = a.practice_item_id
            AND t.feedback_item_id IS NOT DISTINCT FROM a.feedback_item_id
          ORDER BY t.created_at DESC LIMIT 1) AS attempt_id,
        -- Dữ liệu cũ có thể chỉ nối hoạt động với nhận xét.
        (SELECT t.id FROM practice_attempts t WHERE t.user_id = $2 AND a.practice_item_id IS NULL
            AND t.feedback_item_id = a.feedback_item_id ORDER BY t.created_at DESC LIMIT 1) AS feedback_attempt_id
       FROM roadmap_activities a
       LEFT JOIN prompts p ON p.id = a.prompt_id
       LEFT JOIN practice_items i ON i.id = a.practice_item_id
       LEFT JOIN skills k ON k.id = i.skill_id
       LEFT JOIN feedback_items f ON f.id = a.feedback_item_id
      WHERE a.plan_id = $1 ORDER BY a.order_no, a.id`,
    [plan.id, userId],
  );
  return {
    week,
    goal: plan.goal ?? "",
    targetBand: plan.target_band === null ? null : Number(plan.target_band),
    sourceSubmissionId: plan.source_submission_id,
    activities: rows.map((row): PlanActivity => ({
      id: row.id,
      type: row.activity_type,
      status: row.status as ActivityStatus,
      level: (levelIds as readonly string[]).includes(row.level) ? row.level : null,
      reason: row.reason ?? "",
      promptCode: row.prompt_code,
      practice: row.item_id && (criterionIds as readonly string[]).includes(row.criterion) ? {
        itemId: row.item_id,
        title: row.title,
        criterion: row.feedback_criterion ?? row.criterion,
        minutes: row.minutes,
        available: row.available,
      } : null,
      feedbackId: row.feedback_item_id,
      attemptId: row.attempt_id ?? row.feedback_attempt_id,
    })),
  };
}

/**
 * Kế hoạch của một tuần (mặc định tuần này). Tuần này chưa có kế hoạch thì tạo mới;
 * kế hoạch của các tuần trước được chốt trạng thái.
 */
export async function loadRoadmap(pool: Connectable, userId: string, week?: string): Promise<Roadmap> {
  return inTransaction(pool, async (db) => {
    await lockLearner(db, userId);
    const now = await currentWeek(db);
    const active = await db.query(
      "SELECT id, week_start < $2::date AS past FROM roadmap_plans WHERE user_id = $1 AND status = 'active'",
      [userId, now],
    );
    for (const plan of active.rows) {
      await syncPlan(db, userId, plan.id);
      if (plan.past) await db.query("UPDATE roadmap_plans SET status = 'completed' WHERE id = $1", [plan.id]);
    }
    const existing = await db.query("SELECT 1 FROM roadmap_plans WHERE user_id = $1 AND week_start = $2", [userId, now]);
    if (!existing.rows[0]) await buildPlan(db, userId, now, null);
    const weeks = await db.query(
      `SELECT to_char(week_start, 'YYYY-MM-DD') AS week FROM roadmap_plans
        WHERE user_id = $1 ORDER BY week_start DESC LIMIT ${PLAN_HISTORY}`,
      [userId],
    );
    return {
      currentWeek: now,
      weeks: weeks.rows.map((row) => row.week),
      plan: await readPlan(db, userId, week ?? now),
    };
  });
}

/** Dựng lại kế hoạch tuần này theo một bài viết đã chọn, mặc định theo báo cáo mới nhất. */
export async function regenerateRoadmap(pool: Connectable, userId: string, submissionId?: string): Promise<Roadmap | "not_found"> {
  const created = await inTransaction(pool, async (db) => {
    await lockLearner(db, userId);
    const now = await currentWeek(db);
    const source = submissionId ?? null;
    if (source) {
      const owned = await db.query(
        `SELECT 1 FROM submissions b WHERE b.id = $1 AND b.user_id = $2
            AND EXISTS (SELECT 1 FROM assessment_runs r WHERE r.submission_id = b.id AND r.status = 'succeeded')`,
        [source, userId],
      );
      if (!owned.rows[0]) return false;
    }
    await buildPlan(db, userId, now, source);
    return true;
  });
  return created ? loadRoadmap(pool, userId) : "not_found";
}
