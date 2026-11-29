import { withAdmin } from "@/server/api";
import { handleSave } from "@/server/admin-prompts";

export async function POST(request: Request) {
  return withAdmin(request, (adminId) => handleSave(request, adminId, null));
}
