// Worker chấm Speaking: lấy bản ghi đang chờ, gửi cho dịch vụ của team AI, lưu bản chép lời và điểm.
// Chạy trên cùng máy với dịch vụ: npm run worker:speaking   (thêm -- --once để chấm hết rồi thoát)
import { setTimeout as sleep } from "node:timers/promises";
import { Pool } from "pg";
import {
  claimAttempt, completeAttempt, failAttempt, releaseAttempt, requeueStaleAttempts, type ClaimedAttempt,
} from "../src/server/repositories/speaking";
import { createSpeakingClient, SpeakingServiceError } from "../src/server/speaking/client";

const IDLE_MS = 3000;
const WAIT_MS = 10000;

async function main() {
  const once = process.argv.includes("--once");
  if (!process.env.DATABASE_URL) throw new Error("Chưa có DATABASE_URL trong .env.local.");
  const client = createSpeakingClient(process.env.SPEAKING_AI_URL || "http://127.0.0.1:8002");
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 3 });
  pool.on("error", (error) => console.error("Mất kết nối database:", error.message));

  const stop = new AbortController();
  let holding: ClaimedAttempt | null = null;
  const shutdown = async () => {
    if (stop.signal.aborted) process.exit(1);
    stop.abort();
    if (!holding) return;
    await releaseAttempt(pool, holding).catch(() => { /* Sẽ được xếp lại khi quá hạn. */ });
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());

  console.log("Worker chấm Speaking đang chạy. Nhấn Ctrl+C để dừng.");
  const pause = (ms: number) => sleep(ms, undefined, { signal: stop.signal }).catch(() => { /* Được yêu cầu dừng. */ });
  let waiting = false;
  while (!stop.signal.aborted) {
    try {
      // Chỉ nhận việc khi dịch vụ sẵn sàng, để bài không bị đánh lỗi vì AI chưa bật.
      if (!(await client.ready())) {
        if (once) throw new Error("Dịch vụ Speaking chưa sẵn sàng. Xem mục Speaking Part 2 trong README.");
        if (!waiting) console.log("Chờ dịch vụ Speaking sẵn sàng…");
        waiting = true;
        await pause(WAIT_MS);
        continue;
      }
      waiting = false;
      await requeueStaleAttempts(pool);
      const run = await claimAttempt(pool);
      if (!run) {
        if (once) break;
        await pause(IDLE_MS);
        continue;
      }
      holding = run;
      const started = Date.now();
      let outcome: string;
      try {
        const output = await client.assess(run);
        outcome = await completeAttempt(pool, run, { ...output, latencyMs: Date.now() - started }) ? "succeeded" : "bỏ qua (đã xóa)";
      } catch (error) {
        if (!(error instanceof SpeakingServiceError)) throw error;
        if (error.code === "busy") {
          await releaseAttempt(pool, run);
          await pause(WAIT_MS);
          outcome = "dịch vụ đang bận";
        } else {
          outcome = `${await failAttempt(pool, run, error.code, error.transient, Date.now() - started)} (${error.code})`;
        }
      }
      holding = null;
      // Không ghi nội dung lời nói vào log.
      console.log(`${new Date().toLocaleTimeString("vi-VN")} · ${run.id} · ${outcome}`);
    } catch (error) {
      if (once) throw error;
      console.error("Worker gặp lỗi, thử lại sau:", error instanceof Error ? error.message : error);
      await pause(WAIT_MS);
    }
  }
  await pool.end();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
