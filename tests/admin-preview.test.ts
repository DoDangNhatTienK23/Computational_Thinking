import assert from "node:assert/strict";
import test from "node:test";
import { accountActionError, activateRubric, reviewError } from "../src/domain/admin-preview";

test("approval requires a known source and license, and exercise answers", () => {
  const item = { kind: "prompt" as const, source: "Demo author", license: "owned" as const, answerKey: "", skill: "" };
  assert.ok(reviewError({ ...item, source: " " }, "approved", ""));
  assert.ok(reviewError({ ...item, license: "unknown" }, "approved", ""));
  assert.equal(reviewError(item, "approved", ""), "");
  assert.ok(reviewError({ ...item, kind: "exercise", skill: "CC" }, "approved", ""));
  assert.ok(reviewError({ ...item, kind: "exercise", answerKey: "A" }, "approved", ""));
  assert.equal(reviewError({ ...item, kind: "exercise", answerKey: "A", skill: "CC" }, "approved", ""), "");
});

test("rejection and a request for changes require a reason", () => {
  const item = { kind: "prompt" as const, source: "", license: "unknown" as const, answerKey: "", skill: "" };
  assert.ok(reviewError(item, "rejected", "  "));
  assert.ok(reviewError(item, "changes", ""));
  assert.equal(reviewError(item, "rejected", "Missing attribution"), "");
});

test("account demo protects self, last active admin and deleted users", () => {
  const users = [
    { id: "self", role: "admin" as const, status: "active" as const },
    { id: "last", role: "admin" as const, status: "active" as const },
    { id: "learner", role: "learner" as const, status: "active" as const },
    { id: "deleted", role: "learner" as const, status: "deleted" as const },
  ];
  assert.ok(accountActionError(users, "self", "self", "Reason"));
  assert.ok(accountActionError(users.filter((u) => u.id !== "self"), "last", "self", "Reason"));
  assert.ok(accountActionError(users, "learner", "self", " "));
  assert.ok(accountActionError(users, "deleted", "self", "Reason"));
  assert.equal(accountActionError(users, "learner", "self", "Demo reason"), "");
});

test("rubric activation keeps exactly one active version without changing configuration", () => {
  const versions = [{ id: "old", active: true, used: true, config: "old" }, { id: "new", active: false, used: false, config: "new" }];
  const next = activateRubric(versions, "new");
  assert.deepEqual(next.map((v) => v.active), [false, true]);
  assert.equal(next[0].config, "old");
  assert.equal(versions[0].active, true);
  assert.deepEqual(activateRubric(versions, "missing"), versions);
});
