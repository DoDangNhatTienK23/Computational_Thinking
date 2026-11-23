export type ReviewDecision = "approved" | "rejected" | "changes";
export type Reviewable = { kind: "prompt" | "exercise"; source: string; license: "owned" | "permitted" | "unknown"; answerKey: string; skill: string };
export type PreviewAccount = { id: string; role: "admin" | "learner"; status: "active" | "locked" | "deleted" };

export function reviewError(item: Reviewable, decision: ReviewDecision, reason: string): string {
  if (decision !== "approved" && !reason.trim()) return "Cần nhập lý do / A reason is required.";
  if (decision === "approved" && (!item.source.trim() || item.license === "unknown")) return "Cần nguồn và giấy phép rõ ràng / A verified source and license are required.";
  if (decision === "approved" && item.kind === "exercise" && (!item.answerKey.trim() || !item.skill)) return "Bài luyện cần đáp án và kỹ năng / Exercises require an answer key and skill.";
  return "";
}

export function accountActionError(users: PreviewAccount[], id: string, selfId: string, reason: string): string {
  const user = users.find((entry) => entry.id === id);
  if (!user || user.status === "deleted") return "Tài khoản đã xóa không thể mở khóa / Deleted accounts cannot be unlocked.";
  if (user.status === "active" && user.id === selfId) return "Không thể tự khóa / You cannot lock yourself.";
  if (user.status === "active" && user.role === "admin" && users.filter((entry) => entry.role === "admin" && entry.status === "active").length === 1) return "Không thể khóa quản trị viên cuối / The last active admin is protected.";
  if (!reason.trim()) return "Cần nhập lý do / A reason is required.";
  return "";
}

export function activateRubric<T extends { id: string; active: boolean }>(versions: T[], id: string): T[] {
  if (!versions.some((version) => version.id === id)) return versions;
  return versions.map((version) => ({ ...version, active: version.id === id }));
}
