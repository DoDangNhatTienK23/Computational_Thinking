import { json, withLearner } from "@/server/api";
import { getPool } from "@/server/db";
import { loadOpenSession } from "@/server/repositories/writing";

export async function GET(request: Request) {
  return withLearner(request, async (userId) => json({ session: await loadOpenSession(getPool(), userId) }));
}
