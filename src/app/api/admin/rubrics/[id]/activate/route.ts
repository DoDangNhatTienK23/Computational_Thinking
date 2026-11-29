import { failure, json, withAdmin } from "@/server/api";
import { getPool } from "@/server/db";
import { activateRubric } from "@/server/repositories/admin-system";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  return withAdmin(request, async (adminId) =>
    (await activateRubric(getPool(), adminId, (await params).id))
      ? json({ saved: true })
      : failure(404, "not_found", "Không tìm thấy rubric."));
}
