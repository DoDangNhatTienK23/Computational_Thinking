import { confirmAccountDeletion } from "../src/auth/confirm-delete";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createAuth } from "../src/auth/create-auth";
import { memoryDatabase } from "./helpers/memory-database";
import { AuthForm } from "../src/components/auth-form";
import { REAUTH_WINDOW_MS, setFirstPassword } from "../src/auth/set-password";

const base = "http://localhost:3000";

async function setupGoogle() {
  const auth = createAuth({ database: memoryDatabase(), baseURL: base, secret: "google-test-only-secret-58f907d52a11", google: { clientId: "test.apps.googleusercontent.com", clientSecret: "test-only" } });
  const context = await auth.$context;
  const google = context.socialProviders.find((p) => p.id === "google")!;
  const identity = { sub: "synthetic-google-id", email: "google-user@example.test", name: "Google Learner", email_verified: true };
  let exchanges = 0;
  // Only Google's remote boundary is synthetic; real Better Auth state, cookies and handlers run.
  google.validateAuthorizationCode = async ({ code, codeVerifier, redirectURI }) => {
    assert.equal(code, "synthetic-code");
    assert(codeVerifier && codeVerifier.length >= 43);
    assert.equal(redirectURI, base + "/api/auth/callback/google");
    exchanges++;
    return { accessToken: "synthetic-token", scopes: ["openid", "email", "profile"] };
  };
  google.getUserInfo = async () => ({ user: { name: identity.name, email: identity.email, emailVerified: identity.email_verified }, data: { ...identity } });
  const cookies = new Map<string, string>();
  async function request(path: string, body?: Record<string, unknown>) {
    const response = await auth.handler(new Request(base + "/api/auth" + path, {
      method: body ? "POST" : "GET",
      headers: { origin: base, "content-type": "application/json", "x-forwarded-for": "127.0.0.1", cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join("; ") },
      body: body ? JSON.stringify(body) : undefined,
    }));
    for (const cookie of response.headers.getSetCookie()) {
      const pair = cookie.split(";", 1)[0];
      const index = pair.indexOf("=");
      const name = pair.slice(0, index), value = pair.slice(index + 1);
      if (!value) cookies.delete(name); else cookies.set(name, value);
    }
    return response;
  }
  async function start(path = "/sign-in/social", extra: Record<string, unknown> = {}) {
    const response = await request(path, { provider: "google", callbackURL: "/reports", newUserCallbackURL: "/?setup=profile", errorCallbackURL: "/sign-in", requestSignUp: true, additionalData: { dataPolicyConsent: true }, disableRedirect: true, ...extra });
    assert.equal(response.status, 200);
    const url = new URL((await response.json()).url);
    assert.equal(url.hostname, "accounts.google.com");
    assert(url.searchParams.has("code_challenge"));
    return url.searchParams.get("state")!;
  }
  const callback = (state: string) => request(`/callback/google?code=synthetic-code&state=${encodeURIComponent(state)}`);
  return { auth, request, start, callback, identity, cookies, context, exchanges: () => exchanges };
}

test("Google callback creates a consented account, then returns the same user on later login", async () => {
  const app = await setupGoogle();
  const created = await app.callback(await app.start());
  assert.equal(created.status, 302);
  assert.equal(new URL(created.headers.get("location")!, base).search, "?setup=profile");
  const first = await (await app.request("/get-session")).json();
  assert.equal(first.user.email, app.identity.email);
  await app.request("/sign-out", {});
  const returning = await app.callback(await app.start());
  assert.equal(new URL(returning.headers.get("location")!, base).pathname, "/reports");
  const second = await (await app.request("/get-session")).json();
  assert.equal(second.user.id, first.user.id);
});

test("Google registration still rejects missing consent and callback state tampering", async () => {
  const app = await setupGoogle();
  const rejected = await app.request("/sign-in/social", { provider: "google", requestSignUp: true });
  assert.equal(rejected.status, 400);
  await app.start();
  const tampered = await app.callback("incorrect-state");
  assert.equal(tampered.status, 302);
  assert.equal(new URL(tampered.headers.get("location")!, base).searchParams.get("error"), "state_mismatch");
  assert.equal(app.exchanges(), 0);
  assert.equal(await (await app.request("/get-session")).json(), null);
});

test("same-email password users link Google explicitly; a different email cannot be linked", async () => {
  const app = await setupGoogle();
  const password = "Synthetic-password-2026-only";
  const created = await app.request("/sign-up/email", { name: "Existing Learner", email: app.identity.email, password, dataPolicyConsent: true });
  const original = (await created.json()).user;
  await app.request("/sign-out", {});
  const conflict = await app.callback(await app.start());
  assert.equal(new URL(conflict.headers.get("location")!, base).searchParams.get("error"), "account_not_linked");
  assert.equal(await (await app.request("/get-session")).json(), null);
  assert.equal((await app.request("/sign-in/email", { email: original.email, password })).status, 200);
  app.identity.email = "different@example.test";
  const mismatch = await app.callback(await app.start("/link-social"));
  assert.equal(new URL(mismatch.headers.get("location")!, base).searchParams.get("error"), "email_does_not_match");
  app.identity.email = original.email;
  const linked = await app.callback(await app.start("/link-social"));
  assert.equal(new URL(linked.headers.get("location")!, base).pathname, "/reports");
  await app.request("/sign-out", {});
  await app.callback(await app.start());
  const signedIn = await (await app.request("/get-session")).json();
  assert.equal(signedIn.user.id, original.id);
});

test("callback errors tell password users how to link Google instead of showing a generic failure", () => {
  const html = renderToStaticMarkup(createElement(AuthForm, { mode: "sign-in", googleEnabled: true, returnTo: "/", oauthError: "account_not_linked" }));
  assert(html.includes("đăng nhập bằng mật khẩu"));
});

test("declining Google authorization creates no session and returns an actionable error", async () => {
  const app = await setupGoogle();
  const state = await app.start();
  const declined = await app.request(`/callback/google?state=${encodeURIComponent(state)}&error=access_denied`);
  assert.equal(declined.status, 302);
  assert.equal(new URL(declined.headers.get("location")!, base).searchParams.get("error"), "access_denied");
  assert.equal(app.exchanges(), 0);
  assert.equal(await (await app.request("/get-session")).json(), null);
});

test("callbacks without a valid saved state return to sign-in with an actionable error", async () => {
  const app = await setupGoogle();
  for (const [query, code] of [["code=synthetic-code", "state_not_found"], ["code=synthetic-code&state=expired", "state_mismatch"]]) {
    const response = await app.request(`/callback/google?${query}`);
    assert.equal(response.status, 302);
    const destination = new URL(response.headers.get("location")!, base);
    assert.equal(destination.origin, base);
    assert.equal(destination.pathname, "/sign-in");
    assert.equal(destination.searchParams.get("error"), code);
  }
  assert.equal(app.exchanges(), 0);
  assert.equal(await (await app.request("/get-session")).json(), null);
});

test("Google sign-in without an account creates nothing and reports that sign-up is needed", async () => {
  const app = await setupGoogle();
  const response = await app.callback(await app.start("/sign-in/social", { requestSignUp: false, additionalData: undefined }));
  assert.equal(new URL(response.headers.get("location")!, base).searchParams.get("error"), "signup_disabled");
  assert.equal(await (await app.request("/get-session")).json(), null);
  assert.equal(await app.context.internalAdapter.findUserByEmail(app.identity.email), null);
});

test("a disabled account cannot sign in with Google", async () => {
  const app = await setupGoogle();
  await app.callback(await app.start());
  const user = (await (await app.request("/get-session")).json()).user;
  await app.request("/sign-out", {});
  await app.context.internalAdapter.updateUser(user.id, { status: "disabled" });
  const response = await app.callback(await app.start());
  assert.equal(response.status, 302);
  assert.equal(new URL(response.headers.get("location")!, base).searchParams.get("error"), "account_unavailable");
  assert.equal(await (await app.request("/get-session")).json(), null);
});

test("a Google-only account sets its first password only right after signing in", async () => {
  const app = await setupGoogle();
  await app.callback(await app.start());
  const headers = () => new Headers({ cookie: [...app.cookies].map(([k, v]) => `${k}=${v}`).join("; "), origin: base });
  assert.equal(await setFirstPassword(app.auth, new Headers(), "first-password-1"), "unauthenticated");
  assert.equal(await setFirstPassword(app.auth, headers(), "first-password-1", Date.now() + REAUTH_WINDOW_MS + 1000), "reauth_required");
  assert.equal(await setFirstPassword(app.auth, headers(), "short"), "invalid");
  assert.equal(await setFirstPassword(app.auth, headers(), "first-password-1"), "ok");
  assert.equal(await setFirstPassword(app.auth, headers(), "second-password-2"), "already_set");
  app.cookies.clear();
  assert.equal((await app.request("/sign-in/email", { email: app.identity.email, password: "first-password-1" })).status, 200);
});

test("deleting a Google-only account requires a recent sign-in", async () => {
  const app = await setupGoogle();
  await app.callback(await app.start());
  const headers = () => new Headers({ cookie: [...app.cookies].map(([k, v]) => `${k}=${v}`).join("; "), origin: base });
  assert.equal(await confirmAccountDeletion(app.auth, new Headers(), undefined), "unauthenticated");
  assert.equal(await confirmAccountDeletion(app.auth, headers(), undefined, Date.now() + REAUTH_WINDOW_MS + 1000), "reauth_required");
  assert.equal(await confirmAccountDeletion(app.auth, headers(), undefined), "ok");
  assert.equal(await setFirstPassword(app.auth, headers(), "first-password-1"), "ok");
  assert.equal(await confirmAccountDeletion(app.auth, headers(), undefined), "password_required");
  assert.equal(await confirmAccountDeletion(app.auth, headers(), "wrong-password-1"), "wrong_password");
  assert.equal(await confirmAccountDeletion(app.auth, headers(), "first-password-1"), "ok");
});
