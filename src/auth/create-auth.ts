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
    onAPIError: { errorURL: new URL("/sign-in", options.baseURL).href },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 12,
      maxPasswordLength: 128,
    },
    socialProviders: options.google ? { google: { ...options.google, disableImplicitSignUp: true } } : {},
    account: { accountLinking: { disableImplicitLinking: true } },
    hooks: {
      before: createAuthMiddleware(async (context) => {
        const origin = context.headers?.get("origin");
        // Check explicit origins even before a session cookie exists.
        if (
          ["/sign-in/username", "/sign-in/email", "/sign-up/email", "/sign-in/social"].includes(context.path) &&
          origin && origin !== new URL(options.baseURL).origin
        )
          throw new APIError("FORBIDDEN", { message: "Invalid origin" });
        if (context.path === "/sign-up/email") {
          if (context.body?.dataPolicyConsent !== true)
            throw new APIError("BAD_REQUEST", { message: "Data policy consent is required" });
          const name = context.body?.name;
          if (typeof name !== "string" || !name.trim() || name.trim().length > 60)
            throw new APIError("BAD_REQUEST", { message: "Display name must contain 1–60 characters" });
          context.body.name = name.trim();
        }
        if (context.path === "/sign-in/social" && context.body?.requestSignUp &&
            context.body.additionalData?.dataPolicyConsent !== true)
          throw new APIError("BAD_REQUEST", { message: "Data policy consent is required" });
      }),
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      customRules: {
        "/sign-in/username": { window: 60, max: 5 },
        "/sign-in/email": { window: 60, max: 5 },
        "/sign-up/email": { window: 60, max: 5 },
      },
    },
    plugins: [username()],
  });
}
