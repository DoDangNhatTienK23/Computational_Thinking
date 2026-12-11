import { failure, withLearner } from "@/server/api";
import { getPool } from "@/server/db";
import { loadAudio } from "@/server/repositories/speaking";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  return withLearner(request, async (userId) => {
    const audio = await loadAudio(getPool(), userId, (await params).id);
    if (!audio) return failure(404, "not_found", "Không tìm thấy bản ghi.");
    return new Response(new Uint8Array(audio.data), {
      headers: { "Content-Type": audio.mime, "Content-Length": String(audio.data.length), "Cache-Control": "private, no-store" },
    });
  });
}
