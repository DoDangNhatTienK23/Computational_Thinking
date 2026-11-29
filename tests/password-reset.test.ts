import assert from "node:assert/strict";
import test from "node:test";
import { createAuth } from "../src/auth/create-auth";
import { mailSender, resetMailer } from "../src/auth/mailer";
import { memoryDatabase } from "./helpers/memory-database";

const base = "http://localhost:3000";
const email = "learner@example.com";

function setup() {
  const sent: { to: string; url: string }[] = [];
  const auth = createAuth({
    database: memoryDatabase(), baseURL: base, secret: "reset-tests-only-91c2f0b7d4e84a6c9b1f2a3d",
    sendResetLink: async (to, url) => { sent.push({ to, url }); },
  });
  const request = (path: string, body?: Record<string, unknown>, cookie = "") => auth.handler(new Request(`${base}/api/auth${path}`, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json", origin: base, "x-forwarded-for": "127.0.0.1", cookie },
    body: body ? JSON.stringify(body) : undefined,
  }));
  const signUp = () => request("/sign-up/email", { name: "Learner", email, password: "old-password-1", dataPolicyConsent: true });
  return { auth, request, signUp, sent };
}
const ask = (app: ReturnType<typeof setup>, address = email) =>
  app.request("/request-password-reset", { email: address, redirectTo: "/reset-password" });
const tokenOf = (url: string) => new URL(url).pathname.split("/").at(-1)!;

test("a reset link changes the password once and ends existing sessions", async () => {
  const app = setup();
  const cookie = (await app.signUp()).headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  assert.equal((await ask(app)).status, 200);
  assert.equal(app.sent[0].to, email);
  const token = tokenOf(app.sent[0].url);
  assert.equal((await app.request("/reset-password", { token, newPassword: "short" })).status, 400);
  assert.equal((await app.request("/reset-password", { token, newPassword: "new-password-2" })).status, 200);
  assert.equal(await (await app.request("/get-session", undefined, cookie)).json(), null);
  assert.equal((await app.request("/sign-in/email", { email, password: "old-password-1" })).status, 401);
  assert.equal((await app.request("/sign-in/email", { email, password: "new-password-2" })).status, 200);
  assert.equal((await app.request("/reset-password", { token, newPassword: "third-password-3" })).status, 400);
});

test("unknown and disabled accounts get the same answer but no email", async () => {
  const app = setup();
  const user = (await (await app.signUp()).json()).user;
  await (await app.auth.$context).internalAdapter.updateUser(user.id, { status: "disabled" });
  const disabled = await ask(app);
  const unknown = await ask(app, "nobody@example.com");
  assert.equal(disabled.status, 200);
  assert.deepEqual(await disabled.json(), await unknown.json());
  assert.equal(app.sent.length, 0);
});

test("reset requests are rate limited and cannot redirect to another site", async () => {
  const app = setup();
  await app.signUp();
  assert.equal((await app.request("/request-password-reset", { email, redirectTo: "https://evil.example/steal" })).status, 403);
  const statuses: number[] = [];
  for (let attempt = 0; attempt < 4; attempt++) statuses.push((await ask(app)).status);
  assert.equal(statuses.at(-1), 429);
});

test("reset links are only logged in development and production needs SMTP", () => {
  assert.equal(resetMailer({ NODE_ENV: "production" }), undefined);
  assert.equal(typeof resetMailer({ NODE_ENV: "development" }), "function");
  assert.equal(resetMailer({ SMTP_HOST: "smtp.example.com", NODE_ENV: "production" }), undefined);
  assert.throws(() => resetMailer({ SMTP_HOST: "smtp.example.com", SMTP_USER: "a" }));
  assert.equal(typeof resetMailer({ SMTP_HOST: "smtp.example.com", SMTP_USER: "a", SMTP_PASSWORD: "b", NODE_ENV: "production" }), "function");
});

test("the sender shows a display name even when MAIL_FROM holds no address", () => {
  const user = "sender@example.com";
  assert.deepEqual(mailSender("BandCraft Admin", user), { name: "BandCraft Admin", address: user });
  assert.deepEqual(mailSender("  ", user), { name: "BandCraft", address: user });
  assert.equal(mailSender("BandCraft <no-reply@example.com>", user), "BandCraft <no-reply@example.com>");
});
