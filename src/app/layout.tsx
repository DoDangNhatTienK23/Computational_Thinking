import type { Metadata } from "next";
import { themeScript } from "@/domain/theme";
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
    <html lang="vi" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;1,6..72,400&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
        />
      </head>
      <body>
        {children}
      </body>
    </html>
  );
}
