import { failure, json, withLearner } from "@/server/api";
import { getPool } from "@/server/db";
import { deleteAttempt, viewAttempt } from "@/server/repositories/speaking";

type Context = { params: Promise<{ id: string }> };
// Bản ghi của người khác cũng trả 404 để không tiết lộ nó có tồn tại.
const missing = () => failure(404, "not_found", "Không tìm thấy bản ghi.");

export async function GET(request: Request, { params }: Context) {
  return withLearner(request, async (userId) => {
    const attempt = await viewAttempt(getPool(), userId, (await params).id);
    return attempt ? json({ attempt }) : missing();
  });
}

export async function DELETE(request: Request, { params }: Context) {
  return withLearner(request, async (userId) =>
    (await deleteAttempt(getPool(), userId, (await params).id)) ? json({ deleted: true }) : missing());
}
