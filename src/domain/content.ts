import { z } from "zod";
import type { Finding, LevelId, Prompt } from "./models";

/** Nội dung dùng chung (đề, bài luyện) đọc từ cơ sở dữ liệu. */
export const exerciseContentSchema = z.object({
  steps: z.array(z.string()),
  starter: z.string(),
  checklist: z.array(z.string()).length(3),
  example: z.string(),
  transferPrompt: z.string(),
  focus: z.array(z.string()).min(1),
  references: z.array(z.object({ label: z.string(), url: z.url({ protocol: /^https?$/ }) })).optional(),
});
export type Exercise = z.infer<typeof exerciseContentSchema> & { title: string; intro: string };

export interface CatalogPrompt extends Prompt {
  /** false khi đề đã bị ẩn: vẫn hiện trong lịch sử nhưng không bắt đầu bài mới. */
  available: boolean;
  /** 1 dễ, 2 trung bình, 3 khó; null khi chưa gán. */
  difficulty: number | null;
}
export interface Catalog {
  prompts: CatalogPrompt[];
  exercises: Partial<Record<Finding["skill"], Partial<Record<LevelId, Exercise>>>>;
}
