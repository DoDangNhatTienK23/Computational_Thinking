import { redirect } from "next/navigation";
import { getSession } from "@/auth/server";
import { Overview } from "@/components/overview";
import { speakingPrompt } from "@/data/speaking-prompts";
import { recentActivity, speakingSummary, writingSummary } from "@/domain/skills";
import { requestLanguage } from "@/server/language";
import { getPool } from "@/server/db";
import { loadCatalog } from "@/server/repositories/catalog";
import { listAttempts } from "@/server/repositories/speaking";
import { loadSubmissions } from "@/server/repositories/submissions";

export async function generateMetadata() {
  return { title: (await requestLanguage()).t("Tổng quan", "Overview") };
}

/** Trang chung: chỉ đọc bản tóm tắt của từng kỹ năng, không tải dữ liệu chi tiết của kỹ năng nào vào trình duyệt. */
export default async function OverviewPage() {
  const session = await getSession();
  if (!session) redirect("/welcome");
  const pool = getPool();
  const userId = session.user.id;
  const [records, attempts, catalog] = await Promise.all([
    loadSubmissions(pool, userId),
    // Lỗi bảng Speaking (ví dụ chưa chạy migration) không được làm hỏng trang chung.
    listAttempts(pool, userId).catch((error) => { console.error("Speaking attempts unavailable", error); return []; }),
    loadCatalog(pool),
  ]);
  const prompts = new Map(catalog.prompts.map((prompt) => [prompt.id, prompt.title]));
  const summaries = [writingSummary(records), speakingSummary(attempts)];
  const activity = recentActivity(records, attempts, {
    writing: (code) => prompts.get(code) ?? code,
    speaking: (code) => speakingPrompt(code)?.title ?? code,
  });
  return <Overview summaries={summaries} activity={activity} now={Date.now()} />;
}
