import { z } from "zod";
import { getPrompt } from "../data/prompts";
import { criterionIds, mistralFeedbackSchema, paragraphs, type Finding } from "../domain/models";
import { UNGRADABLE_INPUT } from "../domain/submissions";
import type { Evaluator } from "./evaluator";

const band = z.number().min(0).max(9).multipleOf(0.5);
const annotation = z.object({
  criterion: z.enum(criterionIds),
  evidence: z.string().trim().min(4).max(1800),
  suggestion: z.string().trim().max(1800),
});
const responseSchema = mistralFeedbackSchema.extend({
  scores: z.object({ TR: band, CC: band, LR: band, GRA: band }),
  overall: band,
  annotations: z.array(z.unknown()),
  rawFeedback: z.string().min(1),
  // null hoặc thiếu: chưa kiểm tra được, vẫn chấm bình thường.
  topicCheck: z.enum(["ON_TOPIC", "OFF_TOPIC"]).nullish().catch(null),
});
const skills = { TR: "argument", CC: "cohesion", LR: "precision", GRA: "sentence" } as const;

export class LocalEvaluationError extends Error {
  constructor(message: string, readonly status = 503, readonly code?: "no_evidence" | typeof UNGRADABLE_INPUT) { super(message); }
}

export function createLocalEvaluator(
  baseURL: string, token: string | undefined, request: typeof fetch = fetch,
  findPrompt: (id: string) => { text: string; instruction: string } | undefined = getPrompt,
): Evaluator {
  let origin: URL;
  try { origin = new URL(baseURL); } catch { throw new LocalEvaluationError("LLM_BASE_URL trong .env.local không hợp lệ."); }
  if (origin.protocol !== "http:" || !["127.0.0.1", "localhost"].includes(origin.hostname) || origin.username || origin.password || origin.search || origin.hash || origin.pathname !== "/")
    throw new LocalEvaluationError("AI thử nghiệm chỉ hỗ trợ địa chỉ HTTP trên máy này.");
  if (!token || token.length < 32) throw new LocalEvaluationError("Chưa cấu hình LLM_API_TOKEN trong .env.local.");
  return {
    async evaluate(essay, promptId) {
      const prompt = findPrompt(promptId);
      if (!prompt) throw new LocalEvaluationError("Đề bài không hợp lệ.", 400);
      let response: Response;
      try {
        response = await request(new URL("/evaluate", origin), {
          method: "POST", redirect: "error", cache: "no-store",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({ essay, prompt: `${prompt.text}\n${prompt.instruction}` }),
          signal: AbortSignal.timeout(300000),
        });
      } catch (error) {
        if (error instanceof Error && ["TimeoutError", "AbortError"].includes(error.name))
          throw new LocalEvaluationError("AI chấm quá lâu.", 504);
        throw new LocalEvaluationError("Không kết nối được AI local. Hãy chạy npm run ai:serve rồi thử lại.");
      }
      if (!response.ok) {
        const body: unknown = await response.json().catch(() => null);
        const rejection = z.object({ detail: z.object({ code: z.literal(UNGRADABLE_INPUT), message: z.string().max(500) }) }).safeParse(body);
        if (response.status === 422 && rejection.success)
          throw new LocalEvaluationError(rejection.data.detail.message, 422, UNGRADABLE_INPUT);
        const detail = z.object({ detail: z.string().max(500) }).safeParse(body);
        throw new LocalEvaluationError(detail.success ? detail.data.detail : "AI local chưa chấm được bài. Hãy kiểm tra dịch vụ và thử lại.", [413, 422, 502, 503].includes(response.status) ? response.status : 503);
      }
      const parsed = responseSchema.safeParse(await response.json().catch(() => null));
      if (!parsed.success) throw new LocalEvaluationError("AI trả kết quả không hợp lệ.", 502);
      const result = parsed.data;
      const blocks = paragraphs(essay);
      const findings: Finding[] = [];
      for (const entry of result.annotations) {
        const item = annotation.safeParse(entry);
        if (!item.success) continue;
        const note = item.data;
        const original = result.feedback[note.criterion];
        const paragraph = blocks.findIndex((block) => block.includes(note.evidence)) + 1;
        if (!paragraph || essay.indexOf(note.evidence) !== essay.lastIndexOf(note.evidence) || !original.includes(note.evidence)) continue;
        if (note.suggestion && !original.includes(note.suggestion)) continue;
        if (findings.some((finding) => finding.criterion === note.criterion && finding.evidence === note.evidence)) continue;
        findings.push({
          ...note, paragraph, id: `${note.criterion}-quote-${findings.length + 1}`,
          title: note.evidence, explanation: original, action: "", kind: "observation", skill: skills[note.criterion],
        });
      }
      if (result.annotations.length > 0 && findings.length === 0)
        throw new LocalEvaluationError("Không nhận xét nào có đoạn trích trong bài.", 502, "no_evidence");
      return {
        provider: "local-mistral", rubricVersion: "task2-reference-1.0",
        overall: result.overall,
        scores: result.scores,
        summary: result.translations.overall ?? result.feedback.overall,
        rawFeedback: result.rawFeedback,
        mistralFeedback: { feedback: result.feedback, translations: result.translations },
        findings,
        ...(result.topicCheck ? { topicCheck: result.topicCheck } : {}),
      };
    },
  };
}
