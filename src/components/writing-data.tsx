import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getSession } from "@/auth/server";
import { getPool } from "@/server/db";
import { loadBookmarks } from "@/server/repositories/account";
import { loadCatalog } from "@/server/repositories/catalog";
import { ensureSuggestions, loadPractice } from "@/server/repositories/practice";
import { loadSubmissions } from "@/server/repositories/submissions";
import { CatalogProvider } from "./catalog-provider";
import { LearningProvider } from "./learning-provider";
import { SubmissionsProvider } from "./submissions-provider";

/**
 * Tải và cung cấp dữ liệu Writing (đề, bài nộp, bài luyện, đề đã lưu).
 * Chỉ các trang cần dữ liệu này mới bọc bằng nó: phòng viết, lộ trình, xuất hồ sơ.
 */
export async function WritingData({ children }: { children: ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/welcome");
  const pool = getPool();
  const userId = session.user.id;
  const [catalog, bookmarks, submissions, practice] = await Promise.all([
    loadCatalog(pool),
    loadBookmarks(pool, userId),
    loadSubmissions(pool, userId),
    // Bù gợi ý bài luyện cho báo cáo mới nhất rồi mới đọc; lỗi khi bù không chặn việc mở trang.
    ensureSuggestions(pool, userId)
      .catch((error) => console.error("Practice suggestions failed", error))
      .then(() => loadPractice(pool, userId)),
  ]);
  return (
    <CatalogProvider catalog={catalog}>
      <SubmissionsProvider key={userId} initial={submissions}>
        <LearningProvider key={userId} bookmarks={bookmarks} practice={practice}>
          {children}
        </LearningProvider>
      </SubmissionsProvider>
    </CatalogProvider>
  );
}
