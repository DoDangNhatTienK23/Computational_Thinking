import { json, withLearner } from "@/server/api";
import { getPool } from "@/server/db";
import { ensureSuggestions, loadPractice } from "@/server/repositories/practice";

export async function GET(request: Request) {
  return withLearner(request, async (userId) => {
    await ensureSuggestions(getPool(), userId);
    return json(await loadPractice(getPool(), userId));
  });
}
