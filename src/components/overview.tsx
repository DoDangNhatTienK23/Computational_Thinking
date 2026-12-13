"use client";

import Link from "next/link";
import { ArrowRight, CalendarDays, Flag } from "lucide-react";
import { useLocale } from "./locale";
import { useProfile } from "./profile-provider";
import { useWritingSession } from "./writing-session";
import { SkillTrend } from "./skill-trend";
import { Badge, SectionHeading } from "./ui";
import { formatDate } from "@/domain/models";
import {
  criterionNames, listeningRoutes, skills, speakingRoutes, todaySteps, writingRoutes,
  type ActivityItem, type SkillId, type SkillSummary, type TodayStep,
} from "@/domain/skills";

const routes: Record<SkillId, { home: string; history: string; start: string }> = {
  writing: { home: writingRoutes.home, history: writingRoutes.history, start: writingRoutes.prompts },
  speaking: { home: speakingRoutes.home, history: speakingRoutes.history, start: speakingRoutes.prompts },
  listening: { home: listeningRoutes.home, history: listeningRoutes.history, start: listeningRoutes.prompts },
};

/** Tổng quan chung: tiến độ từng kỹ năng, việc nên làm và hoạt động gần đây. Chi tiết nằm ở trang của từng kỹ năng. */
export function Overview({ summaries, activity, now }: { summaries: SkillSummary[]; activity: ActivityItem[]; now: number }) {
  const { language, t } = useLocale();
  const { profile } = useProfile();
  const { session: draft } = useWritingSession();
  const days = profile.examDate
    ? Math.ceil((new Date(profile.examDate + "T00:00:00").getTime() - new Date(now).setHours(0, 0, 0, 0)) / 86_400_000)
    : null;
  const steps = todaySteps(summaries, { hasWritingDraft: !!draft, now });
  const name = (id: SkillId) => t(skills[id].name, skills[id].en);
  const criterion = (id: string) => { const names = criterionNames[id]; return names ? `${id} · ${t(names[0], names[1])}` : id; };

  function describe(step: TodayStep): { text: string; href: string } {
    const route = routes[step.skill];
    const label = name(step.skill);
    switch (step.kind) {
      case "draft": return { text: t("Tiếp tục bản nháp bài viết đang dở", "Continue your unfinished essay"), href: writingRoutes.write };
      case "failed": return { text: t(`${label}: có bài chấm lỗi, xem và thử lại`, `${label}: a submission failed to grade, review and retry`), href: route.history };
      case "pending": return { text: t(`${label}: bài đang chờ chấm`, `${label}: work waiting to be graded`), href: route.history };
      case "first": return { text: t(`${label}: làm bài đầu tiên để có phản hồi`, `${label}: do your first task to get feedback`), href: route.start };
      case "stale": return { text: t(`${label}: đã lâu chưa luyện, làm một bài mới`, `${label}: it has been a while, do a new one`), href: route.start };
      case "weak": return { text: t(`${label}: tiêu chí yếu nhất là ${criterion(step.criterion ?? "")}`, `${label}: your weakest criterion is ${criterion(step.criterion ?? "")}`), href: route.home };
    }
  }

  return (
    <div className="container page-body">
      <section>
        <p className="eyebrow">{t("TỔNG QUAN", "OVERVIEW")}</p>
        <h1>{t("Chào trở lại,", "Welcome back,")} <span>{profile.name}.</span></h1>
        <div className="hero-metrics mt-4">
          <div className="hero-metric">
            <span className="metric-icon"><Flag size={20} /></span>
            <div>
              <span className="micro-label">{t("MỤC TIÊU CỦA BẠN", "YOUR TARGET")}</span>
              <strong>Band {profile.targetBand.toFixed(1)}</strong>
            </div>
          </div>
          {days !== null && (
            <>
              <span className="metric-separator" />
              <div className="hero-metric">
                <span className="metric-icon"><CalendarDays size={20} /></span>
                <div>
                  <span className="micro-label">{t("NGÀY THI", "EXAM DATE")}</span>
                  <strong>{days >= 0 ? `${days} ${t("ngày nữa", "days to go")}` : t("Đã qua ngày hẹn", "Exam date has passed")}</strong>
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      <section className="mt-8" aria-label={t("Các kỹ năng", "Skills")}>
        <SectionHeading eyebrow={t("TỪNG KỸ NĂNG", "EACH SKILL")} title={t("Bạn đang ở đâu", "Where you stand")} />
        <div className="skill-grid">
          {summaries.map((summary) => (
            <article key={summary.skill} className="panel skill-card">
              <header>
                <h3>{name(summary.skill)}</h3>
                {summary.pending > 0 && <Badge tone="amber">{summary.pending} {t("đang chờ chấm", "waiting")}</Badge>}
                {summary.failed > 0 && <Badge tone="amber">{summary.failed} {t("chấm lỗi", "failed")}</Badge>}
              </header>
              {summary.latestBand !== null
                ? <p className="skill-band">{summary.latestBand.toFixed(1)} <small className="muted">{t("band ước lượng gần nhất", "latest estimated band")}</small></p>
                : summary.latestScores && Object.keys(summary.latestScores).length
                  ? <p className="skill-band">{Object.entries(summary.latestScores).map(([id, band]) => `${id} ${band.toFixed(1)}`).join(" · ")} <small className="muted">{t("bài gần nhất, chưa có band tổng", "latest answer, no overall band yet")}</small></p>
                  : summary.latestResult
                    ? <p className="skill-band">{summary.latestResult} <small className="muted">{t("câu đúng, chỉ Full Test mới có band", "correct, only a Full Test gives a band")}</small></p>
                    : <p className="muted">{t("Chưa có bài nào được chấm.", "Nothing graded yet.")}</p>}
              <p className="muted text-sm">
                {summary.count} {t(skills[summary.skill].unit.vi, skills[summary.skill].unit.en)} {t("đã có điểm", "graded")}
                {summary.weakestCriterion && <> · {t("yếu nhất", "weakest")}: {criterion(summary.weakestCriterion)}</>}
                {summary.lastAt && <> · {t("gần nhất", "latest")} {formatDate(summary.lastAt, language)}</>}
              </p>
              <div className="skill-actions">
                <Link className="btn btn-primary" href={routes[summary.skill].start}>{summary.count || summary.pending ? t("Làm bài mới", "Start new") : t("Bắt đầu", "Get started")} <ArrowRight size={15} /></Link>
                <Link className="btn btn-secondary" href={routes[summary.skill].home}>{t("Vào phòng", "Open room")}</Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="panel p-6 mt-8">
        <SectionHeading eyebrow={t("HÔM NAY", "TODAY")} title={t("Việc nên làm", "What to do next")} />
        {steps.length ? (
          <ul className="activity-list">
            {steps.map((step) => {
              const item = describe(step);
              return <li key={`${step.skill}-${step.kind}`}><span>{item.text}</span><Link className="text-link" href={item.href}>{t("Mở", "Open")} <ArrowRight size={14} /></Link></li>;
            })}
          </ul>
        ) : <p className="muted">{t("Bạn đang đi đúng nhịp. Chọn một kỹ năng để luyện tiếp.", "You are on track. Pick a skill to practise.")}</p>}
      </section>

      <section className="panel p-6 mt-6">
        <SectionHeading eyebrow={t("TIẾN BỘ", "PROGRESS")} title={t("Band ước lượng theo thời gian", "Estimated band over time")} />
        <p className="muted text-sm mb-3">{t("Điểm là ước lượng từ máy, có thể sai, và mỗi kỹ năng chấm bằng tiêu chí riêng nên chỉ so sánh xu hướng, không so từng tiêu chí.", "Scores are machine estimates and may be wrong. Each skill uses its own criteria, so compare trends, not individual criteria.")}</p>
        <SkillTrend summaries={summaries} target={profile.targetBand} />
      </section>

      <section className="panel p-6 mt-6">
        <SectionHeading eyebrow={t("GẦN ĐÂY", "RECENT")} title={t("Hoạt động gần đây", "Recent activity")} />
        {activity.length ? (
          <ul className="activity-list">
            {activity.map((item) => (
              <li key={`${item.skill}-${item.at}-${item.href}`}>
                <Badge tone="neutral">{name(item.skill)}</Badge>
                <span>{item.title} · {formatDate(item.at, language)}</span>
                {item.band !== null ? <Badge tone="green">Band {item.band.toFixed(1)}</Badge> : item.status === "succeeded" ? <Badge tone="green">{item.score ?? t("Đã chấm", "Graded")}</Badge> : <Badge tone="amber">{item.status === "failed" ? t("Chấm lỗi", "Failed") : t("Chờ chấm", "Queued")}</Badge>}
                <Link className="text-link" href={item.href}>{t("Xem", "View")} <ArrowRight size={14} /></Link>
              </li>
            ))}
          </ul>
        ) : <p className="muted">{t("Chưa có hoạt động nào.", "No activity yet.")}</p>}
      </section>
    </div>
  );
}
