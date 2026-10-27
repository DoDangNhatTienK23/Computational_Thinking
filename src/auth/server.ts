import "server-only";

import { cache } from "react";
import { headers } from "next/headers";
import { Pool } from "pg";
import { createAuth } from "./create-auth";
import { authConfiguration } from "./config";

let instance: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
  if (instance) return instance;
  const { databaseURL, ...options } = authConfiguration(process.env);
  instance = createAuth({
    ...options,
    database: new Pool({ connectionString: databaseURL }),
  });
  return instance;
}

export function googleEnabled() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export const getSession = cache(async () => {
  return getAuth().api.getSession({ headers: await headers() });
});
