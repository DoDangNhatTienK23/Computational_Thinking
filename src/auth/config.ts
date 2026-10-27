import { z } from "zod";

const environment = z.object({
  DATABASE_URL: z.url().refine((value) => /^postgres(?:ql)?:/.test(value)),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url().refine((value) => {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) &&
      url.pathname === "/" && !url.search && !url.hash && !url.username && !url.password;
  }),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
}).refine((value) => Boolean(value.GOOGLE_CLIENT_ID) === Boolean(value.GOOGLE_CLIENT_SECRET), {
  message: "Set both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, or leave both empty.",
});

export function authConfiguration(env: Record<string, string | undefined>) {
  const config = environment.parse(env);
  return {
    databaseURL: config.DATABASE_URL,
    secret: config.BETTER_AUTH_SECRET,
    baseURL: config.BETTER_AUTH_URL,
    google: config.GOOGLE_CLIENT_ID && config.GOOGLE_CLIENT_SECRET
      ? { clientId: config.GOOGLE_CLIENT_ID, clientSecret: config.GOOGLE_CLIENT_SECRET }
      : undefined,
  };
}
