import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowRight, Feather, MessageSquareText, Mic, PenLine, Route } from "lucide-react";
import { isActive } from "@/auth/roles";
import { getSession } from "@/auth/server";
import { GuestLanguage, LanguageSwitch } from "@/components/guest-language";
import { ThemeToggle } from "@/components/theme-toggle";
import { requestLanguage } from "@/server/language";

export async function generateMetadata() {
  return { title: (await requestLanguage()).t("Giới thiệu", "Welcome") };
}

const features = [
  { icon: PenLine, next: "/writing", title: ["Phòng viết", "Writing room"], text: ["Chọn đề Task 2, tự luyện hoặc thi thử có đồng hồ. Bản nháp tự lưu vào tài khoản.", "Pick a Task 2 prompt, practise or take a timed mock exam. Drafts are saved to your account."] },
  { icon: Mic, next: "/speaking", title: ["Phòng nói", "Speaking room"], text: ["Nhận đề Part 2, chuẩn bị một phút rồi ghi âm câu trả lời để được chấm (bản thử nghiệm).", "Get a Part 2 prompt, prepare for a minute, then record your answer for grading (experimental)."] },
  { icon: MessageSquareText, next: "/writing/history", title: ["Phản hồi", "Feedback"], text: ["Đọc nhận xét theo tiêu chí của từng kỹ năng, gắn với đúng đoạn trong bài của bạn.", "Read comments on each skill's criteria, tied to the exact lines in your work."] },
  { icon: Route, next: "/plan", title: ["Lộ trình", "Learning plan"], text: ["Luyện điểm còn yếu theo kế hoạch tuần và theo dõi tiến bộ.", "Work on weak points with a weekly plan and follow your progress."] },
];
const signIn = (next: string) => `/sign-in?next=${encodeURIComponent(next)}`;

/** Trang cho người chưa đăng nhập. Mọi chức năng đều dẫn qua đăng nhập. */
export default async function WelcomePage() {
  await connection(); // phụ thuộc phiên đăng nhập: không dựng sẵn lúc build
  const session = await getSession();
  if (session && isActive(session.user)) redirect("/continue");
  const { language, t } = await requestLanguage();
  const pick = ([vi, en]: string[]) => t(vi, en);
  return (
    <GuestLanguage initial={language}>
    <div className="welcome">
      <header className="welcome-header container">
        <span className="brand">
          <span className="brand-mark"><Feather size={21} strokeWidth={1.8} /></span>
          <span>BandCraft<span className="brand-dot">.</span></span>
        </span>
        <nav aria-label={t("Tài khoản", "Account")}>
          <ThemeToggle />
          <LanguageSwitch />
          <Link href="/sign-in" className="btn btn-secondary">{t("Đăng nhập", "Sign in")}</Link>
          <Link href="/sign-up" className="btn btn-primary">{t("Đăng ký", "Sign up")}</Link>
        </nav>
      </header>
      <main>
        <section className="welcome-hero container">
          <p className="eyebrow">{t("IELTS WRITING TASK 2 · TỰ HỌC", "IELTS WRITING TASK 2 · SELF-STUDY")}</p>
          <h1>{t("Mỗi lần viết, một bước tiến.", "Every essay, a step forward.")}</h1>
          <p>{t("Viết một bài, đọc lại để hiểu mình đang vướng ở đâu, luyện đúng điểm đó rồi thử lại.", "Write an essay, see where you struggle, practise exactly that point and try again.")}</p>
          <div className="welcome-actions">
            <Link href="/sign-up" className="btn btn-primary">{t("Bắt đầu viết", "Start writing")} <ArrowRight size={16} /></Link>
            <Link href="/sign-in" className="text-link">{t("Tôi đã có tài khoản", "I already have an account")}</Link>
          </div>
        </section>
        <ul className="welcome-features container">
          {features.map(({ icon: Icon, next, title, text }) => (
            <li key={next}>
              <Link href={signIn(next)} className="panel welcome-card">
                <Icon size={24} strokeWidth={1.6} aria-hidden="true" />
                <h2>{pick(title)}</h2>
                <p>{pick(text)}</p>
                <span className="text-link">{t("Đăng nhập để dùng", "Sign in to use")} <ArrowRight size={14} /></span>
              </Link>
            </li>
          ))}
        </ul>
      </main>
      <footer className="welcome-footer container">
        {t("Bản thử nghiệm (POC) · Không phải điểm thi chính thức", "Proof of concept · Not an official exam score")}
        {" · "}
        <Link href="/privacy" className="text-link">{t("Chính sách quyền riêng tư", "Privacy policy")}</Link>
      </footer>
    </div>
    </GuestLanguage>
  );
}
