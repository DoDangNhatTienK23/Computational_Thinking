import Link from "next/link";
import { connection } from "next/server";
import { ArrowLeft, Feather } from "lucide-react";
import { GuestLanguage, LanguageSwitch } from "@/components/guest-language";
import { ThemeToggle } from "@/components/theme-toggle";
import { requestLanguage } from "@/server/language";

export async function generateMetadata() {
  return { title: (await requestLanguage()).t("Chính sách quyền riêng tư", "Privacy policy") };
}

type Text = [vi: string, en: string];
/** Nội dung phải khớp với cách ứng dụng thật sự lưu và dùng dữ liệu; đổi cách xử lý thì sửa ở đây. */
const sections: { title: Text; paragraphs?: Text[]; items?: Text[] }[] = [
  {
    title: ["Dữ liệu được thu thập", "What we collect"],
    items: [
      ["Tài khoản: email, tên hiển thị, thời điểm đồng ý chính sách. Mật khẩu chỉ lưu ở dạng đã băm.", "Account: email, display name and the time you accepted this policy. Passwords are stored only as hashes."],
      ["Hồ sơ bạn tự nhập: band mục tiêu, ngày thi, ngôn ngữ, tùy chọn ẩn danh tính.", "Profile you enter: target band, exam date, language and the hide-identity option."],
      ["Dữ liệu học tập: đề đã lưu, bản nháp, bài nộp, báo cáo chấm, đánh giá và báo lỗi bạn gửi, bài luyện, lộ trình và việc bạn đã mở báo cáo.", "Learning data: saved prompts, drafts, submissions, assessment reports, your ratings and issue reports, practice, study plans and which reports you opened."],
      ["Phần luyện nói (Speaking): file ghi âm giọng nói bạn nộp, bản chép lời tự động từ giọng nói đó, đề đã chọn, thời lượng và kết quả chấm. Giọng nói là dữ liệu cá nhân, chỉ được ghi và lưu sau khi bạn đồng ý trước khi ghi âm.", "Speaking practice: the voice recordings you submit, the automatic transcript of that speech, the prompt you chose, its length and the assessment result. Your voice is personal data, and it is recorded and stored only after you agree before recording."],
      ["Dữ liệu kỹ thuật: địa chỉ IP và loại trình duyệt của phiên đăng nhập, dùng để duy trì phiên và hạn chế lạm dụng.", "Technical data: the IP address and browser type of your sign-in sessions, used to keep you signed in and to limit abuse."],
    ],
  },
  {
    title: ["Đăng nhập bằng Google", "Signing in with Google"],
    paragraphs: [
      ["Khi bạn chọn Google, BandCraft nhận địa chỉ email, trạng thái xác minh email, tên, ảnh hồ sơ và mã định danh tài khoản Google. Dữ liệu này chỉ dùng để tạo tài khoản, đăng nhập và liên kết tài khoản của bạn.", "When you choose Google, BandCraft receives your email address, whether it is verified, your name, profile picture and Google account identifier. They are used only to create your account, sign you in and link accounts."],
      ["BandCraft không truy cập Gmail, Drive, danh bạ hay dữ liệu Google nào khác, và không lưu mã truy cập (token) do Google cấp. Dữ liệu từ Google không được bán, không dùng cho quảng cáo và không dùng để huấn luyện mô hình AI.", "BandCraft does not access your Gmail, Drive, contacts or other Google data, and does not store the access tokens Google issues. Google data is not sold, not used for advertising and not used to train AI models."],
    ],
  },
  {
    title: ["Dữ liệu được dùng để làm gì", "How we use it"],
    paragraphs: [
      ["Để chạy các chức năng học tập: lưu và chấm bài, hiển thị phản hồi, gợi ý bài luyện, lập lộ trình, gửi email đặt lại mật khẩu khi bạn yêu cầu và xử lý báo lỗi.", "To run the learning features: saving and assessing essays, showing feedback, suggesting practice, building study plans, sending a password reset email when you ask, and handling issue reports."],
      ["Bản ghi âm được máy chấm của nhóm dự án chuyển thành văn bản và chấm bằng mô hình chạy trên chính máy đó. Giọng nói và bản chép lời không được gửi tới nhà cung cấp AI bên ngoài và không dùng để huấn luyện mô hình. Điểm Speaking chỉ là ước lượng và có thể sai. Hệ thống không nhận diện danh tính từ giọng nói.", "Recordings are turned into text and assessed by a model running on the project team's grading machine. Your voice and transcript are not sent to an outside AI provider or used to train models. Speaking scores are estimates and can be wrong. The system does not identify people from their voice."],
      ["Bài viết được máy chấm của nhóm dự án đọc và chấm bằng mô hình AI chạy trên chính máy đó. Bài không được gửi tới nhà cung cấp AI bên ngoài và không dùng để huấn luyện mô hình. Điểm và nhận xét có thể sai.", "Essays are read by the project team's grading machine and assessed by an AI model running on that same machine. They are not sent to an outside AI provider or used to train models. Scores and comments can be wrong."],
    ],
  },
  {
    title: ["Ai xem được", "Who can see it"],
    items: [
      ["Học viên khác không xem được dữ liệu của bạn. Chỉ tài khoản của bạn nghe lại được các bản ghi âm của chính mình.", "Other learners cannot see your data. Only your own account can play back your recordings."],
      ["Trong trang quản trị, quản trị viên thấy tên, email, ngày tạo, trạng thái tài khoản và số bài đã nộp; không mở được bài viết hay nghe bản ghi âm qua trang quản trị. Khi bạn báo lỗi một nhận xét, họ thấy đoạn trích và ghi chú của báo lỗi đó dưới một mã ẩn danh.", "In the administration pages, administrators see your name, email, sign-up date, account status and number of submissions; they cannot open your essays. When you report a comment, they see that excerpt and your note under an anonymous code."],
      ["Người vận hành database và máy chấm trong nhóm dự án có quyền kỹ thuật đối với dữ liệu lưu trữ.", "Project members who run the database and grading machine have technical access to stored data."],
    ],
  },
  {
    title: ["Dịch vụ bên thứ ba", "Third-party services"],
    paragraphs: [
      ["Dữ liệu không được bán hay chia sẻ cho mục đích quảng cáo. Ứng dụng dùng các dịch vụ sau để hoạt động:", "Data is not sold or shared for advertising. The app relies on these services:"],
    ],
    items: [
      ["Supabase: lưu database, đặt tại Hàn Quốc.", "Supabase: database storage, located in South Korea."],
      ["Vercel: chạy trang web; có thể ghi nhật ký kỹ thuật của các yêu cầu.", "Vercel: website hosting; it may keep technical request logs."],
      ["Google: đăng nhập bằng Google, gửi email qua Gmail và tải phông chữ (Google Fonts).", "Google: sign-in with Google, email delivery through Gmail and web fonts (Google Fonts)."],
    ],
  },
  {
    title: ["Cookie và lưu trữ trên trình duyệt", "Cookies and browser storage"],
    paragraphs: [
      ["Cookie dùng để giữ đăng nhập và nhớ ngôn ngữ. Trình duyệt cũng nhớ chế độ sáng hoặc tối và giữ tạm phần bài chưa gửi được khi mất mạng. BandCraft không dùng cookie quảng cáo hay công cụ theo dõi.", "Cookies keep you signed in and remember your language. Your browser also remembers light or dark mode and temporarily keeps writing that could not be sent while offline. BandCraft uses no advertising cookies or trackers."],
    ],
  },
  {
    title: ["Lưu trữ và quyền của bạn", "Retention and your choices"],
    items: [
      ["Dữ liệu, kể cả bản ghi âm và bản chép lời, được giữ cho đến khi bạn xóa hoặc dự án kết thúc. Mỗi người lưu tối đa 50 bản ghi âm.", "Data, including recordings and transcripts, is kept until you delete it or the project ends. Each person can keep up to 50 recordings."],
      ["Bạn xem và sửa hồ sơ trong Cài đặt, tải dữ liệu học tập ở mục Xuất dữ liệu.", "View and edit your profile in Settings, and download your learning data with Export data."],
      ["Bạn xóa được từng bài viết, từng bản ghi âm (cùng bản chép lời) trong phòng nói, hoặc xóa cả tài khoản cùng toàn bộ dữ liệu học tập và ghi âm trong Cài đặt.", "Delete single essays, single recordings (with their transcripts) in the speaking room, or your whole account with all learning data and recordings, in Settings."],
      ["Sau khi xóa, nhật ký chỉ giữ mã tài khoản đã xóa và thông tin phiên bản chấm của báo lỗi, không kèm nội dung bài hay giọng nói. Bản sao lưu của nhà cung cấp database có thể còn giữ dữ liệu cho đến khi hết hạn.", "After deletion, logs keep only the deleted account identifier and the assessment version of reported issues, with no essay content. The database provider's backups may keep data until they expire."],
      ["Bạn có thể thu hồi quyền đăng nhập Google tại myaccount.google.com/permissions.", "You can revoke Google sign-in access at myaccount.google.com/permissions."],
    ],
  },
];

/** Trang công khai: ai cũng đọc được, kể cả khi chưa đăng nhập (Google yêu cầu để xuất bản đăng nhập). */
export default async function PrivacyPage() {
  await connection(); // địa chỉ liên hệ lấy từ biến môi trường lúc chạy
  const { language, t } = await requestLanguage();
  const pick = ([vi, en]: Text) => t(vi, en);
  const contact = process.env.PRIVACY_CONTACT_EMAIL?.trim();
  return (
    <GuestLanguage initial={language}>
      <div className="welcome">
        <header className="welcome-header container">
          <Link href="/welcome" className="brand">
            <span className="brand-mark"><Feather size={21} strokeWidth={1.8} /></span>
            <span>BandCraft<span className="brand-dot">.</span></span>
          </Link>
          <nav aria-label={t("Tùy chọn hiển thị", "Display options")}>
            <ThemeToggle />
            <LanguageSwitch />
          </nav>
        </header>
        <main className="container privacy-page">
          <Link href="/welcome" className="back-link"><ArrowLeft size={15} />{t("Về trang giới thiệu", "Back to the welcome page")}</Link>
          <article className="panel">
            <h1>{t("Chính sách quyền riêng tư", "Privacy policy")}</h1>
            <p className="muted">{t("Cập nhật ngày 11/12/2026", "Last updated 11 December 2026")}</p>
            <p>{t("BandCraft là ứng dụng tự học IELTS (Writing Task 2 và Speaking Part 2) do một nhóm sinh viên thực hiện cho môn học, ở mức thử nghiệm. Trang này mô tả dữ liệu ứng dụng thu thập và cách dùng.", "BandCraft is an IELTS self-study app (Writing Task 2 and Speaking Part 2) built by a student team as an experimental course project. This page describes what the app collects and how it is used.")}</p>
            {sections.map((section) => (
              <section key={section.title[0]}>
                <h2>{pick(section.title)}</h2>
                {section.paragraphs?.map((text) => <p key={text[0]}>{pick(text)}</p>)}
                {section.items && <ul>{section.items.map((text) => <li key={text[0]}>{pick(text)}</li>)}</ul>}
              </section>
            ))}
            <section>
              <h2>{t("Liên hệ", "Contact")}</h2>
              <p>
                {t("Câu hỏi hoặc yêu cầu về dữ liệu của bạn:", "Questions or requests about your data:")}{" "}
                {contact
                  ? <a className="text-link" href={`mailto:${contact}`}>{contact}</a>
                  : t("liên hệ nhóm dự án BandCraft.", "contact the BandCraft project team.")}
              </p>
            </section>
          </article>
        </main>
        <footer className="welcome-footer container">{t("Bản thử nghiệm (POC) · Không phải điểm thi chính thức", "Proof of concept · Not an official exam score")}</footer>
      </div>
    </GuestLanguage>
  );
}
