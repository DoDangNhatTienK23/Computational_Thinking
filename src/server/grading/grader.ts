// Chọn dịch vụ chấm và xử lý từng lượt trong hàng chờ.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { z } from "zod";
import type { Evaluation } from "../../domain/models";
import { UNGRADABLE_INPUT } from "../../domain/submissions";
import { basicEvaluator } from "../../services/evaluator";
import { createLocalEvaluator, LocalEvaluationError } from "../../services/local-evaluator";
import { claimRun, completeRun, failRun, type ClaimedRun, type RunMeta } from "../repositories/assessment-queue";
import { suggestPractice } from "../repositories/practice";
import type { Connectable, Queryable } from "../repositories/queryable";
import { NoEvidenceError, toRecords } from "./records";

export interface Grader {
  provider: RunMeta["provider"];
  /** Thông tin phiên bản để ghi vào lượt chấm; null khi dịch vụ chấm chưa sẵn sàng. */
  ready(): Promise<Pick<RunMeta, "model" | "translationModel" | "promptVersion"> | null>;
  assess(essay: string, prompt: ClaimedRun["prompt"]): Promise<Evaluation>;
}

/** Kiểm tra cơ bản: không có band. Dùng khi máy không có AI. */
export const basicGrader: Grader = {
  provider: "basic-checks",
  ready: async () => ({ model: null, translationModel: null, promptVersion: null }),
  assess: (essay, prompt) => basicEvaluator.evaluate(essay, prompt.id),
};

const health = z.object({ status: z.literal("ready"), model: z.string(), translationModel: z.string().optional(), inputScreening: z.literal(true), topicCheck: z.literal(true) });
const promptFiles = ["scripts/local_ai_prompt.txt", "scripts/local_ai_feedback.txt", "scripts/local_ai_screen.txt", "scripts/local_ai_topic.txt"];

/** Mã phiên bản của các câu lệnh cho AI: đổi nội dung file thì mã đổi. */
function promptVersion() {
  const hash = createHash("sha256");
  for (const file of promptFiles) hash.update(readFileSync(file, "utf8").replace(/\r\n/g, "\n"));
  return `local-${hash.digest("hex").slice(0, 12)}`;
}

export function createLocalGrader(baseURL: string, token: string | undefined, request: typeof fetch = fetch): Grader {
  createLocalEvaluator(baseURL, token, request); // báo lỗi cấu hình ngay khi khởi động
  return {
    provider: "local-mistral",
    async ready() {
      try {
        const response = await request(new URL("/health", baseURL), { redirect: "error", signal: AbortSignal.timeout(5000) });
        const body = health.safeParse(await response.json());
        return response.ok && body.success
          ? { model: body.data.model, translationModel: body.data.translationModel ?? null, promptVersion: promptVersion() }
          : null;
      } catch {
        return null;
      }
    },
    async assess(essay, prompt) {
      const evaluation = await createLocalEvaluator(baseURL, token, request, () => prompt).evaluate(essay, prompt.id);
      try {
        const { proofread } = await import("../../services/proofread");
        evaluation.proofreading = await proofread(essay);
      } catch (error) {
        console.warn("Không kiểm tra được ngữ pháp của bài:", error instanceof Error ? error.message : error);
      }
      return evaluation;
    },
  };
}

/** Mã lỗi lưu vào lượt chấm và việc có nên tự thử lại hay không. */
export function classifyFailure(error: unknown): { code: string; transient: boolean } {
  if (error instanceof NoEvidenceError) return { code: "no_evidence", transient: false };
  if (error instanceof LocalEvaluationError) {
    if (error.code) return { code: error.code, transient: false };
    if (error.status === 504) return { code: "timeout", transient: true };
    if (error.status === 502) return { code: "invalid_schema", transient: false };
    if (error.status === 413 || error.status === 422) return { code: "rejected", transient: false };
    return { code: "unavailable", transient: true };
  }
  return { code: "internal", transient: true };
}

export type ProcessResult = "idle" | "succeeded" | "retry" | "failed" | "discarded";

function isClearlyUnassessable(essay: string): boolean {
  // shortcut: catch repeated placeholders and code-like strings until a content-quality check is calibrated.
  const tokens = essay.normalize("NFKC").toLowerCase()
    .replace(/&(?:nbsp|#0*32|#x0*20);/gi, " ")
    .replace(/\*/g, "")
    .match(/[\p{L}\p{N}]+/gu) ?? [];
  if (tokens.length >= 10 && tokens.every((token) => token === tokens[0])) return true;
  // Bài thật 250 từ thường có trên 40% là từ khác nhau; dưới 20% là chép lặp.
  if (tokens.length >= 50 && new Set(tokens).size / tokens.length < 0.2) return true;
  const codes = tokens.filter((token) => /\p{N}/u.test(token) && (token.match(/\p{L}/gu)?.length ?? 0) <= 4);
  return codes.length >= 5 && codes.length / tokens.length >= 0.75;
}

/** Nhận một lượt chấm đang chờ, chấm và lưu kết quả. */
export async function processNext(
  pool: Connectable & Queryable,
  grader: Grader,
  meta: NonNullable<Awaited<ReturnType<Grader["ready"]>>>,
  options: { userId?: string | null; onClaim?: (run: ClaimedRun | null) => void } = {},
): Promise<ProcessResult> {
  const run = await claimRun(pool, options.userId ?? null);
  if (!run) return "idle";
  options.onClaim?.(run);
  const started = Date.now();
  const timing = () => ({ provider: grader.provider, latencyMs: Date.now() - started });
  try {
    if (isClearlyUnassessable(run.essay)) return await failRun(pool, run, UNGRADABLE_INPUT, false, timing());
    let records;
    try {
      records = toRecords(run.essay, await grader.assess(run.essay, run.prompt));
    } catch (error) {
      const { code, transient } = classifyFailure(error);
      // Không ghi nội dung bài vào log.
      console.error(`Lượt chấm ${run.id} lỗi (${code}):`, error instanceof Error ? error.message : "không rõ");
      return await failRun(pool, run, code, transient, timing());
    }
    try {
      if (!(await completeRun(pool, run, records, { ...meta, ...timing() }))) return "discarded";
    } catch (error) {
      console.error(`Chưa lưu được kết quả lượt chấm ${run.id}:`, error instanceof Error ? error.message : error);
      return await failRun(pool, run, "save_failed", true, timing());
    }
    // Báo cáo đã lưu; gợi ý bài luyện lỗi thì web sẽ tạo bù khi học viên mở trang.
    try {
      await suggestPractice(pool, run.id);
    } catch (error) {
      console.error(`Chưa tạo được gợi ý bài luyện cho lượt ${run.id}:`, error instanceof Error ? error.message : error);
    }
    return "succeeded";
  } finally {
    options.onClaim?.(null);
  }
}
