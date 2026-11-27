import { evaluationSchema } from "../domain/models";
import type { Evaluator } from "./evaluator";

export function createHttpEvaluator(request: typeof fetch = fetch): Evaluator {
  return {
    async evaluate(essay, promptId) {
      const response = await request("/api/evaluations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ essay, promptId }),
        signal: AbortSignal.timeout(330000),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const message =
          typeof result === "object" && result !== null &&
          "error" in result && typeof result.error === "string"
            ? result.error
            : "Chưa thể kiểm tra bài.";
        throw new Error(message);
      }
      return evaluationSchema.parse(result);
    },
  };
}

export const httpEvaluator = createHttpEvaluator();
