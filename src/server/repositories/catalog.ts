import { z } from "zod";
import { exerciseContentSchema, type Catalog, type CatalogPrompt } from "../../domain/content";
import { criterionIds, levelIds, questionTypes } from "../../domain/models";
import type { Queryable } from "./queryable";

const promptRow = z.object({
  code: z.string(),
  version: z.number(),
  title: z.string(),
  prompt_text: z.string(),
  instruction: z.string(),
  topic: z.string(),
  question_type: z.enum(questionTypes),
  focus_criterion: z.enum(criterionIds),
  suggested_minutes: z.number(),
  difficulty: z.number().int().min(1).max(3).nullable(),
  source: z.string(),
  is_hidden: z.boolean(),
});
const skill = z.enum(["argument", "cohesion", "precision", "sentence"]);
const level = z.enum(levelIds);

/** Phiên bản đã duyệt mới nhất của mỗi đề. */
export async function loadPrompts(db: Queryable): Promise<CatalogPrompt[]> {
  const { rows } = await db.query(
    `SELECT * FROM (
       SELECT DISTINCT ON (code) code, version, title, prompt_text, instruction, topic,
              question_type, focus_criterion, suggested_minutes, difficulty, source, created_at,
              (is_hidden OR license_status = 'unknown') AS is_hidden
         FROM prompts
        WHERE review_status = 'approved'
        ORDER BY code, version DESC
     ) latest
     ORDER BY created_at, title`,
  );
  return rows.flatMap((raw) => {
    const parsed = promptRow.safeParse(raw);
    if (!parsed.success) {
      console.warn(`Bỏ qua đề không hợp lệ: ${raw.code}`, parsed.error.issues);
      return [];
    }
    const row = parsed.data;
    return [{
      id: row.code,
      title: row.title,
      text: row.prompt_text,
      instruction: row.instruction,
      topic: row.topic,
      type: row.question_type,
      focus: row.focus_criterion,
      minutes: row.suggested_minutes,
      source: row.source,
      version: `${row.version}.0`,
      available: !row.is_hidden,
      difficulty: row.difficulty,
    }];
  });
}

/** Với mỗi kỹ năng và mức, lấy bài luyện đã duyệt, đang hiện, mới nhất. */
export async function loadExercises(db: Queryable): Promise<Catalog["exercises"]> {
  const { rows } = await db.query(
    `SELECT DISTINCT ON (s.code, p.level) s.code AS skill, p.level, p.title, p.instruction, p.content_json
       FROM practice_items p JOIN skills s ON s.id = p.skill_id
      WHERE p.review_status = 'approved' AND NOT p.is_hidden
      ORDER BY s.code, p.level, p.created_at DESC, p.id`,
  );
  const exercises: Catalog["exercises"] = {};
  for (const row of rows) {
    const key = skill.safeParse(row.skill);
    const at = level.safeParse(row.level);
    const content = exerciseContentSchema.safeParse(row.content_json);
    // Danh mục này chỉ gồm bốn kỹ năng dùng cho báo cáo mẫu.
    if (!key.success) continue;
    if (!at.success || !content.success) {
      console.warn(`Bỏ qua bài luyện không hợp lệ: ${row.skill}/${row.level}`);
      continue;
    }
    (exercises[key.data] ??= {})[at.data] = { ...content.data, title: row.title, intro: row.instruction };
  }
  return exercises;
}

export async function loadCatalog(db: Queryable): Promise<Catalog> {
  const [prompts, exercises] = await Promise.all([loadPrompts(db), loadExercises(db)]);
  return { prompts, exercises };
}
