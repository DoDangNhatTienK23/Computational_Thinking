import type { Finding, LearningState, LevelId, Submission } from "./models";

export type LevelSource = "feedback" | "score" | "target";
export interface PracticeLevel {
  level: LevelId;
  source: LevelSource;
}

export function levelForBand(band: number): LevelId {
  if (band >= 7) return "advanced";
  if (band >= 5.5) return "developing";
  return "foundation";
}

/**
 * The evaluator's judgement for this point wins over the criterion band. Without
 * either, practise one band below the learner's own target instead of guessing a level.
 */
export function practiceLevel(
  state: LearningState,
  submission: Submission,
  finding: Finding,
): PracticeLevel {
  if (finding.level) return { level: finding.level, source: "feedback" };
  const band = submission.evaluation.scores[finding.criterion];
  if (band !== null) return { level: levelForBand(band), source: "score" };
  return { level: levelForBand(state.profile.targetBand - 1), source: "target" };
}
