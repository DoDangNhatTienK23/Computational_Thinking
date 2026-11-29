import { json, withUser } from "@/server/api";
import { getPool } from "@/server/db";
import { loadSubmissions } from "@/server/repositories/submissions";

export async function GET(request: Request) {
  return withUser(request, async (userId) => json({ submissions: await loadSubmissions(getPool(), userId) }));
}
