import { failure, json, withLearner } from "@/server/api";
import { getPool } from "@/server/db";
import { deleteSubmission, viewSubmission } from "@/server/repositories/submissions";

type Context = { params: Promise<{ id: string }> };
// Bài của người khác cũng trả 404 để không tiết lộ bài đó có tồn tại.
const missing = () => failure(404, "not_found", "Không tìm thấy bài viết.");

export async function GET(request: Request, { params }: Context) {
  return withLearner(request, async (userId) => {
    const submission = await viewSubmission(getPool(), userId, (await params).id);
    return submission ? json({ submission }) : missing();
  });
}

export async function DELETE(request: Request, { params }: Context) {
  return withLearner(request, async (userId) =>
    (await deleteSubmission(getPool(), userId, (await params).id)) ? json({ deleted: true }) : missing());
}
