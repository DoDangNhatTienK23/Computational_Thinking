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
    private key: string,
  ) {}
  load() {
    const stored = this.storage.getItem(this.key);
    if (!stored) return null;
    return stateSchema.parse(JSON.parse(stored));
  }
  save(state: LearningState) {
    this.storage.setItem(this.key, JSON.stringify(stateSchema.parse(state)));
  }
  clear() {
    this.storage.removeItem(this.key);
  }
}

/** Bài viết và báo cáo của tài khoản nằm trên máy chủ, không ghi xuống trình duyệt. */
export function withoutServerEssays(repository: LearningRepository): LearningRepository {
  return {
    load: () => repository.load(),
    save: (state) => repository.save({ ...state, submissions: state.submissions.filter((item) => item.isDemo) }),
    clear: () => repository.clear(),
  };
}

export function accountStorageKey(userId: string): string {
  if (!userId) throw new Error("A user id is required for account storage");
  return `${STORAGE_KEY}.user.${encodeURIComponent(userId)}`;
}
