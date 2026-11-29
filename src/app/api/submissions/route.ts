import { json, withLearner } from "@/server/api";
import { getPool } from "@/server/db";
import { loadSubmissions } from "@/server/repositories/submissions";

export async function GET(request: Request) {
  return withLearner(request, async (userId) => json({ submissions: await loadSubmissions(getPool(), userId) }));
}
