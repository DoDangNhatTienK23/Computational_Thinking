import { WritingData } from "@/components/writing-data";

/** Trang này dùng dữ liệu Writing (bài luyện, đề, bài nộp) nên tự tải phần đó. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <WritingData>{children}</WritingData>;
}
