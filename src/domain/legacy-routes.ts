/** Địa chỉ cũ từ khi ứng dụng chỉ có Writing, chuyển sang địa chỉ theo kỹ năng để liên kết đã lưu vẫn mở được. */
export const legacyRoutes = [
  { source: "/workspace", destination: "/writing/write" },
  { source: "/workspace/grading", destination: "/writing/grading" },
  { source: "/library", destination: "/writing/prompts" },
  { source: "/reports", destination: "/writing/history" },
  { source: "/reports/:id", destination: "/writing/history/:id" },
  { source: "/practice", destination: "/writing/practice" },
  { source: "/guide", destination: "/writing/guide" },
] as const;
