// Giữ việc đang làm dở ở phòng nói khi học viên chuyển trang: đề đang chọn (nhớ cả sau khi tải lại)
// và bản ghi chưa nộp (chỉ trong bộ nhớ của tab, mất khi tải lại hoặc đóng tab). Tách theo tài khoản.

export interface SpeakingClip { blob: Blob; seconds: number; key: string; promptCode: string }
interface Held { userId: string; clip: SpeakingClip | null; consent: boolean }

let held: Held | null = null;

const mine = (userId: string): Held => {
  if (held?.userId !== userId) held = { userId, clip: null, consent: false };
  return held;
};
const promptKey = (userId: string) => `bandcraft:speaking-prompt:${userId}`;

export const speakingDraft = {
  clip: (userId: string) => mine(userId).clip,
  setClip(userId: string, clip: SpeakingClip | null) { mine(userId).clip = clip; },
  consent: (userId: string) => mine(userId).consent,
  setConsent(userId: string, consent: boolean) { mine(userId).consent = consent; },
  prompt(userId: string): string | null {
    try { return localStorage.getItem(promptKey(userId)); } catch { return null; }
  },
  setPrompt(userId: string, code: string) {
    try { localStorage.setItem(promptKey(userId), code); } catch { /* Trình duyệt chặn lưu trữ: chỉ mất việc nhớ đề. */ }
  },
};
