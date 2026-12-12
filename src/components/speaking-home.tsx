"use client";

import Link from "next/link";
import { ArrowRight, ArrowUpRight, CalendarDays, Clock3, Flag, Mic } from "lucide-react";
import { useLocale } from "./locale";
import { useProfile } from "./profile-provider";
import { useWritingSession } from "./writing-session";
import { useSpeakingAttempts } from "./use-speaking-attempts";
import { Badge, SectionHeading } from "./ui";
import { formatDate, formatTime } from "@/domain/models";
import { suggestPromptCode, SPEAKING_PART2_MAX_SECONDS, type SpeakingPrompt } from "@/domain/speaking";
import { criterionNames, skills } from "@/domain/skills";
import { speakingReport } from "@/domain/speaking-result";
import { speakingDraft } from "@/services/speaking-draft";

/** Tổng quan Speaking, cùng bố cục với tổng quan Writing. */
export function SpeakingHome({ prompts }: { prompts: SpeakingPrompt[] }) {
  const { language, t } = useLocale();
  const { profile } = useProfile();
  const { userId } = useWritingSession();
  const { attempts, loaded } = useSpeakingAttempts();
  const graded = attempts.filter((item) => item.status === "succeeded");
  const latest = graded[0];
  const scores = latest ? speakingReport(latest.result).criteria : [];
  const pending = attempts.filter((item) => item.status === "queued" || item.status === "running").length;
  const unsent = speakingDraft.clip(userId);
  const code = unsent?.promptCode ?? suggestPromptCode(prompts.map((item) => item.code), attempts);
  const next = prompts.find((item) => item.code === code);
  const title = (value: string) => prompts.find((item) => item.code === value)?.title ?? value;
  const days = profile.examDate
    ? Math.ceil((new Date(profile.examDate + "T00:00:00").getTime() - new Date().setHours(0, 0, 0, 0)) / 86_400_000)
    : null;
  return (
    <>
      <section className="dashboard-hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <div className="hero-topline"><span className="tiny-line" /><span>YOUR SPEAKING, ONE STEP FORWARD</span></div>
            <h1>{t("Chào trở lại,", "Welcome back,")} <span>{profile.name}.</span></h1>
            <p>
              {t("Nói tốt hơn bắt đầu từ", "Better speaking starts with")}{" "}
              <strong>{t("một lần nghe lại chính mình.", "listening back to yourself.")}</strong>
              <br className="desktop-break" /> {t("Ghi âm, xem nhận xét, rồi thử lại.", "Record, read the feedback, then try again.")}
            </p>
            <div className="hero-metrics">
              <div className="hero-metric">
                <span className="metric-icon"><Flag size={20} /></span>
                <div><span className="micro-label">{t("MỤC TIÊU CỦA BẠN", "YOUR TARGET")}</span><strong>Band {profile.targetBand.toFixed(1)}</strong></div>
              </div>
              <span className="metric-separator" />
              <div className="hero-metric">
                <span className="metric-icon"><Mic size={20} /></span>
                <div><span className="micro-label">{t("BẢN GHI ĐÃ CHẤM", "GRADED RECORDINGS")}</span><strong>{graded.length} <small>{t("bản ghi", "recordings")}</small></strong></div>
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
            <div className="hero-footnote"><span className="status-dot" /> {t("Bản thử nghiệm Part 2 · Điểm chỉ là ước lượng", "Experimental Part 2 · Scores are estimates")}</div>
          </div>
          <div className="next-step-card">
            <span className="eyebrow flex items-center gap-2">
              <span className="status-dot" />
              {unsent ? t("BẢN GHI CHƯA NỘP", "UNSENT RECORDING") : t("BƯỚC NHỎ HÔM NAY", "A SMALL STEP TODAY")}
            </span>
            <h2>{next?.title ?? t("Bắt đầu một lượt nói", "Start a speaking turn")}</h2>
            <p>{unsent
              ? t("Bản ghi còn trong tab này. Nghe lại rồi nộp để chấm.", "The recording is still in this tab. Listen to it, then submit.")
              : pending ? t(`Bạn có ${pending} bản ghi đang chờ chấm.`, `You have ${pending} recordings waiting to be graded.`)
                : t("Một phút chuẩn bị, hai phút nói, rồi xem nhận xét.", "One minute to prepare, two to speak, then read the feedback.")}</p>
            <div className="next-step-meta">
              <span><Clock3 size={14} />{unsent ? formatTime(Math.round(unsent.seconds)) : formatTime(SPEAKING_PART2_MAX_SECONDS)}</span>
              <span><Mic size={14} />Speaking Part 2</span>
            </div>
            <Link href={next ? `/speaking/record?prompt=${next.code}` : "/speaking/prompts"} className="btn btn-primary w-full">
              <Mic size={16} />{unsent ? t("Nghe lại và nộp", "Review and submit") : t("Bắt đầu nói", "Start speaking")}<ArrowRight size={16} className="ml-auto" />
            </Link>
            <Link href="/speaking/prompts" className="quiet-link">{t("Hoặc chọn đề khác", "Or choose another prompt")} <ArrowUpRight size={13} /></Link>
          </div>
        </div>
      </section>
      <div className="container dashboard-body">
        <section>
          <SectionHeading
            eyebrow={t("NHÌN RÕ TỪNG TIÊU CHÍ", "SEE EACH CRITERION CLEARLY")}
            title={t("Bốn tiêu chí. Một hướng đi rõ ràng.", "Four criteria. A clear direction.")}
            action={<Link href="/speaking/guide" className="text-link">{t("Hiểu rubric", "Understand the rubric")} <ArrowRight size={15} /></Link>}
          />
          <p className="sample-note">{latest
            ? t("Điểm ước lượng của bản ghi được chấm gần nhất; có thể sai. Phát âm chưa được chấm.", "Estimated scores from your latest graded recording; they may be wrong. Pronunciation is not assessed yet.")
            : t("Chưa có điểm để hiển thị. Hãy ghi âm một lượt nói.", "No scores yet. Record a speaking turn.")}</p>
          <div className="criteria-grid">
            {skills.speaking.criteria.map((id) => {
              const item = scores.find((entry) => entry.id === id);
              return (
                <Link href="/speaking/history" className="criterion-card" key={id}>
                  <span className="criterion-code">{id}</span>
                  <h3>{criterionNames[id][1]}</h3>
                  <div className="criterion-score"><strong>{item?.band?.toFixed(1) ?? "—"}</strong><span>{t("Band ước lượng", "Estimated band")}</span></div>
                  <p>{id === "PR" ? t("Chưa chấm trong bản thử nghiệm.", "Not assessed in this version.") : item?.nextStep ?? t("Chưa có nhận xét cho tiêu chí này.", "No feedback for this criterion.")}</p>
                  <div className="criterion-bottom"><span>{t(criterionNames[id][0], criterionNames[id][1])}</span><ArrowUpRight size={15} /></div>
                </Link>
              );
            })}
          </div>
        </section>
        <section className="panel p-6 mt-6">
          <SectionHeading
            eyebrow={t("GẦN ĐÂY", "RECENT")}
            title={t("Bản ghi & phản hồi gần đây", "Recent recordings & feedback")}
            action={<Link href="/speaking/history" className="text-link">{t("Xem tất cả", "View all")} <ArrowRight size={15} /></Link>}
          />
          {attempts.length ? (
            <ul className="activity-list">
              {attempts.slice(0, 3).map((item) => (
                <li key={item.id}>
                  {item.status === "succeeded" ? <Badge tone="green">{t("Đã chấm", "Graded")}</Badge> : <Badge tone="amber">{item.status === "failed" ? t("Chấm lỗi", "Failed") : t("Chờ chấm", "Queued")}</Badge>}
                  <span>{title(item.promptCode)} · {formatDate(item.createdAt, language)}</span>
                  <Link className="text-link" href="/speaking/history">{t("Xem", "View")} <ArrowRight size={14} /></Link>
                </li>
              ))}
            </ul>
          ) : <p className="muted">{loaded ? t("Chưa có bản ghi nào.", "No recordings yet.") : t("Đang tải…", "Loading…")}</p>}
        </section>
      </div>
    </>
  );
}
