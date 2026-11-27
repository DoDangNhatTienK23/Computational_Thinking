import {
  countWords,
  remainingTime,
  type Draft,
  type LearningState,
  type PracticeAttempt,
  type Submission,
} from "./models";
import { activityStatus, buildWeeklyPlan, practiceFindings, validWeek, weekStart } from "./roadmap";

export type LearningAction =
  | { type: "draft/start"; draft: Draft }
  | { type: "draft/archive" }
  | { type: "draft/restore"; id: string }
  | { type: "draft/submit"; id: string; now: number }
  | { type: "roadmap/create"; week: string; regenerate?: boolean; submissionId?: string }
  | {
      type: "draft/update";
      patch: Partial<Pick<Draft, "essay">>;
      updatedAt: string;
    }
  | { type: "timer/start"; now: number }
  | { type: "timer/pause"; now: number }
  | { type: "timer/extend"; updatedAt: string }
  | { type: "submission/record"; submission: Submission; snapshot: Draft }
  | { type: "submission/delete"; id: string }
  | { type: "practice/draft"; key: string; response: string }
  | { type: "practice/status"; key: string; status: "saved" | "skipped" }
  | { type: "practice/complete"; attempt: PracticeAttempt }
  | { type: "report/view"; id: string }
  | {
      type: "finding/vote";
      submissionId: string;
      findingId: string;
      vote: "helpful" | "unhelpful" | "issue";
      note?: string;
    }
  | { type: "bookmark/toggle"; promptId: string }
  | { type: "profile/update"; profile: LearningState["profile"] };

export function applyLearningAction(
  state: LearningState,
  action: LearningAction,
): LearningState {
  const draft = state.draft;
  switch (action.type) {
    case "roadmap/create": {
      const existing = state.roadmapPlans[action.week];
      if (!validWeek(action.week) || (existing && !action.regenerate && !action.submissionId)) return state;
      const sourceId = action.submissionId ?? existing?.sourceSubmissionId;
      const source = state.submissions.find((s) => s.id === sourceId && !s.isDemo);
      if (action.submissionId && !source) return state;
      const plan = buildWeeklyPlan(state, action.week, source);
      const completed = existing?.activities.filter((a) => activityStatus(state, a, action.week) === "done") ?? [];
      const byId = new Map(completed.map((activity) => [activity.id, activity]));
      plan.activities = source
        ? [...plan.activities.map((activity) => byId.get(activity.id) ?? activity), ...completed.filter((activity) => !plan.activities.some((a) => a.id === activity.id))]
        : [...completed, ...plan.activities.filter((activity) => !byId.has(activity.id))];
      return { ...state, roadmapPlans: { ...state.roadmapPlans, [action.week]: plan } };
    }
    case "draft/start":
      return { ...state, draft: action.draft,
        archivedDrafts: draft && draft.id !== action.draft.id
          ? [draft, ...state.archivedDrafts.filter((item) => item.id !== draft.id)]
          : state.archivedDrafts };
    case "draft/archive":
      return draft ? { ...state, draft: null, archivedDrafts: [draft, ...state.archivedDrafts.filter((item) => item.id !== draft.id)] } : state;
    case "draft/restore": {
      const saved = state.archivedDrafts.find((item) => item.id === action.id);
      if (!saved || draft) return state;
      return { ...state, draft: saved, archivedDrafts: state.archivedDrafts.filter((item) => item.id !== action.id) };
    }
    case "draft/update":
      return draft && !draft.submittedAt
        ? {
            ...state,
            draft: { ...draft, ...action.patch, updatedAt: action.updatedAt },
          }
        : state;
    case "draft/submit": {
      if (!draft || draft.id !== action.id || draft.submittedAt || countWords(draft.essay) < 10)
        return state;
      const submittedAt = new Date(action.now).toISOString();
      return {
        ...state,
        draft: {
          ...draft,
          remainingSeconds: remainingTime(draft, action.now),
          deadlineAt: null,
          updatedAt: submittedAt,
          submittedAt,
        },
      };
    }
    case "timer/start": {
      if (!draft || draft.submittedAt || draft.deadlineAt !== null || draft.remainingSeconds <= 0)
        return state;
      return {
        ...state,
        draft: {
          ...draft,
          deadlineAt: action.now + draft.remainingSeconds * 1000,
          updatedAt: new Date(action.now).toISOString(),
        },
      };
    }
    case "timer/pause":
      if (!draft || draft.submittedAt || draft.mode === "exam" || draft.deadlineAt === null)
        return state;
      return {
        ...state,
        draft: {
          ...draft,
          deadlineAt: null,
          remainingSeconds: remainingTime(draft, action.now),
          updatedAt: new Date(action.now).toISOString(),
        },
      };
    case "timer/extend":
      if (
        !draft ||
        draft.submittedAt ||
        draft.durationMinutes >= 120 ||
        remainingTime(draft, Date.parse(action.updatedAt)) !== 0
      )
        return state;
      return {
        ...state,
        draft: {
          ...draft,
          mode: "practice",
          deadlineAt: null,
          remainingSeconds: 600,
          durationMinutes: Math.min(120, draft.durationMinutes + 10),
          updatedAt: action.updatedAt,
        },
      };
    case "submission/record":
      return {
        ...state,
        draft:
          draft?.id === action.snapshot.id &&
          draft.essay === action.snapshot.essay &&
          draft.updatedAt === action.snapshot.updatedAt
            ? null
            : draft,
        submissions: state.submissions.some((s) => s.id === action.submission.id)
          ? state.submissions
          : [action.submission, ...state.submissions],
      };
    case "submission/delete":
      return deleteSubmission(state, action.id);
    case "practice/draft":
      return {
        ...state,
        exerciseDrafts: { ...state.exerciseDrafts, [action.key]: action.response },
      };
    case "practice/status": {
      const valid = state.submissions.some((s) => practiceFindings(s).some((f) => `${s.id}:${f.id}` === action.key));
      return valid ? { ...state, practiceStatuses: { ...state.practiceStatuses, [action.key]: action.status } } : state;
    }
    case "practice/complete": {
      const attempt = action.attempt;
      const submission = state.submissions.find(
        (s) => s.id === attempt.submissionId,
      );
      if (
        !submission || !practiceFindings(submission).some((f) => f.id === attempt.findingId) ||
        countWords(attempt.response) < 15 ||
        attempt.checks.length !== 3 ||
        !attempt.checks.every(Boolean)
      )
        return state;
      const key = `${attempt.submissionId}:${attempt.findingId}`;
      return {
        ...state,
        roadmapPlans: Object.fromEntries(Object.entries(state.roadmapPlans).map(([week, plan]) => [week, {
          ...plan,
          activities: plan.activities.map((activity) => {
            if (activity.kind !== "practice" || activity.completedAt) return activity;
            const completed = [attempt, ...state.attempts].find((a) => a.submissionId === activity.submissionId && a.findingId === activity.findingId && weekStart(new Date(a.completedAt)) === week);
            return completed ? { ...activity, completedAt: completed.completedAt } : activity;
          }),
        }])),
        practiceStatuses: Object.fromEntries(Object.entries(state.practiceStatuses).filter(([statusKey]) => statusKey !== key)),
        exerciseDrafts: Object.fromEntries(
          Object.entries(state.exerciseDrafts).filter(
            ([draftKey]) => draftKey !== key,
          ),
        ),
        attempts: [
          attempt,
          ...state.attempts.filter(
            (a) =>
              a.submissionId !== attempt.submissionId ||
              a.findingId !== attempt.findingId,
          ),
        ],
      };
    }
    case "report/view":
      return state.reportViews.includes(action.id) ||
        !state.submissions.some((s) => s.id === action.id)
        ? state
        : { ...state, reportViews: [...state.reportViews, action.id] };
    case "finding/vote":
      if (
        (action.note?.length ?? 0) > 1000 ||
        !state.submissions.some(
          (s) =>
            s.id === action.submissionId &&
            s.evaluation.findings.some((f) => f.id === action.findingId),
        )
      )
        return state;
      return {
        ...state,
        feedbackVotes: {
          ...state.feedbackVotes,
          [`${action.submissionId}:${action.findingId}`]: action.vote,
        },
        feedbackNotes: action.note !== undefined
          ? { ...state.feedbackNotes, [`${action.submissionId}:${action.findingId}`]: action.note.trim() }
          : state.feedbackNotes,
      };
    case "bookmark/toggle":
      return {
        ...state,
        bookmarks: state.bookmarks.includes(action.promptId)
          ? state.bookmarks.filter((id) => id !== action.promptId)
          : [...state.bookmarks, action.promptId],
      };
    case "profile/update":
      return { ...state, profile: action.profile };
  }
}

export function practiceSessionState(
  state: LearningState,
  submissionId: string,
  findingId: string,
) {
  const previous = state.attempts.find(
    (a) => a.submissionId === submissionId && a.findingId === findingId,
  );
  const key = `${submissionId}:${findingId}`;
  const hasDraft = Object.hasOwn(state.exerciseDrafts, key);
  return {
    previous,
    response: hasDraft ? state.exerciseDrafts[key] : (previous?.response ?? ""),
    checks: hasDraft
      ? [false, false, false]
      : (previous?.checks ?? [false, false, false]),
    complete: !hasDraft && !!previous,
  };
}

/** Delete dependent personal records while retaining immutable revision snapshots. */
export function deleteSubmission(
  state: LearningState,
  id: string,
): LearningState {
  return {
    ...state,
    submissions: state.submissions.filter((s) => s.id !== id),
    attempts: state.attempts.filter((a) => a.submissionId !== id),
    feedbackVotes: Object.fromEntries(
      Object.entries(state.feedbackVotes).filter(
        ([key]) => !key.startsWith(`${id}:`),
      ),
    ),
    feedbackNotes: Object.fromEntries(Object.entries(state.feedbackNotes).filter(([key]) => !key.startsWith(`${id}:`))),
    practiceStatuses: Object.fromEntries(Object.entries(state.practiceStatuses).filter(([key]) => !key.startsWith(`${id}:`))),
    roadmapPlans: Object.fromEntries(Object.entries(state.roadmapPlans).map(([week, plan]) => [week, { ...plan, sourceSubmissionId: plan.sourceSubmissionId === id ? undefined : plan.sourceSubmissionId, activities: plan.activities.filter((activity) => activity.submissionId !== id) }])),
    exerciseDrafts: Object.fromEntries(
      Object.entries(state.exerciseDrafts).filter(
        ([key]) => !key.startsWith(`${id}:`),
      ),
    ),
    reportViews: state.reportViews.filter((view) => view !== id),
  };
}
export function learningProgress(state: LearningState) {
  const personal = state.submissions.filter((s) => !s.isDemo);
  const latest = personal[0] ?? state.submissions.find((s) => s.isDemo);
  const relevantAttempts = state.attempts.filter(
    (a) => a.submissionId === latest?.id,
  );
  const transferred = state.attempts.some((a) => {
    const source = state.submissions.find((s) => s.id === a.submissionId);
    return (
      source &&
      personal.some(
        (s) => s.promptId !== source.promptId && s.createdAt > a.completedAt,
      )
    );
  });
  return {
    latest,
    personal,
    relevantAttempts,
    written: personal.length > 0,
    read: !!latest && state.reportViews.includes(latest.id),
    practiced: relevantAttempts.length > 0,
    transferred,
  };
}
