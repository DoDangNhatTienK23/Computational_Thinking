import { betterAuth, type BetterAuthOptions } from "better-auth";
import { username } from "better-auth/plugins";
import { APIError, createAuthMiddleware } from "better-auth/api";

export function createAuth(options: {
  database: BetterAuthOptions["database"];
  secret: string;
  baseURL: string;
  google?: { clientId: string; clientSecret: string };
}) {
  return betterAuth({
    appName: "BandCraft",
    database: options.database,
    secret: options.secret,
    baseURL: options.baseURL,
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 12,
      maxPasswordLength: 128,
    },
    socialProviders: options.google ? { google: options.google } : {},
    account: { accountLinking: { disableImplicitLinking: true } },
    hooks: {
      before: createAuthMiddleware(async (context) => {
        const origin = context.headers?.get("origin");
        // Check explicit origins on username sign-in even before a session cookie exists.
        if (
          context.path === "/sign-in/username" &&
          origin && origin !== new URL(options.baseURL).origin
        )
          throw new APIError("FORBIDDEN", { message: "Invalid origin" });
        if (
          context.path === "/sign-up/email" &&
          (typeof context.body?.username !== "string" || !context.body.username.trim())
        )
          throw new APIError("BAD_REQUEST", { message: "Username is required" });
      }),
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      customRules: {
        "/sign-in/username": { window: 60, max: 5 },
        "/sign-up/email": { window: 60, max: 5 },
      },
    },
    plugins: [username()],
  });
}
