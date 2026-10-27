import type { Metadata } from "next";
import { LearningProvider } from "@/components/learning-provider";
import { AppShell } from "@/components/app-shell";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "BandCraft — Mỗi lần viết, một bước tiến",
    template: "%s · BandCraft",
  },
  description:
    "Góc tự học IELTS Writing Task 2: viết, hiểu phản hồi, luyện điểm yếu và tự sửa. Bản proof of concept.",
  robots: { index: false, follow: false },
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi">
      <body>
        <LearningProvider>
          <AppShell>{children}</AppShell>
        </LearningProvider>
      </body>
    </html>
  );
}
