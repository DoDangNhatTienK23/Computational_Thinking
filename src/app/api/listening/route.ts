import { json, withLearner } from "@/server/api";
import { getPool } from "@/server/db";
import { loadListeningData } from "@/server/repositories/listening";

export async function GET(request: Request) {
  return withLearner(request, async (userId) => {
    return json(await loadListeningData(getPool(), userId));
  });
}
