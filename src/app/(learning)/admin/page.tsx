import { redirect } from "next/navigation";
import { isAdmin } from "@/auth/roles";
import { getSession } from "@/auth/server";
import { AdminWorkspace } from "@/components/admin/workspace";

export const metadata = { title: "Quản trị · Bandcraft" };

export default async function AdminPage() {
  // Kiểm tra ngay tại trang: layout không chạy lại khi chuyển trang phía trình duyệt.
  const session = await getSession();
  if (!session || !isAdmin(session.user)) redirect("/");
  return <AdminWorkspace selfId={session.user.id} />;
}
