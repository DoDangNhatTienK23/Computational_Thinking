import { betterAuth, type BetterAuthOptions } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";

// Tên bảng và cột khớp CSDL/schema.sql. Không tự chạy migration của Better Auth lên CSDL này.
const timestamps = { createdAt: "created_at", updatedAt: "updated_at" };
// Không lưu token của Google (quy tắc UC-GEN-01).
const withoutTokens = <T extends Record<string, unknown>>(account: T) => ({
  data: { ...account, accessToken: null, refreshToken: null, idToken: null },
});

export function createAuth(options: {
  database: BetterAuthOptions["database"];
  secret: string;
  baseURL: string;
  google?: { clientId: string; clientSecret: string };
  /** Bỏ trống thì chức năng quên mật khẩu bị tắt. */
  sendResetLink?: (to: string, url: string) => Promise<void>;
}) {
  const { sendResetLink } = options;
  return betterAuth({
    appName: "BandCraft",
    database: options.database,
    secret: options.secret,
    baseURL: options.baseURL,
    onAPIError: { errorURL: new URL("/sign-in", options.baseURL).href },
    advanced: { database: { generateId: "uuid" } },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      resetPasswordTokenExpiresIn: 60 * 60,
      // Đổi mật khẩu xong thì đăng xuất mọi thiết bị.
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: sendResetLink
        ? async ({ user, url }) => {
            if ((user as { status?: string }).status !== "active") return;
            // Không chờ gửi xong, để thời gian phản hồi không cho biết email có tài khoản hay không.
            void sendResetLink(user.email, url).catch((error) => console.error("Reset email failed", error));
          }
        : undefined,
    },
    socialProviders: options.google ? { google: { ...options.google, disableImplicitSignUp: true } } : {},
    user: {
      modelName: "users",
      fields: { name: "display_name", emailVerified: "email_verified", ...timestamps },
      additionalFields: {
        role: { type: "string", required: false, defaultValue: "learner", input: false },
        status: { type: "string", required: false, defaultValue: "active", input: false },
      },
    },
    session: {
      modelName: "sessions",
      fields: { userId: "user_id", expiresAt: "expires_at", ipAddress: "ip_address", userAgent: "user_agent", ...timestamps },
    },
    account: {
      modelName: "accounts",
      fields: {
        userId: "user_id", accountId: "account_id", providerId: "provider_id",
        accessToken: "access_token", refreshToken: "refresh_token", idToken: "id_token",
        accessTokenExpiresAt: "access_token_expires_at", refreshTokenExpiresAt: "refresh_token_expires_at",
        ...timestamps,
      },
      accountLinking: { disableImplicitLinking: true },
    },
    verification: { modelName: "verifications", fields: { expiresAt: "expires_at", ...timestamps } },
    databaseHooks: {
      account: {
        create: { before: async (account) => withoutTokens(account) },
        update: { before: async (account) => withoutTokens(account) },
      },
      session: {
        create: {
          // Tài khoản bị khóa hoặc đã xóa không được tạo phiên.
          before: async (session, context) => {
            const user = await context?.context.internalAdapter.findUserById(session.userId);
            const status = (user as { status?: string } | null | undefined)?.status;
            if (!status || status === "active") return;
            // Quay về từ Google là một lần chuyển trang: đưa về trang đăng nhập thay vì trả JSON.
            if (context?.path.startsWith("/callback/"))
              throw context.redirect(new URL("/sign-in?error=account_unavailable", options.baseURL).href);
            throw new APIError("FORBIDDEN", { message: "Account is not available" });
          },
        },
      },
    },
    hooks: {
      before: createAuthMiddleware(async (context) => {
        const origin = context.headers?.get("origin");
        // Check explicit origins even before a session cookie exists.
        if (
          ["/sign-in/email", "/sign-up/email", "/sign-in/social", "/request-password-reset", "/reset-password"].includes(context.path) &&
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
      modelName: "rate_limits",
      fields: { lastRequest: "last_request" },
      customRules: {
        // Đăng nhập không giới hạn (quyết định của nhóm); giới hạn đăng ký và gửi email đặt lại mật khẩu.
        "/sign-in/email": false,
        "/sign-up/email": { window: 60, max: 5 },
        "/request-password-reset": { window: 60, max: 3 },
      },
    },
  });
}
