"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Clock3, Info, PenLine, RotateCcw } from "lucide-react";
import { useLearning } from "@/components/learning-provider";
import { useLocale } from "@/components/locale";
import { useWritingSession } from "@/components/writing-session";
import { Badge, Button, PageIntro } from "@/components/ui";
import { useCatalog } from "@/components/catalog-provider";
import { criteria, levels } from "@/domain/models";
import { practiceLevel } from "@/domain/level";
import { activityStatus, buildWeeklyPlan, practiceFindings, weekStart } from "@/domain/roadmap";

export default function Plan() {
  const { state, dispatch, ready, storageError } = useLearning();
  const { t } = useLocale();
  const { session: writing } = useWritingSession();
  const { getPrompt, getExercise, exerciseTitle } = useCatalog();
  const [currentWeek] = useState(() => weekStart());
  const [selectedWeek, setSelectedWeek] = useState(currentWeek);
  useEffect(() => {
    if (ready && !state.roadmapPlans[currentWeek]) dispatch({ type: "roadmap/create", week: currentWeek });
  }, [currentWeek, state.roadmapPlans, dispatch, ready]);
  const plan = state.roadmapPlans[selectedWeek] ?? buildWeeklyPlan(state, selectedWeek);
  const source = state.submissions.find((submission) => submission.id === plan.sourceSubmissionId);
  const weeks = [...new Set([currentWeek, ...Object.keys(state.roadmapPlans)])].sort().reverse();
  const statusLabels = { pending: t("Chưa làm", "To do"), done: t("Đã làm", "Done"), saved: t("Đã lưu", "Saved"), skipped: t("Bỏ qua", "Skipped") };
  const saved = Object.entries(state.practiceStatuses).filter(([, status]) => status === "saved").flatMap(([key]) => {
    for (const submission of state.submissions) {
      const finding = practiceFindings(submission).find((f) => `${submission.id}:${f.id}` === key);
      if (finding) return [{ key, submission, finding }];
    }
    return [];
  });
  return (
    <div className="container page-body">
      <PageIntro eyebrow={t("KẾ HOẠCH LUYỆN TẬP", "YOUR PRACTICE PLAN")} title={t("Lộ trình tuần của bạn", "Your weekly learning plan")} description={t("Chọn hoạt động phù hợp từ bài viết và các điểm cần tự rà soát. Hoàn thành bài luyện chưa đồng nghĩa đã thành thạo kỹ năng.", "Choose activities from your writing and feedback. Completing practice does not prove skill mastery.")} />
      <div className="filter-bar">
        <label htmlFor="plan-week">{t("Tuần bắt đầu", "Week beginning")}</label>
        <select id="plan-week" className="input filter-select" value={selectedWeek} onChange={(e) => setSelectedWeek(e.target.value)}>{weeks.map((week) => <option key={week} value={week}>{week}{week === currentWeek ? t(" · Tuần này", " · This week") : ""}</option>)}</select>
        <Badge tone="green">{t("Mục tiêu", "Target")} {plan.targetBand.toFixed(1)}</Badge>
        {selectedWeek === currentWeek && <Button variant="secondary" onClick={() => dispatch({ type: "roadmap/create", week: currentWeek, regenerate: true })}><RotateCcw size={15} />{t("Cập nhật kế hoạch", "Update plan")}</Button>}
      </div>
      {source && <p className="mb-5">{t("Lộ trình dựa trên bài", "Plan based on the essay")} <Link className="text-link" href={`/reports/${source.id}`}>{getPrompt(source.promptId)?.title ?? t("Xem báo cáo", "View report")}</Link></p>}
      {source && !plan.activities.some((activity) => activity.kind === "practice" && activity.submissionId === source.id) && <p className="inline-warning mb-5">{t("Báo cáo này chưa có điểm cụ thể để chọn bài luyện. Bạn có thể viết một bài mới để lấy thêm phản hồi.", "This report has no specific practice points yet. Write another essay to get more feedback.")}</p>}
      {plan.targetBand !== state.profile.targetBand && selectedWeek === currentWeek && <p className="inline-warning mb-5" role="status">{t("Bạn đã đổi band mục tiêu. Cập nhật kế hoạch để dùng mục tiêu mới; hoạt động đã hoàn thành vẫn được giữ.", "Your target changed. Update the plan to use it; completed activities will be kept.")}</p>}
      {storageError && <p className="inline-warning mb-5" role="alert">{storageError}</p>}
      <div className="plan-layout">
        <section className="plan-steps" aria-label={t("Hoạt động trong tuần", "Weekly activities")}>
          {plan.activities.map((activity, i) => {
            const submission = state.submissions.find((s) => s.id === activity.submissionId);
            const finding = submission && practiceFindings(submission).find((f) => f.id === activity.findingId);
            const practice = submission && finding ? practiceLevel(state, submission, finding) : undefined;
            const level = activity.level ?? practice?.level;
            const focus = finding && level && !finding.suggestion ? finding.action || getExercise(finding.skill, level)?.focus[0] : undefined;
            const criterion = finding ? criteria[finding.criterion] : undefined;
            const band = finding ? submission?.evaluation.scores[finding.criterion] : undefined;
            const unavailable = activity.kind === "practice" && !finding;
            const status = activityStatus(state, activity, selectedWeek);
            const title = activity.kind === "write" ? t("Viết một bài Task 2", "Write a Task 2 essay") : activity.kind === "guide" ? t("Hiểu bốn tiêu chí chấm", "Understand the four criteria") : finding ? t(exerciseTitle(finding.skill) ?? `Luyện ${finding.criterion}`, `Practice ${finding.criterion}`) : t("Bài luyện không còn khả dụng", "Practice is no longer available");
            const href = activity.kind === "write" ? writing ? "/workspace" : "/library" : activity.kind === "guide" ? "/guide" : `/practice?${new URLSearchParams({ submission: activity.submissionId ?? "", finding: activity.findingId ?? "", week: selectedWeek })}`;
            return <article className={`plan-step panel ${status === "done" ? "done" : ""}`} key={activity.id}>
              <div className="plan-number">{status === "done" ? <Check size={21} /> : String(i + 1).padStart(2, "0")}</div>
              <div className="plan-step-content">
                <div className="flex items-center flex-wrap gap-3 mb-3"><Badge tone={status === "done" ? "green" : "neutral"}>{statusLabels[status]}</Badge>{level && <Badge>{t(`Mức ${levels[level].name}`, `${levels[level].nameEn} level`)}</Badge>}<span className="text-xs muted flex gap-1 items-center"><Clock3 size={13} />{activity.kind === "write" ? t("40 phút", "40 minutes") : t("Khoảng 5 phút", "About 5 minutes")}</span></div>
                <h2>{title}</h2>
                <p className="step-reason"><Info size={15} />{finding && criterion ? <span>{t(criterion.short, criterion.name)}{finding.title === criterion.short ? "" : ` · ${finding.title}`}{finding.paragraph ? ` · ${t("Đoạn", "Paragraph")} ${finding.paragraph}` : ""}</span> : t("Tạo điểm bắt đầu cho chu kỳ viết, đọc phản hồi, luyện và áp dụng lại.", "Start a cycle of writing, feedback, practice and application.")}</p>
                {finding?.suggestion && <p className="mb-2 text-sm" lang="en">{finding.evidence} → <strong>{finding.suggestion}</strong></p>}
                {finding && !finding.evidence && band != null && <p className="mb-2 text-sm">Band {band.toFixed(1)} · {t("Mục tiêu", "Target")} {plan.targetBand.toFixed(1)}</p>}
                {focus && <p className="mb-2 text-sm">{t("Trọng tâm", "Focus")} · {focus}</p>}
                {!unavailable && <Link className="text-link" href={href}>{status === "done" ? t("Xem lại", "Review") : t("Bắt đầu hoạt động", "Start activity")}<ArrowRight size={15} /></Link>}
              </div>
              <PenLine className="plan-step-icon" size={22} />
            </article>;
          })}
        </section>
        <aside className="plan-aside">
          <div className="plan-goal"><span className="eyebrow">{t("MỤC TIÊU TUẦN", "WEEKLY GOAL")}</span><div className="plan-band">{plan.targetBand.toFixed(1)}<span>{t("Band mục tiêu", "Target band")}</span></div><p>{t("Hoàn thành một bài viết và luyện các điểm cần rà soát. Kế hoạch là gợi ý; bạn chủ động chọn nhịp học.", "Complete an essay and practice the points you want to review. You choose your own pace.")}</p></div>
          <div className="panel p-6 mt-5"><h2 className="text-lg">{t("Đã lưu để làm sau", "Saved for later")}</h2>{saved.length ? saved.map(({ key, submission, finding }) => <Link className="text-link mt-4" key={key} href={`/practice?submission=${submission.id}&finding=${finding.id}`}>{t(exerciseTitle(finding.skill) ?? `Luyện ${finding.criterion}`, `Practice ${finding.criterion}`)}<ArrowRight size={14} /></Link>) : <p className="muted mt-3">{t("Chưa có bài luyện đã lưu.", "No saved activities yet.")}</p>}<p className="muted text-sm mt-5">{t("Kế hoạch và trạng thái được lưu trên trình duyệt này. Bản POC chưa đồng bộ nhiều thiết bị.", "Plans and activity statuses are saved in this browser. Cross-device sync is not available yet.")}</p></div>
        </aside>
      </div>
    </div>
  );
}
