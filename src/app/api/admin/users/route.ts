import { json, withAdmin } from "@/server/api";
import { getPool } from "@/server/db";
import { loadUsers } from "@/server/repositories/admin-system";

export async function GET(request: Request) {
  return withAdmin(request, async () => {
    const query = new URL(request.url).searchParams;
    return json(await loadUsers(getPool(), (query.get("search") ?? "").slice(0, 100), Number(query.get("page")) || 1));
  });
}
