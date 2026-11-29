import type { SessionView } from "../domain/writing";
import { WritingApiError } from "./writing-api";

/** Bản tạm trong trình duyệt, dùng khi chưa gửi được lên máy chủ (UC-LRN-04 AF-01). */
export interface DraftBackup { content: string; baseVersion: number }
export interface BackupStore {
  read(): DraftBackup | null;
  write(backup: DraftBackup): void;
  clear(): void;
}

export interface DraftState {
  content: string;
  /** Nội dung và phiên bản mới nhất máy chủ đã nhận. */
  savedContent: string;
  version: number;
  savedAt: string | null;
  status: "saved" | "dirty" | "saving" | "offline" | "conflict" | "closed";
  /** Bản trên máy chủ khi hai nơi cùng sửa. */
  remote: SessionView | null;
}

export function createDraftSync(session: SessionView, options: {
  send: (content: string, baseVersion: number) => Promise<SessionView>;
  backup: BackupStore;
  onChange?: (state: DraftState) => void;
  onSaved?: (session: SessionView) => void;
}) {
  const { send, backup } = options;
  let state: DraftState = {
    content: session.content,
    savedContent: session.content,
    version: session.version,
    savedAt: session.savedAt,
    status: "saved",
    remote: null,
  };
  let inFlight: Promise<void> | null = null;
  const set = (patch: Partial<DraftState>) => {
    state = { ...state, ...patch };
    options.onChange?.(state);
  };

  const kept = backup.read();
  if (kept && kept.content !== session.content) {
    // Máy chủ chưa đổi từ lúc giữ bản tạm thì gửi tiếp; đã đổi thì để học viên chọn.
    state = kept.baseVersion === session.version
      ? { ...state, content: kept.content, status: "dirty" }
      : { ...state, content: kept.content, status: "conflict", remote: session };
  } else if (kept) backup.clear();

  async function push() {
    const content = state.content;
    set({ status: "saving" });
    try {
      const saved = await send(content, state.version);
      const pending = state.content !== content;
      if (pending) backup.write({ content: state.content, baseVersion: saved.version });
      else backup.clear();
      set({ savedContent: content, version: saved.version, savedAt: saved.savedAt, status: pending ? "dirty" : "saved" });
      options.onSaved?.(saved);
    } catch (error) {
      if (error instanceof WritingApiError && error.code === "conflict" && error.session)
        set({ status: "conflict", remote: error.session });
      else if (error instanceof WritingApiError && (error.code === "closed" || error.code === "not_found"))
        set({ status: "closed" });
      else set({ status: "offline" });
    }
  }

  const blocked = () => state.status === "conflict" || state.status === "closed";

  return {
    get state() { return state; },
    edit(content: string) {
      if (blocked() || content === state.content) return;
      backup.write({ content, baseVersion: state.version });
      set({ content, status: state.status === "saved" ? "dirty" : state.status });
    },
    /** Gửi phần chưa lưu. Trả về true khi máy chủ đã có đúng nội dung đang hiện. */
    async flush(): Promise<boolean> {
      while (inFlight) await inFlight;
      if (blocked()) return false;
      if (state.content !== state.savedContent) {
        inFlight = push().finally(() => { inFlight = null; });
        await inFlight;
      } else if (state.status !== "saved") set({ status: "saved" });
      return !blocked() && state.content === state.savedContent;
    },
    /** Dữ liệu mới đọc từ máy chủ, ví dụ khi quay lại tab sau khi viết ở thiết bị khác. */
    receive(latest: SessionView) {
      if (inFlight || blocked() || latest.version <= state.version) return;
      if (state.content === state.savedContent)
        set({ content: latest.content, savedContent: latest.content, version: latest.version, savedAt: latest.savedAt, status: "saved" });
      else set({ status: "conflict", remote: latest });
    },
    useRemote() {
      const latest = state.remote;
      if (!latest) return;
      backup.clear();
      set({ content: latest.content, savedContent: latest.content, version: latest.version, savedAt: latest.savedAt, status: "saved", remote: null });
    },
  };
}
export type DraftSync = ReturnType<typeof createDraftSync>;
