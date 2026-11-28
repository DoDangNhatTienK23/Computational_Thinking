import "server-only";

import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Pool } from "pg";
import { createAuth } from "./create-auth";
import { authConfiguration } from "./config";
import { resetMailer } from "./mailer";

let instance: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
  if (instance) return instance;
  const { databaseURL, ...options } = authConfiguration(process.env);
  instance = createAuth({
    ...options,
    database: new Pool({ connectionString: databaseURL }),
    sendResetLink: resetMailer(process.env),
  });
  return instance;
}

export function googleEnabled() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function passwordResetEnabled() {
  return Boolean(resetMailer(process.env));
}

export async function ensureAuthOrigin(path: "/sign-in" | "/sign-up" | "/forgot-password", params: Record<string, string | string[] | undefined>) {
  const target = new URL(path, authConfiguration(process.env).baseURL);
  if ((await headers()).get("host")?.toLowerCase() === target.host.toLowerCase()) return;
  for (const [key, value] of Object.entries(params)) {
    for (const item of Array.isArray(value) ? value : value === undefined ? [] : [value]) target.searchParams.append(key, item);
  }
  redirect(target.href);
}

export const getSession = cache(async () => {
  return getAuth().api.getSession({ headers: await headers() });
});
