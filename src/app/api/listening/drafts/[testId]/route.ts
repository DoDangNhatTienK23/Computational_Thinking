import { listeningDraftInputSchema } from "@/domain/listening";
import { failure, json, withLearner } from "@/server/api";
import { getPool } from "@/server/db";
import { deleteListeningDraft, saveListeningDraft } from "@/server/repositories/listening";

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ testId: string }> },
) {
  return withLearner(request, async (userId) => {
    const parsed = listeningDraftInputSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return failure(422, "invalid", "Dữ liệu nháp bài nghe không hợp lệ.");
    }
    const result = await saveListeningDraft(getPool(), userId, (await params).testId, parsed.data);
    if (result.type === "ok") return json({ persisted: true, draft: result.draft });
    if (result.type === "not_found") return failure(404, "not_found", "Không tìm thấy bài nghe.");
    return failure(
      503,
      "listening_tables_missing",
      "Cơ sở dữ liệu chưa chạy migration cho phần luyện nghe.",
    );
  });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ testId: string }> },
) {
  return withLearner(request, async (userId) => {
    const result = await deleteListeningDraft(getPool(), userId, (await params).testId);
    return json({ ok: true, persisted: result.persisted });
  });
}
