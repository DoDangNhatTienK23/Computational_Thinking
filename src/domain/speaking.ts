/** Quy tắc Speaking dùng chung cho máy chủ và giao diện. */

export const SPEAKING_PART2_PREP_SECONDS = 60;
export const SPEAKING_PART2_MAX_SECONDS = 120;
/** Dịch vụ chấm từ chối bản ghi quá 120,25 giây, nên chỉ chừa lề rất nhỏ cho độ trễ ghi âm. */
export const SPEAKING_UPLOAD_MAX_SECONDS = 120.2;
/** Giao diện tự dừng trước mốc 2 phút một chút để file không vượt giới hạn của dịch vụ chấm. */
export const SPEAKING_RECORD_STOP_MS = 119_500;
export const SPEAKING_MIN_SECONDS = 5;
/** Hàm serverless của Vercel giới hạn khoảng 4,5 MB mỗi yêu cầu (chưa kiểm tra bản hiện hành), nên chừa lề. */
export const SPEAKING_MAX_BYTES = 4 * 1024 * 1024;
export const SPEAKING_MAX_PER_HOUR = 10;
export const SPEAKING_MAX_STORED = 50;
/** Các định dạng dịch vụ chấm đọc được (WAV, WebM, MP4). */
export const SPEAKING_MIMES = ["audio/webm", "audio/mp4", "audio/wav", "audio/x-wav"] as const;

export type SpeakingStatus = "queued" | "running" | "succeeded" | "failed";

export interface SpeakingPrompt {
  code: string;
  part: 2;
  topic: string;
  title: string;
  /** Câu mở đầu của cue card. */
  text: string;
  /** Các ý gợi ý thí sinh nên nói tới. */
  points: string[];
  source: string;
}

export interface SpeakingAttemptView {
  id: string;
  promptCode: string;
  part: number;
  status: SpeakingStatus;
  audioSeconds: number;
  transcript: string | null;
  overallBand: number | null;
  /** Kết quả chi tiết do dịch vụ AI trả về; giao diện tự kiểm tra từng trường trước khi dùng. */
  result: unknown;
  errorCode: string | null;
  createdAt: string;
}

/** Bỏ phần tham số của kiểu tệp, ví dụ "audio/webm;codecs=opus" thành "audio/webm". */
export function baseMime(value: string) {
  return value.split(";")[0].trim().toLowerCase();
}

export type UploadProblem = "mime" | "size" | "empty" | "short" | "long" | "part";

/** Kiểm tra thông tin bản ghi trước khi nhận; trả về lý do từ chối hoặc null. */
export function uploadProblem(input: { mime: string; bytes: number; seconds: number; part: number }): UploadProblem | null {
  if (!(SPEAKING_MIMES as readonly string[]).includes(baseMime(input.mime))) return "mime";
  if (input.bytes <= 0) return "empty";
  if (input.bytes > SPEAKING_MAX_BYTES) return "size";
  if (input.part !== 2) return "part";
  if (!Number.isFinite(input.seconds) || input.seconds < SPEAKING_MIN_SECONDS) return "short";
  if (input.seconds > SPEAKING_UPLOAD_MAX_SECONDS) return "long";
  return null;
}

export const uploadMessages: Record<UploadProblem, string> = {
  mime: "Định dạng âm thanh chưa được hỗ trợ.",
  size: "Bản ghi quá nặng. Hãy ghi ngắn hơn.",
  empty: "Bản ghi trống.",
  short: "Bản ghi quá ngắn. Hãy nói ít nhất vài giây.",
  long: "Bản ghi quá dài. Part 2 tối đa 2 phút.",
  part: "Hiện chỉ hỗ trợ Part 2.",
};

/**
 * Đề nên làm tiếp: đề chưa làm lần nào; hết đề mới thì đề làm cách đây lâu nhất.
 * Bản ghi lỗi không tính là đã làm, vì người học chưa nhận được phản hồi.
 */
export function suggestPromptCode(codes: string[], attempts: { promptCode: string; createdAt: string; status: SpeakingStatus }[]): string | null {
  if (!codes.length) return null;
  const last = new Map<string, string>();
  for (const attempt of attempts) {
    if (attempt.status === "failed") continue;
    const seen = last.get(attempt.promptCode);
    if (!seen || attempt.createdAt > seen) last.set(attempt.promptCode, attempt.createdAt);
  }
  const fresh = codes.find((code) => !last.has(code));
  if (fresh) return fresh;
  return [...codes].sort((a, b) => (last.get(a) ?? "").localeCompare(last.get(b) ?? ""))[0];
}
