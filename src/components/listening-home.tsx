"use client";

import Link from "next/link";
import { ArrowRight, ArrowUpRight, CalendarDays, Clock3, Flag, Headphones } from "lucide-react";
import { getListeningFullTest, listeningFullTests } from "@/data/listening";
import { latestListeningDraft, listeningParts, listeningResumeHref } from "@/domain/listening";
import { formatDate } from "@/domain/models";
import { useLocale } from "./locale";
import { useProfile } from "./profile-provider";
import { Badge, SectionHeading } from "./ui";
import { useListeningData, useListeningUser } from "./use-listening-data";

/** Tổng quan Listening, cùng bố cục với tổng quan Writing và Speaking. */
export function ListeningHome() {
  const { language, t } = useLocale();
  const { profile } = useProfile();
  const { attempts, drafts, loaded } = useListeningData(useListeningUser());
  const latestFull = attempts.find((item) => item.isFullTest !== false && item.totalQuestions === 40);
  const latest = latestListeningDraft(drafts);
  const resume = latest && getListeningFullTest(latest[0]) ? latest : null;
  const next = getListeningFullTest(resume?.[0] ?? "") ?? listeningFullTests[0];
  const answered = resume ? Object.values(resume[1].answers).filter((value) => value.trim()).length : 0;
  const title = (testId: string) => {
    const test = getListeningFullTest(testId);
    return test ? (language === "en" ? test.titleEn : test.title) : testId;
  };
  const days = profile.examDate
    ? Math.ceil((new Date(profile.examDate + "T00:00:00").getTime() - new Date().setHours(0, 0, 0, 0)) / 86_400_000)
    : null;
  return (
    <>
      <section className="dashboard-hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <div className="hero-topline"><span className="tiny-line" /><span>YOUR LISTENING, ONE STEP FORWARD</span></div>
            <h1>{t("Chào trở lại,", "Welcome back,")} <span>{profile.name}.</span></h1>
            <p>
              {t("Nghe tốt hơn bắt đầu từ", "Better listening starts with")}{" "}
              <strong>{t("một lần nghe lại chỗ mình bỏ lỡ.", "replaying what you missed.")}</strong>
              <br className="desktop-break" /> {t("Làm bài, xem dẫn chứng, rồi thử lại.", "Answer, check the evidence, then try again.")}
            </p>
            <div className="hero-metrics">
              <div className="hero-metric">
                <span className="metric-icon"><Flag size={20} /></span>
                <div><span className="micro-label">{t("MỤC TIÊU CỦA BẠN", "YOUR TARGET")}</span><strong>Band {profile.targetBand.toFixed(1)}</strong></div>
              </div>
              <span className="metric-separator" />
              <div className="hero-metric">
                <span className="metric-icon"><Headphones size={20} /></span>
                <div><span className="micro-label">{t("BÀI ĐÃ NỘP", "SUBMITTED")}</span><strong>{attempts.length} <small>{t("lượt", "attempts")}</small></strong></div>
              </div>
              {days !== null && (
                <>
                  <span className="metric-separator" />
                  <div className="hero-metric">
                    <span className="metric-icon"><CalendarDays size={20} /></span>
                    <div><span className="micro-label">{t("NGÀY THI", "EXAM DATE")}</span><strong>{days >= 0 ? `${days} ${t("ngày nữa", "days to go")}` : t("Đã qua ngày hẹn", "Exam date has passed")}</strong></div>
                  </div>
                </>
              )}
            </div>
            <div className="hero-footnote"><span className="status-dot" /> {t("Band chỉ là ước lượng, không phải điểm thi chính thức", "Bands are estimates, not official scores")}</div>
          </div>
          <div className="next-step-card">
            <span className="eyebrow flex items-center gap-2">
              <span className="status-dot" />
              {resume ? t("BÀI ĐANG LÀM DỞ", "SESSION IN PROGRESS") : t("BƯỚC NHỎ HÔM NAY", "A SMALL STEP TODAY")}
            </span>
            <h2>{next ? title(next.id) : t("Bắt đầu một bài nghe", "Start a listening test")}</h2>
            <p>{resume
              ? t(`Bạn đã điền ${answered} câu. Đáp án được giữ lại.`, `You have answered ${answered} questions. Your answers are saved.`)
              : t("Luyện từng Part hoặc làm trọn 40 câu.", "Practise single Parts or take all 40 questions.")}</p>
            <div className="next-step-meta">
              <span><Clock3 size={14} />{next ? `~${next.minutes} ${t("phút nghe", "min of audio")}` : "—"}</span>
              <span><Headphones size={14} />IELTS Listening</span>
            </div>
            <Link href={resume ? listeningResumeHref(resume[0], resume[1]) : "/listening/prompts"} className="btn btn-primary w-full">
              <Headphones size={16} />{resume ? t("Tiếp tục làm bài", "Resume session") : t("Bắt đầu nghe", "Start listening")}<ArrowRight size={16} className="ml-auto" />
            </Link>
            <Link href="/listening/prompts" className="quiet-link">{t("Hoặc chọn đề khác", "Or choose another test")} <ArrowUpRight size={13} /></Link>
          </div>
        </div>
      </section>
      <div className="container dashboard-body">
        <section>
          <SectionHeading
            eyebrow={t("NHÌN RÕ TỪNG PHẦN", "SEE EACH PART CLEARLY")}
            title={t("Bốn Part. Biết mình yếu ở đâu.", "Four Parts. Know where you slip.")}
            action={<Link href="/listening/guide" className="text-link">{t("Cách chấm điểm", "How scoring works")} <ArrowRight size={15} /></Link>}
          />
          <p className="sample-note">{attempts.length
            ? t("Kết quả lần làm gần nhất của từng Part.", "Your latest result for each Part.")
            : t("Chưa có điểm để hiển thị. Hãy làm một bài nghe.", "No scores yet. Take a listening test.")}</p>
          <div className="criteria-grid">
            {listeningParts.map((part) => {
              const score = attempts.flatMap((item) => item.partScores).find((item) => item.part === part);
              return (
                <Link href="/listening/history" className="criterion-card" key={part}>
                  <span className="criterion-code">P{part}</span>
                  <h3>Part {part}</h3>
                  <div className="criterion-score"><strong>{score ? `${score.correctCount}/${score.totalCount}` : "—"}</strong><span>{t("Số câu đúng", "Correct")}</span></div>
                  <p>{score ? (language === "en" ? score.titleEn : score.title) : t("Chưa làm Part này.", "Not attempted yet.")}</p>
                  <div className="criterion-bottom"><span>{score ? `${score.accuracyPct}%` : "—"}</span><ArrowUpRight size={15} /></div>
                </Link>
              );
            })}
          </div>
          {latestFull && latestFull.estimatedBand > 0 && (
            <p className="sample-note">{t("Band ước lượng của Full Test gần nhất:", "Estimated band of your latest Full Test:")} <strong>{latestFull.estimatedBand.toFixed(1)}</strong></p>
          )}
        </section>
        <section className="panel p-6 mt-6">
          <SectionHeading
            eyebrow={t("GẦN ĐÂY", "RECENT")}
            title={t("Bài nghe gần đây", "Recent listening tests")}
            action={<Link href="/listening/history" className="text-link">{t("Xem tất cả", "View all")} <ArrowRight size={15} /></Link>}
          />
          {attempts.length ? (
            <ul className="activity-list">
              {attempts.slice(0, 3).map((item) => (
                <li key={item.id}>
                  <Badge tone="green">{item.totalCorrect}/{item.totalQuestions}</Badge>
                  <span>{title(item.testId)} · {formatDate(item.completedAt, language)}</span>
                  <Link className="text-link" href="/listening/history">{t("Xem", "View")} <ArrowRight size={14} /></Link>
                </li>
              ))}
            </ul>
          ) : <p className="muted">{loaded ? t("Chưa có bài nào.", "Nothing yet.") : t("Đang tải…", "Loading…")}</p>}
        </section>
      </div>
    </>
  );
}
