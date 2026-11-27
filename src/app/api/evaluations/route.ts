import { NextResponse } from "next/server";
import { z } from "zod";
import { getPrompt } from "@/data/prompts";
import { basicEvaluator } from "@/services/evaluator";
import { createLocalEvaluator, LocalEvaluationError } from "@/services/local-evaluator";
import { countWords } from "@/domain/models";
import { getAuth } from "@/auth/server";

const input = z.object({
  essay: z.string().trim().min(1).max(40000),
  promptId: z.string().max(80),
});
export async function POST(request: Request) {
  const session = await getAuth().api.getSession({ headers: request.headers });
  if (!session) return NextResponse.json({ error: "Vui lòng đăng nhập để nộp bài." }, {
    status: 401, headers: { "Cache-Control": "no-store" },
  });
  if (Number(request.headers.get("content-length") ?? 0) > 180000)
    return NextResponse.json({ error: "Nội dung quá dài." }, { status: 413 });
  let data: z.infer<typeof input>;
  try {
    const text = await request.text();
    if (new TextEncoder().encode(text).length > 180000)
      return NextResponse.json({ error: "Nội dung quá dài." }, { status: 413 });
    const parsed = input.safeParse(JSON.parse(text));
    if (!parsed.success || !getPrompt(parsed.data.promptId))
      return NextResponse.json(
        { error: "Bài viết hoặc mã đề không hợp lệ." },
        { status: 400 },
      );
    if (countWords(parsed.data.essay) < 10)
      return NextResponse.json(
        { error: "Hãy viết ít nhất 10 từ để có nội dung luyện tập." },
        { status: 400 },
      );
    data = parsed.data;
  } catch {
    return NextResponse.json(
      { error: "Không đọc được yêu cầu. Bản nháp của bạn vẫn được giữ lại." },
      { status: 400 },
    );
  }
  try {
    const evaluator = process.env.LLM_BASE_URL
      ? createLocalEvaluator(process.env.LLM_BASE_URL, process.env.LLM_API_TOKEN)
      : basicEvaluator;
    const evaluation = await evaluator.evaluate(data.essay, data.promptId);
    if (evaluation.provider === "local-mistral") {
      try {
        const { proofread } = await import("@/services/proofread");
        evaluation.proofreading = await proofread(data.essay);
      } catch (error) {
        console.warn("Essay proofreading failed", error);
      }
    }
    return NextResponse.json(evaluation, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof LocalEvaluationError ? error.message : "Chưa thể chấm bài. Bản nháp của bạn vẫn được giữ; hãy thử lại." }, {
      status: error instanceof LocalEvaluationError ? error.status : 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
}
