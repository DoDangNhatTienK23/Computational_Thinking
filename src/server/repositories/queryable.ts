import type { Pool } from "pg";

/** Pool hoặc Client của pg; test có thể truyền bản giả. */
export type Queryable = Pick<Pool, "query">;
