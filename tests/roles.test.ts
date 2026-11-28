import assert from "node:assert/strict";
import test from "node:test";
import { isAdmin } from "../src/auth/roles";

test("only an active admin has administrator rights", () => {
  assert.equal(isAdmin({ role: "admin", status: "active" }), true);
  for (const user of [null, undefined, {}, { role: "learner", status: "active" }, { role: "admin", status: "disabled" }, { role: "Admin", status: "active" }])
    assert.equal(isAdmin(user), false);
});
