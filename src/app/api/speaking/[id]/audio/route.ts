import { failure, withLearner } from "@/server/api";
import { getPool } from "@/server/db";
import { loadAudio } from "@/server/repositories/speaking";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  return withLearner(request, async (userId) => {
    const audio = await loadAudio(getPool(), userId, (await params).id);
    if (!audio) return failure(404, "not_found", "Không tìm thấy bản ghi.");
    const size = audio.data.length;
    const headers = {
      "Content-Type": audio.mime, "Cache-Control": "private, no-store", "Accept-Ranges": "bytes",
    };
    const range = request.headers.get("range");
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!match || (!match[1] && !match[2])) return new Response(null, {
        status: 416, headers: { ...headers, "Content-Range": `bytes */${size}` },
      });
      const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
      const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
      if (start > end || start >= size) return new Response(null, {
        status: 416, headers: { ...headers, "Content-Range": `bytes */${size}` },
      });
      return new Response(new Uint8Array(audio.data.subarray(start, end + 1)), {
        status: 206, headers: {
          ...headers, "Content-Length": String(end - start + 1), "Content-Range": `bytes ${start}-${end}/${size}`,
        },
      });
    }
    return new Response(new Uint8Array(audio.data), { headers: { ...headers, "Content-Length": String(size) } });
  });
}
