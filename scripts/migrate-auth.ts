import { Pool } from "pg";
import { getMigrations } from "better-auth/db/migration";
import { createAuth } from "../src/auth/create-auth";
import { authConfiguration } from "../src/auth/config";

async function migrate() {
  const { databaseURL, ...options } = authConfiguration(process.env);
  const database = new Pool({ connectionString: databaseURL });
  try {
    const auth = createAuth({ ...options, database });
    const migration = await getMigrations(auth.options);
    await migration.runMigrations();
    console.log("Authentication database is up to date.");
  } finally {
    await database.end();
  }
}

migrate().catch(() => {
  console.error("Authentication migration failed. Check .env.local and the PostgreSQL connection.");
  process.exitCode = 1;
});
