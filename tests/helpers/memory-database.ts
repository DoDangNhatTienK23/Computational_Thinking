import { memoryAdapter } from "better-auth/adapters/memory";

// Bộ nhớ giả cần đúng tên bảng như cấu hình trong create-auth.ts.
export const memoryDatabase = () =>
  memoryAdapter({ users: [], sessions: [], accounts: [], verifications: [], rate_limits: [] });
