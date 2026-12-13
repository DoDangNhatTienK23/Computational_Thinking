// Gọi dịch vụ chấm Speaking của team AI (scripts/speaking_server.py). Dịch vụ chỉ nghe trên
// máy của nó và không có token, nên worker phải chạy cùng máy.
import { z } from "zod";

/** Chép lời trên CPU cộng tối đa hai lần gọi mô hình chấm (mỗi lần 60 giây). */
const ASSESS_TIMEOUT_MS = 240_000;

const assessment = z.looseObject({
  transcript: z.string().min(1),
  overallBand: z.number().min(1).max(9).multipleOf(0.5).nullable().optional(),
  criteria: z.looseObject({
    fluencyCoherence: z.looseObject({ band: z.number().min(0).max(9) }),
    lexicalResource: z.looseObject({ band: z.number().min(0).max(9) }),
    grammaticalRangeAccuracy: z.looseObject({ band: z.number().min(0).max(9) }),
  }),
  models: z.looseObject({ stt: z.string(), grader: z.string() }),
});

export class SpeakingServiceError extends Error {
  constructor(readonly code: string, readonly transient: boolean) {
    super(code);
  }
}

export interface Assessment { transcript: string; result: unknown; model: string; overallBand: number | null }

const extension = (mime: string) => (mime.includes("mp4") ? "mp4" : mime.includes("wav") ? "wav" : "webm");

export function createSpeakingClient(baseUrl: string) {
  const base = baseUrl.replace(/\/+$/, "");
  return {
    async ready(): Promise<boolean> {
      try {
        return (await fetch(`${base}/health`, { signal: AbortSignal.timeout(5000) })).ok;
      } catch {
        return false;
      }
    },
    async assess(input: { promptCode: string; mime: string; data: Buffer }): Promise<Assessment> {
      const form = new FormData();
      form.set("promptId", input.promptCode);
      form.set("audio", new Blob([new Uint8Array(input.data)], { type: input.mime }), `answer.${extension(input.mime)}`);
      let response: Response;
      let body: unknown;
      try {
        response = await fetch(`${base}/api/speaking/part2/assess`, { method: "POST", body: form, signal: AbortSignal.timeout(ASSESS_TIMEOUT_MS) });
        body = await response.json().catch(() => null);
      } catch {
        throw new SpeakingServiceError("service_unreachable", true);
      }
      if (!response.ok) {
        const code = (body as { code?: unknown } | null)?.code;
        // Lỗi 4xx là do chính bản ghi, gửi lại cũng vậy; 429 và 5xx thì thử lại được.
        throw new SpeakingServiceError(typeof code === "string" ? code : `http_${response.status}`, response.status === 429 || response.status >= 500);
      }
      const parsed = assessment.safeParse(body);
      if (!parsed.success) throw new SpeakingServiceError("invalid_format", false);
      return {
        transcript: parsed.data.transcript, result: parsed.data, overallBand: parsed.data.overallBand ?? null,
        model: `${parsed.data.models.stt} + ${parsed.data.models.grader}`,
      };
    },
  };
}
