import { notFound, redirect } from "next/navigation";
import { isAdmin } from "@/auth/roles";
import { getSession } from "@/auth/server";
import { findAdminPanel } from "@/components/admin/panels";
import { AdminWorkspace } from "@/components/admin/workspace";
import { requestLanguage } from "@/server/language";

export async function generateMetadata() {
  return { title: (await requestLanguage()).t("Quản trị", "Administration") };
}

export default async function AdminPage({ params }: { params: Promise<{ panel?: string[] }> }) {
  // Kiểm tra ngay tại trang: layout không chạy lại khi chuyển trang phía trình duyệt.
  const session = await getSession();
  if (!session || !isAdmin(session.user)) redirect("/");
  const { panel = [] } = await params;
  const found = panel.length <= 1 ? findAdminPanel(panel[0] ?? "") : undefined;
  if (!found) notFound();
  return <AdminWorkspace key={found.slug} slug={found.slug} selfId={session.user.id} />;
}
