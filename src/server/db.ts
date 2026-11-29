import "server-only";

import { Pool } from "pg";
import { authConfiguration } from "@/auth/config";

// Giữ một pool duy nhất, kể cả khi next dev nạp lại module.
const globals = globalThis as typeof globalThis & { bandcraftPool?: Pool };

function createPool() {
  const pool = new Pool({
    connectionString: authConfiguration(process.env).databaseURL,
    // Mở kết nối mới tới Supabase mất vài trăm ms nên giữ lại 5 phút (mặc định chỉ 10 giây).
    // Giới hạn 5 kết nối vì cổng session của Supabase dùng chung cho cả nhóm.
    max: 5,
    idleTimeoutMillis: 5 * 60_000,
    keepAlive: true,
  });
  // Kết nối đang rảnh bị máy chủ ngắt: pool tự bỏ nó, không để tiến trình dừng.
  pool.on("error", (error) => console.warn("Idle database connection closed:", error.message));
  return pool;
}

export function getPool(): Pool {
  return (globals.bandcraftPool ??= createPool());
}
