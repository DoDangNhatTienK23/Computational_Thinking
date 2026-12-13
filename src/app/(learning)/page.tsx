import { redirect } from "next/navigation";
import { getSession } from "@/auth/server";
import { Overview } from "@/components/overview";
import { getListeningFullTest } from "@/data/listening";
import { speakingPrompt } from "@/data/speaking-prompts";
import { listeningSummary, recentActivity, speakingSummary, writingSummary } from "@/domain/skills";
import { requestLanguage } from "@/server/language";
import { getPool } from "@/server/db";
import { loadCatalog } from "@/server/repositories/catalog";
import { loadListeningData } from "@/server/repositories/listening";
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
  const [records, attempts, listening, catalog] = await Promise.all([
    loadSubmissions(pool, userId),
    // Lỗi bảng Speaking (ví dụ chưa chạy migration) không được làm hỏng trang chung.
    listAttempts(pool, userId).catch((error) => { console.error("Speaking attempts unavailable", error); return []; }),
    loadListeningData(pool, userId).then((data) => data.attempts)
      .catch((error) => { console.error("Listening attempts unavailable", error); return []; }),
    loadCatalog(pool),
  ]);
  const prompts = new Map(catalog.prompts.map((prompt) => [prompt.id, prompt.title]));
  const summaries = [writingSummary(records), speakingSummary(attempts), listeningSummary(listening)];
  const activity = recentActivity(records, attempts, {
    writing: (code) => prompts.get(code) ?? code,
    speaking: (code) => speakingPrompt(code)?.title ?? code,
    listening: (testId) => getListeningFullTest(testId)?.title ?? testId,
  }, 6, listening);
  return <Overview summaries={summaries} activity={activity} now={Date.now()} />;
}
