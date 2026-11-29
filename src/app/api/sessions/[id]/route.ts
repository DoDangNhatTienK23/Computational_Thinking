import { actionInput } from "@/domain/writing";
import { failure, json, withLearner } from "@/server/api";
import { getPool } from "@/server/db";
import { changeSession } from "@/server/repositories/writing";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return withLearner(request, async (userId) => {
    const parsed = actionInput.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return failure(422, "invalid", "Thao tác không hợp lệ.");
    const result = await changeSession(getPool(), userId, (await params).id, parsed.data.action);
    if (result.type === "not_found") return failure(404, "not_found", "Không tìm thấy phiên viết.");
    if (result.type === "not_allowed") return failure(409, "not_allowed", "Phiên viết này không cho phép thao tác đó.");
    return json({ session: result.session });
  });
}
