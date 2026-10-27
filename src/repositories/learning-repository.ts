import { stateSchema, type LearningState } from "../domain/models";

export const STORAGE_KEY = "bandcraft.learning.v1";
export interface LearningRepository {
  load(): LearningState | null;
  save(state: LearningState): void;
  clear(): void;
}
/** Synchronous browser storage; a remote adapter needs an asynchronous contract. */
export class BrowserLearningRepository implements LearningRepository {
  constructor(
    private storage: Pick<Storage, "getItem" | "setItem" | "removeItem">,
  ) {}
  load() {
    const stored = this.storage.getItem(STORAGE_KEY);
    if (!stored) return null;
    return stateSchema.parse(JSON.parse(stored));
  }
  save(state: LearningState) {
    this.storage.setItem(STORAGE_KEY, JSON.stringify(stateSchema.parse(state)));
  }
  clear() {
    this.storage.removeItem(STORAGE_KEY);
  }
}
