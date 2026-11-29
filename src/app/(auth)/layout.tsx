import Link from "next/link";
import { Feather, PenLine } from "lucide-react";
import { GuestLanguage, LanguageSwitch } from "@/components/guest-language";
import { ThemeToggle } from "@/components/theme-toggle";
import { requestLanguage } from "@/server/language";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const { language, t } = await requestLanguage();
  return (
    <GuestLanguage initial={language}>
      <main className="auth-page">
        <aside className="auth-story">
          <Link href="/welcome" className="brand auth-brand"><Feather size={27} /> BandCraft.</Link>
          <div className="auth-story-copy">
            <PenLine size={40} strokeWidth={1.2} aria-hidden="true" />
            <p className="auth-quote">{t("Mỗi lần viết,", "Every essay,")}<br />{t("một bước tiến.", "a step forward.")}</p>
            <p>{t("Viết theo cách của bạn. Đọc lại để hiểu rõ hơn. Luyện từng điểm, rồi thử một lần nữa.", "Write in your own way. Reread to understand. Practise one point, then try again.")}</p>
          </div>
          <p className="auth-story-footer">{t("IELTS Writing Task 2 · Góc tự học của bạn", "IELTS Writing Task 2 · Your study corner")}</p>
        </aside>
        <div className="auth-content">
          <div className="guest-tools"><ThemeToggle /><LanguageSwitch /></div>
          {children}
        </div>
      </main>
    </GuestLanguage>
  );
}
