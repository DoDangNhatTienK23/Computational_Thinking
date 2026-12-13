import { getListeningFullTest, resolveFullTestParts } from "../../data/listening";
import {
  evaluateListeningSession,
  listeningPartScoreSchema,
  type ListeningDataResponse,
  type ListeningDraftInput,
  type ListeningFullTestAttempt,
  type ListeningFullTestDraft,
  type ListeningLayout,
  type ListeningMode,
  type ListeningPart,
  type SubmitListeningAttemptInput,
} from "../../domain/listening";
import { inTransaction, type Connectable, type Queryable } from "./queryable";

const MAX_ATTEMPTS_RETURNED = 50;

/** Mã lỗi Postgres 42P01 (undefined_table): bảng listening chưa được tạo bằng migration 001. */
export function isMissingListeningTableError(error: unknown): boolean {
  return Boolean(
    error &&
      typeof error === "object" &&
      "code" in error &&
      (error as { code?: unknown }).code === "42P01",
  );
}

function normalizeParts(raw: unknown): ListeningPart[] {
  if (!Array.isArray(raw)) return [1, 2, 3, 4];
  const valid = raw
    .map((n) => Number(n))
    .filter((n): n is ListeningPart => n === 1 || n === 2 || n === 3 || n === 4);
  const unique = [...new Set(valid)].sort((a, b) => a - b);
  return unique.length ? unique : [1, 2, 3, 4];
}

function toStringRecord(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === "string") out[k] = v;
  }
  return out;
}

function toStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === "string");
}

function mapDraftRow(row: Record<string, unknown>): ListeningFullTestDraft {
  return {
    answers: toStringRecord(row.answers_json),
    flaggedIds: toStringArray(row.flagged_ids_json),
    activePartIndex: Number(row.active_part_index ?? 0),
    mode: (row.mode === "practice" ? "practice" : "exam") as ListeningMode,
    layout: (row.layout === "classic" ? "classic" : "v2") as ListeningLayout,
    selectedParts: normalizeParts(row.selected_parts),
    timeLimitMinutes:
      row.time_limit_minutes === null || row.time_limit_minutes === undefined
        ? null
        : Number(row.time_limit_minutes),
    elapsedSeconds: Number(row.elapsed_seconds ?? 0),
    notes: typeof row.notes === "string" ? row.notes : "",
    updatedAt:
      row.updated_at instanceof Date
        ? row.updated_at.toISOString()
        : String(row.updated_at ?? new Date().toISOString()),
  };
}

function mapAttemptRow(row: Record<string, unknown>): ListeningFullTestAttempt | null {
  const parsedScores = listeningPartScoreSchema.array().min(1).max(4).safeParse(row.part_scores_json);
  if (!parsedScores.success) return null;
  return {
    id: String(row.id),
    testId: String(row.test_id),
    mode: (row.mode === "practice" ? "practice" : "exam") as ListeningMode,
    isFullTest: Boolean(row.is_full_test),
    answers: toStringRecord(row.answers_json),
    totalCorrect: Number(row.total_correct),
    totalQuestions: Number(row.total_questions),
    accuracyPct: Number(row.accuracy_pct),
    estimatedBand: Number(row.estimated_band),
    elapsedSeconds: Number(row.elapsed_seconds ?? 0),
    partScores: parsedScores.data,
    completedAt:
      row.completed_at instanceof Date
        ? row.completed_at.toISOString()
        : String(row.completed_at ?? new Date().toISOString()),
  };
}

/** Tải toàn bộ nháp và 50 lượt luyện nghe gần nhất của học viên. Nếu chưa chạy migration, trả persisted: false. */
export async function loadListeningData(
  db: Queryable,
  userId: string,
): Promise<ListeningDataResponse> {
  try {
    const [draftRows, attemptRows] = await Promise.all([
      db.query(
        `SELECT test_id, mode, layout, selected_parts, active_part_index,
                time_limit_minutes, elapsed_seconds, answers_json, flagged_ids_json,
                notes, updated_at
           FROM listening_drafts
          WHERE user_id = $1
          ORDER BY updated_at DESC`,
        [userId],
      ),
      db.query(
        `SELECT id, test_id, mode, is_full_test, total_correct, total_questions,
                accuracy_pct, estimated_band, elapsed_seconds, answers_json,
                part_scores_json, completed_at
           FROM listening_attempts
          WHERE user_id = $1
          ORDER BY completed_at DESC
          LIMIT $2`,
        [userId, MAX_ATTEMPTS_RETURNED],
      ),
    ]);

    const drafts: Record<string, ListeningFullTestDraft> = {};
    for (const row of draftRows.rows) {
      drafts[String(row.test_id)] = mapDraftRow(row);
    }

    const attempts: ListeningFullTestAttempt[] = [];
    for (const row of attemptRows.rows) {
      const mapped = mapAttemptRow(row);
      if (mapped) attempts.push(mapped);
    }

    return { persisted: true, drafts, attempts };
  } catch (error) {
    if (isMissingListeningTableError(error)) {
      return { persisted: false, drafts: {}, attempts: [] };
    }
    throw error;
  }
}

export type SaveDraftResult =
  | { type: "ok"; draft: ListeningFullTestDraft }
  | { type: "not_found" }
  | { type: "unmigrated" };

export async function saveListeningDraft(
  db: Queryable,
  userId: string,
  testId: string,
  input: ListeningDraftInput,
): Promise<SaveDraftResult> {
  if (!getListeningFullTest(testId)) return { type: "not_found" };
  const selectedParts = normalizeParts(input.selectedParts);
  try {
    const { rows } = await db.query(
      `INSERT INTO listening_drafts (
          user_id, test_id, mode, layout, selected_parts, active_part_index,
          time_limit_minutes, elapsed_seconds, answers_json, flagged_ids_json, notes, updated_at
       ) VALUES ($1, $2, $3, $4, $5::smallint[], $6, $7, $8, $9::jsonb, $10::jsonb, $11, now())
       ON CONFLICT (user_id, test_id) DO UPDATE SET
          mode = EXCLUDED.mode,
          layout = EXCLUDED.layout,
          selected_parts = EXCLUDED.selected_parts,
          active_part_index = EXCLUDED.active_part_index,
          time_limit_minutes = EXCLUDED.time_limit_minutes,
          elapsed_seconds = EXCLUDED.elapsed_seconds,
          answers_json = EXCLUDED.answers_json,
          flagged_ids_json = EXCLUDED.flagged_ids_json,
          notes = EXCLUDED.notes,
          updated_at = now()
       RETURNING test_id, mode, layout, selected_parts, active_part_index,
                 time_limit_minutes, elapsed_seconds, answers_json, flagged_ids_json,
                 notes, updated_at`,
      [
        userId,
        testId,
        input.mode,
        input.layout,
        selectedParts,
        input.activePartIndex,
        input.timeLimitMinutes,
        input.elapsedSeconds,
        JSON.stringify(input.answers),
        JSON.stringify(input.flaggedIds),
        input.notes,
      ],
    );
    return { type: "ok", draft: mapDraftRow(rows[0]) };
  } catch (error) {
    if (isMissingListeningTableError(error)) return { type: "unmigrated" };
    throw error;
  }
}

export async function deleteListeningDraft(
  db: Queryable,
  userId: string,
  testId: string,
): Promise<{ persisted: boolean }> {
  try {
    await db.query(
      "DELETE FROM listening_drafts WHERE user_id = $1 AND test_id = $2",
      [userId, testId],
    );
    return { persisted: true };
  } catch (error) {
    if (isMissingListeningTableError(error)) return { persisted: false };
    throw error;
  }
}

export type SubmitAttemptResult =
  | { type: "ok"; attempt: ListeningFullTestAttempt }
  | { type: "not_found" }
  | { type: "unmigrated" };

/**
 * Chấm lại đáp án ngay trên máy chủ (không tin điểm từ client), lưu listening_attempts,
 * xóa nháp listening_drafts tương ứng và ghi learning_events trong cùng một transaction.
 */
export async function submitListeningAttempt(
  pool: Connectable,
  userId: string,
  input: SubmitListeningAttemptInput,
): Promise<SubmitAttemptResult> {
  const test = getListeningFullTest(input.testId);
  if (!test) return { type: "not_found" };
  const allParts = resolveFullTestParts(test);
  if (allParts.length !== 4) return { type: "not_found" };

  const selectedParts = normalizeParts(input.selectedParts);
  const graded = evaluateListeningSession(test, allParts, selectedParts, input.answers);
  const isFullTest = selectedParts.length === 4 && graded.totalQuestions === 40;

  try {
    const attempt = await inTransaction(pool, async (db) => {
      const { rows } = await db.query(
        `INSERT INTO listening_attempts (
            user_id, test_id, mode, is_full_test, total_correct, total_questions,
            accuracy_pct, estimated_band, elapsed_seconds, answers_json, part_scores_json
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11::jsonb)
         RETURNING id, test_id, mode, is_full_test, total_correct, total_questions,
                   accuracy_pct, estimated_band, elapsed_seconds, answers_json,
                   part_scores_json, completed_at`,
        [
          userId,
          test.id,
          input.mode,
          isFullTest,
          graded.totalCorrect,
          graded.totalQuestions,
          graded.accuracyPct,
          graded.estimatedBand,
          input.elapsedSeconds,
          JSON.stringify(input.answers),
          JSON.stringify(graded.partScores),
        ],
      );
      const inserted = mapAttemptRow(rows[0]);
      if (!inserted) throw new Error("Failed to map inserted listening attempt");

      await db.query(
        "DELETE FROM listening_drafts WHERE user_id = $1 AND test_id = $2",
        [userId, test.id],
      );
      await db.query(
        `INSERT INTO learning_events (user_id, event_type, entity, entity_id)
         VALUES ($1, 'completed', 'listening_attempt', $2)`,
        [userId, inserted.id],
      );
      return inserted;
    });
    return { type: "ok", attempt };
  } catch (error) {
    if (isMissingListeningTableError(error)) return { type: "unmigrated" };
    throw error;
  }
}
