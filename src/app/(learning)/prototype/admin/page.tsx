import { redirect } from "next/navigation";
import { isAdmin } from "@/auth/roles";
import { getSession } from "@/auth/server";
import { AdminPrototype } from "@/components/admin-prototype";

export const metadata = { title: "Prototype quản trị · Bandcraft" };

export default async function AdminPrototypePage() {
  // Kiểm tra ngay tại trang: layout không chạy lại khi chuyển trang phía trình duyệt.
  const session = await getSession();
  if (!isAdmin(session?.user)) redirect("/");
  return <AdminPrototype />;
}
