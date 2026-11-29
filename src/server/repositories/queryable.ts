import type { Pool } from "pg";

/** Pool hoặc Client của pg; test có thể truyền bản giả. */
export type Queryable = Pick<Pool, "query">;
export type Connectable = Pick<Pool, "connect">;

/** Chạy các câu lệnh trong một giao dịch; lỗi thì hoàn tác toàn bộ. */
export async function inTransaction<T>(pool: Connectable, run: (db: Queryable) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await run(client as unknown as Queryable);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => { /* Giữ lỗi gốc. */ });
    throw error;
  } finally {
    client.release();
  }
}
