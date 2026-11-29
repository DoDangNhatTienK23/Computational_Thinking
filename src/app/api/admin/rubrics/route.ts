import { rubricInput } from "@/domain/admin";
import { failure, json, withAdmin } from "@/server/api";
import { getPool } from "@/server/db";
import { createRubric, loadRubrics } from "@/server/repositories/admin-system";

export async function GET(request: Request) {
  return withAdmin(request, async () => json({ rubrics: await loadRubrics(getPool()) }));
}

export async function POST(request: Request) {
  return withAdmin(request, async (adminId) => {
    const parsed = rubricInput.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      return failure(422, "invalid", issue?.code === "custom" ? issue.message : `Cấu hình rubric không hợp lệ (mục ${issue?.path.join(".")}).`);
    }
    const id = await createRubric(getPool(), adminId, parsed.data);
    return id ? json({ id }, 201) : failure(409, "duplicate", "Đã có phiên bản trùng tên.");
  });
}
