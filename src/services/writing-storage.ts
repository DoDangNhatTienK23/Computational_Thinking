import type { BackupStore, DraftBackup } from "./draft-sync";

/** Những gì trình duyệt giữ tạm cho phiên viết. Lỗi lưu trữ được bỏ qua: máy chủ vẫn là bản chính. */
const key = (userId: string, name: string) => `bandcraft.writing.v1.${encodeURIComponent(userId)}.${name}`;

function read<T>(name: string): T | null {
  try {
    const value = window.localStorage.getItem(name);
    return value ? (JSON.parse(value) as T) : null;
  } catch {
    return null;
  }
}
function write(name: string, value: unknown) {
  try {
    if (value === null) window.localStorage.removeItem(name);
    else window.localStorage.setItem(name, JSON.stringify(value));
  } catch { /* Trình duyệt chặn lưu trữ. */ }
}

export function draftBackup(userId: string, sessionId: string): BackupStore {
  const name = key(userId, `draft.${sessionId}`);
  return {
    read: () => {
      const value = read<DraftBackup>(name);
      return typeof value?.content === "string" && typeof value.baseVersion === "number" ? value : null;
    },
    write: (backup) => write(name, backup),
    clear: () => write(name, null),
  };
}

/** Bài đang nộp dở: gửi lại sau khi tải trang sẽ nhận đúng kết quả lần đầu. */
export interface PendingSubmit { sessionId: string; content: string; baseVersion: number }
export const pendingSubmit = {
  read: (userId: string) => read<PendingSubmit>(key(userId, "submit")),
  write: (userId: string, value: PendingSubmit | null) => write(key(userId, "submit"), value),
};

/** Bài gốc của bản sửa khi bài gốc chỉ có trên trình duyệt (báo cáo mẫu hoặc bài cũ). */
export const localRevision = {
  read: (userId: string, sessionId: string) => read<string>(key(userId, `revision.${sessionId}`)),
  write: (userId: string, sessionId: string, value: string | null) => write(key(userId, `revision.${sessionId}`), value),
};
