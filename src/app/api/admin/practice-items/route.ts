import { withAdmin } from "@/server/api";
import { handleSave } from "@/server/admin-practice-items";

export async function POST(request: Request) {
  return withAdmin(request, (adminId) => handleSave(request, adminId, null));
}
