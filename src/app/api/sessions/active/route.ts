import { json, withUser } from "@/server/api";
import { getPool } from "@/server/db";
import { loadOpenSession } from "@/server/repositories/writing";

export async function GET(request: Request) {
  return withUser(request, async (userId) => json({ session: await loadOpenSession(getPool(), userId) }));
}
