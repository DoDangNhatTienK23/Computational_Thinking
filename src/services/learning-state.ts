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
    // Giữ bài chờ chấm cho đến khi báo cáo được lưu.
    return {
      state: action.type === "submission/record" ? state : next,
      saved: false,
    };
  }
}
