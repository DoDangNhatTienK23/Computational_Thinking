import { json, withAdmin } from "@/server/api";
import { getPool } from "@/server/db";
import { loadAdminContent } from "@/server/repositories/admin-content";

export async function GET(request: Request) {
  return withAdmin(request, async () => json(await loadAdminContent(getPool())));
}
