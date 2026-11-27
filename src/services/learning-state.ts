import { applyLearningAction, type LearningAction } from "../domain/learning";
import type { LearningState } from "../domain/models";
import type { LearningRepository } from "../repositories/learning-repository";

export function applyAndPersist(
  state: LearningState,
  action: LearningAction,
  repository: LearningRepository | null,
): { state: LearningState; saved: boolean } {
  const next = applyLearningAction(state, action);
  try {
    if (!repository) throw new Error("Storage unavailable");
    repository.save(next);
    return { state: next, saved: true };
  } catch {
    // Keep an editable draft until its submission is durable.
    return {
      state: action.type === "submission/record" || action.type === "draft/submit" ? state : next,
      saved: false,
    };
  }
}
