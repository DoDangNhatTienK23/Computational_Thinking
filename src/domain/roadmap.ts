import { practiceLevel } from "./level";
import { criteria, criterionIds, type Finding, type LearningState, type Submission, type WeeklyActivity, type WeeklyPlan } from "./models";

const skillByCriterion = { TR: "argument", CC: "cohesion", LR: "precision", GRA: "sentence" } as const;

export function practiceFindings(submission: Submission): Finding[] {
  const { findings, proofreading, mistralFeedback, criterionFeedback } = submission.evaluation;
  const notes = [...findings, ...(proofreading ?? [])];
  for (const criterion of criterionIds) {
    const id = `criterion-review-${criterion}`;
    const original = mistralFeedback?.feedback[criterion] ?? criterionFeedback?.[criterion];
    if (!original || notes.some((f) => f.id === id)) continue;
    notes.push({
      id, criterion, title: criteria[criterion].short, evidence: "", action: "",
      explanation: mistralFeedback?.translations[criterion] ?? original, explanationEn: original,
      kind: "reflection", skill: skillByCriterion[criterion],
    });
  }
  return notes;
}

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

export function buildWeeklyPlan(state: LearningState, week: string, source?: Submission): WeeklyPlan {
  const latest = source ?? state.submissions.filter((s) => !s.isDemo).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  const activities: WeeklyActivity[] = [{ id: "write", kind: "write" }];
  if (latest) {
    const isAI = latest.evaluation.provider === "local-mistral";
    const findings = isAI ? prioritizedFeedback(state, latest) : [...latest.evaluation.findings]
      .sort((a, b) => Number(b.kind === "observation") - Number(a.kind === "observation"));
    const practice: WeeklyActivity[] = findings.slice(0, 3).map((finding) => ({
      id: `${latest.id}:${finding.id}`, kind: "practice", submissionId: latest.id,
      findingId: finding.id, level: practiceLevel(state, latest, finding).level,
    }));
    if (source) activities.unshift(...practice);
    else activities.push(...practice);
  } else activities.push({ id: "guide", kind: "guide" });
  return { week, targetBand: state.profile.targetBand, sourceSubmissionId: source?.id, activities };
}

function prioritizedFeedback(state: LearningState, submission: Submission) {
  const { scores } = submission.evaluation;
  const actionable = (finding: Finding) => Boolean(finding.action || finding.suggestion);
  const priorityBand = (finding: Finding) => scores[finding.criterion] ?? Infinity;
  const selected = new Map<Finding["skill"], Finding>();
  const candidates = practiceFindings(submission).filter((finding) =>
    actionable(finding) || (priorityBand(finding) < state.profile.targetBand && !finding.evidence),
  );
  candidates.sort((a, b) => Number(actionable(b)) - Number(actionable(a)) || priorityBand(a) - priorityBand(b));
  for (const finding of candidates) {
    if (!selected.has(finding.skill)) selected.set(finding.skill, finding);
  }
  return [...selected.values()];
}
