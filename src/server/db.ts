import "server-only";

import { Pool } from "pg";
import { authConfiguration } from "@/auth/config";

// Giữ một pool duy nhất, kể cả khi next dev nạp lại module.
const globals = globalThis as typeof globalThis & { bandcraftPool?: Pool };

export function getPool(): Pool {
  return (globals.bandcraftPool ??= new Pool({
    connectionString: authConfiguration(process.env).databaseURL,
  }));
}
