import { failure, json, withUser } from "@/server/api";
import { getPool } from "@/server/db";
import { loadAccount, profileInput, saveProfile } from "@/server/repositories/account";

export async function GET(request: Request) {
  return withUser(request, async (userId) => {
    const account = await loadAccount(getPool(), userId);
    return account ? json(account) : failure(404, "not_found", "Không tìm thấy hồ sơ.");
  });
}

export async function PUT(request: Request) {
  return withUser(request, async (userId) => {
    const parsed = profileInput.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return failure(422, "invalid_profile", "Hồ sơ không hợp lệ.");
    return await saveProfile(getPool(), userId, parsed.data)
      ? json({ profile: parsed.data })
      : failure(404, "not_found", "Không tìm thấy hồ sơ.");
  });
}
