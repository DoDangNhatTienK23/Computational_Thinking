// Worker chấm bài: lấy lượt chấm đang chờ trong database, chấm và lưu kết quả.
// Chạy: npm run worker            (cần LLM_BASE_URL và dịch vụ AI đang chạy)
//       npm run worker -- --basic (chỉ kiểm tra cơ bản, không có band)
//       thêm --once để chấm hết bài đang chờ rồi thoát.
import { setTimeout as sleep } from "node:timers/promises";
import { Pool } from "pg";
import { basicGrader, createLocalGrader, processNext, type Grader } from "../src/server/grading/grader";
import { maintainQueue, releaseRun, type ClaimedRun } from "../src/server/repositories/assessment-queue";

const IDLE_MS = 3000;
const WAIT_MS = 10000;

function chooseGrader(basic: boolean): Grader {
  if (basic) return basicGrader;
  const url = process.env.LLM_BASE_URL;
  if (!url) throw new Error(
    "Chưa có LLM_BASE_URL trong .env.local. Chạy worker trên máy có AI, hoặc dùng `npm run worker -- --basic` "
    + "để chỉ kiểm tra cơ bản (các bài đang chờ sẽ KHÔNG có band).",
  );
  return createLocalGrader(url, process.env.LLM_API_TOKEN);
}

async function main() {
  const args = process.argv.slice(2);
  const once = args.includes("--once");
  const userId = args.find((arg) => arg.startsWith("--user="))?.slice("--user=".length) ?? null;
  if (!process.env.DATABASE_URL) throw new Error("Chưa có DATABASE_URL trong .env.local.");
  const grader = chooseGrader(args.includes("--basic"));
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 3 });
  pool.on("error", (error) => console.error("Mất kết nối database:", error.message));

  const stop = new AbortController();
  let holding: ClaimedRun | null = null;
  const shutdown = async () => {
    if (stop.signal.aborted) process.exit(1);
    stop.abort();
    if (!holding) return;
    // Đang chờ AI: trả bài về hàng chờ rồi thoát ngay.
    await releaseRun(pool, holding).catch(() => { /* Sẽ được xếp lại khi quá hạn. */ });
    process.exit(0);
  };
  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());

  console.log(`Worker chấm bài (${grader.provider}) đang chạy. Nhấn Ctrl+C để dừng.`);
  const pause = (ms: number) => sleep(ms, undefined, { signal: stop.signal }).catch(() => { /* Được yêu cầu dừng. */ });
  let waiting = false;
  while (!stop.signal.aborted) {
    try {
      // Chỉ nhận việc khi dịch vụ chấm sẵn sàng, để bài không bị đánh lỗi vì AI chưa bật.
      const meta = await grader.ready();
      if (!meta) {
        if (once) throw new Error("Dịch vụ AI chưa sẵn sàng. Chạy `npm run ai:serve` trước.");
        if (!waiting) console.log("Chờ dịch vụ AI sẵn sàng (npm run ai:serve)…");
        waiting = true;
        await pause(WAIT_MS);
        continue;
      }
      waiting = false;
      await maintainQueue(pool, userId);
      const result = await processNext(pool, grader, meta, { userId, onClaim: (run) => { holding = run; } });
      if (result !== "idle") console.log(`${new Date().toLocaleTimeString("vi-VN")} · ${result}`);
      else if (once) break;
      else await pause(IDLE_MS);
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
