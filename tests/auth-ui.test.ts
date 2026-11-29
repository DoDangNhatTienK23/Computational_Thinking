import assert from "node:assert/strict";
import test from "node:test";
import { createAuth } from "../src/auth/create-auth";
import { memoryDatabase } from "./helpers/memory-database";

const baseURL = "http://localhost:3000";
const password = "A-long-test-password-592!";

function setup() {
  const auth = createAuth({ database: memoryDatabase(), secret: "auth-tests-only-6f8a6e43a1c04e8fba301701", baseURL });
  return (path: string, body: Record<string, unknown>, origin = baseURL) => auth.handler(new Request(`${baseURL}/api/auth${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", origin, "x-forwarded-for": "127.0.0.1" },
    body: JSON.stringify(body),
  }));
}

test("email registration accepts a display name without a username, then email login works", async () => {
  const request = setup();
  const signup = await request("/sign-up/email", {
    name: "  Learner Name  ", email: "learner@example.com", password, dataPolicyConsent: true,
  });
  assert.equal(signup.status, 200);
  const created = await signup.json();
  assert.equal(created.user.name, "Learner Name");
  assert.equal(created.user.email, "learner@example.com");
  const login = await request("/sign-in/email", { email: "learner@example.com", password });
  assert.equal(login.status, 200);
  assert.equal((await login.json()).user.id, created.user.id);
});

test("registration rejects missing consent and whitespace-only display names", async () => {
  const request = setup();
  assert.equal((await request("/sign-up/email", { name: "Learner", email: "learner@example.com", password })).status, 400);
  assert.equal((await request("/sign-up/email", { name: "   ", email: "learner@example.com", password, dataPolicyConsent: true })).status, 400);
});

test("email authentication rejects an untrusted explicit origin", async () => {
  const request = setup();
  assert.equal((await request("/sign-in/email", { email: "learner@example.com", password }, "https://other.example")).status, 403);
});

test("email login is not rate limited, registration still is", async () => {
  const request = setup();
  for (let attempt = 0; attempt < 8; attempt++) {
    assert.equal((await request("/sign-in/email", { email: "unknown@example.com", password })).status, 401);
  }
  const statuses: number[] = [];
  for (let attempt = 0; attempt < 6; attempt++) {
    statuses.push((await request("/sign-up/email", { name: "Learner", email: `user${attempt}@example.com`, password, dataPolicyConsent: true })).status);
  }
  assert.equal(statuses.at(-1), 429);
});

test("registration accepts 8 characters and rejects 7", async () => {
  const request = setup();
  const signUp = (value: string) => request("/sign-up/email", { name: "Learner", email: "short@example.com", password: value, dataPolicyConsent: true });
  assert.equal((await signUp("1234567")).status, 400);
  assert.equal((await signUp("12345678")).status, 200);
});

test("explicit Google registration requires consent before OAuth starts", async () => {
  const request = setup();
  assert.equal((await request("/sign-in/social", { provider: "google", requestSignUp: true })).status, 400);
});
