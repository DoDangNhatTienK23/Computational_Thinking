import { MAX_RUNS_PER_SUBMISSION, UNGRADABLE_INPUT } from "@/domain/submissions";
import { failure, json, withLearner } from "@/server/api";
import { getPool } from "@/server/db";
import { reassess, viewSubmission } from "@/server/repositories/submissions";

const failures = {
  not_found: [404, "Không tìm thấy bài viết."],
  not_failed: [409, "Chỉ chấm lại được bài bị lỗi khi chấm."],
  limit: [429, `Bài này đã chấm đủ ${MAX_RUNS_PER_SUBMISSION} lượt.`],
  [UNGRADABLE_INPUT]: [422, "Hãy sửa nội dung rồi nộp thành bài mới để chấm band."],
} as const;

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return withLearner(request, async (userId) => {
    const { id } = await params;
    const result = await reassess(getPool(), userId, id);
    if (result === "queued") return json({ submission: await viewSubmission(getPool(), userId, id) });
    const [status, message] = failures[result];
    return failure(status, result, message);
  });
}
