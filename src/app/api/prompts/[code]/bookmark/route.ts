import { failure, json, withLearner } from "@/server/api";
import { getPool } from "@/server/db";
import { addBookmark, removeBookmark } from "@/server/repositories/account";

type Context = { params: Promise<{ code: string }> };

export async function PUT(request: Request, { params }: Context) {
  return withLearner(request, async (userId) => {
    const { code } = await params;
    return await addBookmark(getPool(), userId, code)
      ? json({ saved: true })
      : failure(404, "not_found", "Đề này không còn trong thư viện.");
  });
}

export async function DELETE(request: Request, { params }: Context) {
  return withLearner(request, async (userId) => {
    const { code } = await params;
    await removeBookmark(getPool(), userId, code);
    return json({ saved: false });
  });
}
