import assert from "node:assert/strict";
import test from "node:test";
import { isActive, isAdmin, isLearner } from "../src/auth/roles";

test("only an active admin has administrator rights", () => {
  assert.equal(isAdmin({ role: "admin", status: "active" }), true);
  for (const user of [null, undefined, {}, { role: "learner", status: "active" }, { role: "admin", status: "disabled" }, { role: "Admin", status: "active" }])
    assert.equal(isAdmin(user), false);
});

test("only an active account may leave the sign-in page for the learning pages", () => {
  assert.equal(isActive({ status: "active" }), true);
  for (const user of [null, undefined, {}, { status: "disabled" }, { status: "deleted" }])
    assert.equal(isActive(user), false);
});

test("learning features are only for an active learner", () => {
  assert.equal(isLearner({ role: "learner", status: "active" }), true);
  for (const user of [null, undefined, {}, { role: "admin", status: "active" }, { role: "learner", status: "disabled" }, { status: "active" }])
    assert.equal(isLearner(user), false);
});
