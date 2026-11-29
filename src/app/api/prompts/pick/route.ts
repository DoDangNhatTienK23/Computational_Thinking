import { pickInput } from "@/domain/writing";
import { failure, json, withUser } from "@/server/api";
import { getPool } from "@/server/db";
import { pickPrompt } from "@/server/repositories/prompt-pick";

export async function POST(request: Request) {
  return withUser(request, async (userId) => {
    const parsed = pickInput.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return failure(422, "invalid", "Danh sách đề không hợp lệ.");
    const picked = await pickPrompt(getPool(), userId, parsed.data.codes);
    return picked ? json(picked) : failure(404, "no_prompt", "Không còn đề phù hợp. Hãy nới bộ lọc.");
  });
}
