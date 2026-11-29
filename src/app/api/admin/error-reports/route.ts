import { json, withAdmin } from "@/server/api";
import { getPool } from "@/server/db";
import { loadErrorReports } from "@/server/repositories/admin-system";

export async function GET(request: Request) {
  return withAdmin(request, async () => json(await loadErrorReports(getPool())));
}
