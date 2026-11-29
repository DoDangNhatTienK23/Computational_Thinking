import { isWeek, regenerateInput } from "@/domain/roadmap";
import { failure, json, withLearner } from "@/server/api";
import { getPool } from "@/server/db";
import { currentWeek, loadRoadmap, regenerateRoadmap } from "@/server/repositories/roadmap";

type Context = { params: Promise<{ week: string }> };
/** `current` hoặc ngày thứ Hai dạng YYYY-MM-DD. */
const parseWeek = async (context: Context) => {
  const { week } = await context.params;
  return week === "current" ? { week: undefined } : isWeek(week) ? { week } : null;
};

export async function GET(request: Request, context: Context) {
  return withLearner(request, async (userId) => {
    const wanted = await parseWeek(context);
    if (!wanted) return failure(422, "invalid_week", "Tuần không hợp lệ.");
    return json(await loadRoadmap(getPool(), userId, wanted.week));
  });
}

/** Cập nhật kế hoạch của tuần này; tuần đã qua chỉ để xem. */
export async function POST(request: Request, context: Context) {
  return withLearner(request, async (userId) => {
    const wanted = await parseWeek(context);
    const parsed = regenerateInput.safeParse(await request.json().catch(() => null));
    if (!wanted || !parsed.success) return failure(422, "invalid", "Yêu cầu cập nhật lộ trình không hợp lệ.");
    if (wanted.week && wanted.week !== await currentWeek(getPool()))
      return failure(409, "past_week", "Chỉ cập nhật được kế hoạch của tuần này.");
    const result = await regenerateRoadmap(getPool(), userId, parsed.data.submissionId);
    return result === "not_found" ? failure(404, "not_found", "Không tìm thấy báo cáo.") : json(result);
  });
}
