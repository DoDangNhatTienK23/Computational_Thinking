import Link from "next/link";
import { Feather, PenLine } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="auth-page">
      <aside className="auth-story">
        <Link href="/sign-in" className="brand auth-brand"><Feather size={27} /> BandCraft.</Link>
        <div className="auth-story-copy">
          <PenLine size={40} strokeWidth={1.2} aria-hidden="true" />
          <p className="auth-quote">Mỗi lần viết,<br />một bước tiến.</p>
          <p>Viết theo cách của bạn. Đọc lại để hiểu rõ hơn. Luyện từng điểm, rồi thử một lần nữa.</p>
        </div>
        <p className="auth-story-footer">IELTS Writing Task 2 · Góc tự học của bạn</p>
      </aside>
      <div className="auth-content">{children}</div>
    </main>
  );
}
