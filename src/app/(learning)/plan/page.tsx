"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Clock3, Info, PenLine, RotateCcw } from "lucide-react";
import { useCatalog } from "@/components/catalog-provider";
import { useLearning } from "@/components/learning-provider";
import { useProfile } from "@/components/profile-provider";
import { SpeakingPlanCard } from "@/components/speaking-plan-card";
import { useLocale } from "@/components/locale";
import { Badge, Button, PageIntro } from "@/components/ui";
import { useWritingSession } from "@/components/writing-session";
import { criteria, levels } from "@/domain/models";
import { isOpen } from "@/domain/practice";
import type { PlanActivity, Roadmap } from "@/domain/roadmap";
import { fetchRoadmap, refreshRoadmap } from "@/services/practice-api";
import { systemText } from "@/domain/system-text";

export default function PlanPage() {
  const { profile } = useProfile();
  const { attempts, refreshPractice } = useLearning();
  const { language, t } = useLocale();
  const { session: writing } = useWritingSession();
  const { getPrompt } = useCatalog();
  const [roadmap, setRoadmap] = useState<Roadmap | null>(null);
  const [week, setWeek] = useState("current");
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (request: () => Promise<Roadmap>) => {
    setBusy(true);
    setFailed(false);
    try {
      setRoadmap(await request());
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }, []);
  useEffect(() => { void load(() => fetchRoadmap(week)); }, [week, load]);
  // Gợi ý bài luyện có thể vừa được tạo.
  useEffect(() => { void refreshPractice().catch(() => {}); }, [refreshPractice]);

  const statusLabels = { pending: t("Chưa làm", "To do"), done: t("Đã làm", "Done"), saved: t("Đã lưu", "Saved"), skipped: t("Bỏ qua", "Skipped") };
  const saved = attempts.filter((attempt) => attempt.status === "saved" && attempt.content);
  const plan = roadmap?.plan;
  const isCurrent = !!plan && plan.week === roadmap?.currentWeek;

  function describe(activity: PlanActivity) {
    if (activity.type === "guide") return { title: t("Hiểu bốn tiêu chí chấm", "Understand the four criteria"), href: "/writing/guide", minutes: 5 };
    if (activity.type === "write") {
      const prompt = activity.promptCode ? getPrompt(activity.promptCode) : undefined;
      const usable = prompt?.available ? prompt : undefined;
      return {
        title: usable ? `${t("Viết bài", "Write")}: ${usable.title}` : t("Viết một bài Task 2", "Write a Task 2 essay"),
        href: writing ? "/writing/write" : usable ? `/writing/write?prompt=${usable.id}` : "/writing/prompts",
        minutes: 40,
      };
    }
    const practice = activity.practice;
    const existing = attempts.find((attempt) => attempt.id === activity.attemptId);
    // Hoạt động đã xong mở lần làm đã lưu; chưa xong mở lần đang chờ.
    const reuse = existing && (activity.status === "done" || isOpen(existing.status)) ? existing.id : null;
    const href = reuse ? `/writing/practice?attempt=${reuse}`
      : !practice?.available ? null
      : activity.feedbackId ? `/writing/practice?feedback=${activity.feedbackId}` : `/writing/practice?item=${practice.itemId}`;
    return { title: practice?.title ?? t("Bài luyện không còn khả dụng", "Practice is no longer available"), href, minutes: practice?.minutes ?? 5 };
  }

  return (
    <div className="container page-body">
      <PageIntro eyebrow={t("KẾ HOẠCH LUYỆN TẬP", "YOUR PRACTICE PLAN")} title={t("Lộ trình tuần của bạn", "Your weekly learning plan")} description={t("Chọn hoạt động phù hợp từ bài viết và các điểm cần tự rà soát. Hoàn thành bài luyện chưa đồng nghĩa đã thành thạo kỹ năng.", "Choose activities from your writing and feedback. Completing practice does not prove skill mastery.")} />
      {failed && <div className="panel p-6 mb-5">
        <p className="inline-warning" role="alert">{t("Chưa tải được lộ trình. Bài luyện đã lưu vẫn mở được ở bên dưới.", "The plan could not be loaded. Saved practice is still available below.")}</p>
        <Button className="mt-4" disabled={busy} onClick={() => void load(() => fetchRoadmap(week))}>{t("Thử lại", "Retry")}</Button>
      </div>}
      {!roadmap && !failed && <p className="muted" role="status">{t("Đang tải lộ trình…", "Loading your plan…")}</p>}
      {roadmap && <div className="filter-bar">
        <label htmlFor="plan-week">{t("Tuần bắt đầu", "Week beginning")}</label>
        <select id="plan-week" className="input filter-select" value={plan?.week ?? roadmap.currentWeek} onChange={(e) => setWeek(e.target.value)}>
          {roadmap.weeks.map((item) => <option key={item} value={item}>{item}{item === roadmap.currentWeek ? t(" · Tuần này", " · This week") : ""}</option>)}
        </select>
        {plan?.targetBand != null && <Badge tone="green">{t("Mục tiêu", "Target")} {plan.targetBand.toFixed(1)}</Badge>}
        {isCurrent && <Button variant="secondary" disabled={busy} onClick={() => void load(() => refreshRoadmap())}><RotateCcw size={15} />{t("Cập nhật kế hoạch", "Update plan")}</Button>}
      </div>}
      {plan?.sourceSubmissionId && <p className="mb-5">{t("Lộ trình dựa trên", "Plan based on")} <Link className="text-link" href={`/writing/history/${plan.sourceSubmissionId}`}>{t("báo cáo này", "this report")}</Link></p>}
      {isCurrent && plan.targetBand !== null && plan.targetBand !== profile.targetBand && <p className="inline-warning mb-5" role="status">{t("Bạn đã đổi band mục tiêu. Cập nhật kế hoạch để dùng mục tiêu mới; hoạt động đã hoàn thành vẫn được giữ.", "Your target changed. Update the plan to use it; completed activities will be kept.")}</p>}
      <div className="plan-layout">
        <section className="plan-steps" aria-label={t("Hoạt động trong tuần", "Weekly activities")}>
          {plan?.activities.map((activity, i) => {
            const { title, href, minutes } = describe(activity);
            const done = activity.status === "done";
            return <article className={`plan-step panel ${done ? "done" : ""}`} key={activity.id}>
              <div className="plan-number">{done ? <Check size={21} /> : String(i + 1).padStart(2, "0")}</div>
              <div className="plan-step-content">
                <div className="flex items-center flex-wrap gap-3 mb-3">
                  <Badge tone={done ? "green" : "neutral"}>{statusLabels[activity.status]}</Badge>
                  {activity.practice && <Badge>{t(criteria[activity.practice.criterion].short, criteria[activity.practice.criterion].name)}</Badge>}
                  {activity.level && <Badge>{t(`Mức ${levels[activity.level].name}`, `${levels[activity.level].nameEn} level`)}</Badge>}
                  <span className="text-xs muted flex gap-1 items-center"><Clock3 size={13} />{t(`Khoảng ${minutes} phút`, `About ${minutes} minutes`)}</span>
                </div>
                <h2>{title}</h2>
                {activity.reason && <p className="step-reason"><Info size={15} /><span>{systemText(activity.reason, language)}</span></p>}
                {href && <Link className="text-link" href={href}>{done ? t("Xem lại", "Review") : t("Bắt đầu hoạt động", "Start activity")}<ArrowRight size={15} /></Link>}
              </div>
              <PenLine className="plan-step-icon" size={22} />
            </article>;
          })}
        </section>
        <aside className="plan-aside">
          {plan && <div className="plan-goal">
            <span className="eyebrow">{t("MỤC TIÊU TUẦN", "WEEKLY GOAL")}</span>
            <div className="plan-band">{(plan.targetBand ?? profile.targetBand).toFixed(1)}<span>{t("Band mục tiêu", "Target band")}</span></div>
            <p>{systemText(plan.goal ?? "", language) || t("Hoàn thành một bài viết và luyện các điểm cần rà soát.", "Complete an essay and practice the points you want to review.")}</p>
            <p className="text-sm">{t("Kế hoạch là gợi ý; bạn chủ động chọn nhịp học.", "The plan is a suggestion; choose your own pace.")}</p>
          </div>}
          <SpeakingPlanCard week={roadmap?.currentWeek ?? null} />
          <div className="panel p-6 mt-5">
            <h2 className="text-lg">{t("Đã lưu để làm sau", "Saved for later")}</h2>
            {saved.length
              ? saved.map((attempt) => <Link className="text-link mt-4" key={attempt.id} href={`/writing/practice?attempt=${attempt.id}`}>{attempt.title}<ArrowRight size={14} /></Link>)
              : <p className="muted mt-3">{t("Chưa có bài luyện đã lưu.", "No saved activities yet.")}</p>}
            <Link className="text-link mt-5" href="/writing/practice">{t("Tất cả bài luyện", "All practice")}<ArrowRight size={14} /></Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
