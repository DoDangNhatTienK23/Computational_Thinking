import { practiceLevel } from "./level";
import type { LearningState, WeeklyActivity, WeeklyPlan } from "./models";

export function weekStart(date = new Date()): string {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  monday.setDate(monday.getDate() - (monday.getDay() + 6) % 7);
  return `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, "0")}-${String(monday.getDate()).padStart(2, "0")}`;
}

export function validWeek(week: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(week)) return false;
  const date = new Date(`${week}T00:00:00`);
  return Number.isFinite(date.getTime()) && weekStart(date) === week;
}

export function activityStatus(state: LearningState, activity: WeeklyActivity, week: string) {
  const start = new Date(`${week}T00:00:00`);
  const end = new Date(start); end.setDate(end.getDate() + 7);
  if (activity.kind === "write")
    return state.submissions.some((s) => !s.isDemo && new Date(s.createdAt) >= start && new Date(s.createdAt) < end) ? "done" : "pending";
  if (activity.kind === "guide") return "pending";
  const key = `${activity.submissionId}:${activity.findingId}`;
  if (activity.completedAt && weekStart(new Date(activity.completedAt)) === week) return "done";
  if (state.attempts.some((a) => a.submissionId === activity.submissionId && a.findingId === activity.findingId && weekStart(new Date(a.completedAt)) === week)) return "done";
  return state.practiceStatuses[key] ?? "pending";
}

export function buildWeeklyPlan(state: LearningState, week: string): WeeklyPlan {
  const latest = state.submissions.filter((s) => !s.isDemo).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  const activities: WeeklyActivity[] = [{ id: "write", kind: "write" }];
  if (latest) {
    const findings = [...latest.evaluation.findings].sort((a, b) => Number(b.kind === "observation") - Number(a.kind === "observation"));
    for (const finding of findings.slice(0, 3)) activities.push({ id: `${latest.id}:${finding.id}`, kind: "practice", submissionId: latest.id, findingId: finding.id, level: practiceLevel(state, latest, finding).level });
  } else activities.push({ id: "guide", kind: "guide" });
  return { week, targetBand: state.profile.targetBand, activities };
}
