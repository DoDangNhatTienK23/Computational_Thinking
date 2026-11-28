import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isAdmin } from "@/auth/roles";
import { getSession } from "@/auth/server";

/** Trang trung chuyển sau đăng nhập: chọn màn hình đầu tiên theo vai trò. */
export default async function ContinuePage() {
  await connection(); // phụ thuộc phiên và biến môi trường: không dựng sẵn lúc build
  const session = await getSession();
  if (!session) redirect("/sign-in");
  redirect(isAdmin(session.user) ? "/prototype/admin" : "/");
}
