import test from "node:test";
import assert from "node:assert/strict";
import { loadExercises, loadPrompts } from "../src/server/repositories/catalog";
import { loadAccount, profileInput } from "../src/server/repositories/account";
import type { Queryable } from "../src/server/repositories/queryable";

const answering = (...results: object[][]) =>
  ({ query: async () => ({ rows: results.shift() ?? [] }) }) as unknown as Queryable;
const row = {
  code: "education-ai", version: 2, title: "T", prompt_text: "Text", instruction: "Do", topic: "Education",
  question_type: "Opinion", focus_criterion: "TR", suggested_minutes: 40, difficulty: 2, source: "S", is_hidden: true,
};

test("prompts map database rows and skip rows the app cannot show", async () => {
  const prompts = await loadPrompts(answering([row, { ...row, code: "broken", question_type: "Essay" }]));
  assert.equal(prompts.length, 1);
  assert.deepEqual([prompts[0].id, prompts[0].version, prompts[0].available], ["education-ai", "2.0", false]);
});

test("exercises with incomplete content are skipped", async () => {
  const content = { steps: ["a"], starter: "s", checklist: ["1", "2", "3"], example: "e", transferPrompt: "t", focus: ["f"] };
  const exercises = await loadExercises(answering([
    { skill: "argument", level: "foundation", title: "T", instruction: "I", content_json: content },
    { skill: "cohesion", level: "foundation", title: "T", instruction: "I", content_json: { steps: [] } },
  ]));
  assert.equal(exercises.argument?.foundation?.intro, "I");
  assert.equal(exercises.cohesion, undefined);
});

test("a new account gets a default target and numeric bands are converted", async () => {
  const user = { display_name: "An", target_band: null, exam_date: null, ui_language: "vi", private_profile: true };
  assert.equal((await loadAccount(answering([user], []), "u"))?.profile.targetBand, 7.5);
  const saved = await loadAccount(answering([{ ...user, target_band: "6.5" }], [{ code: "education-ai" }]), "u");
  assert.equal(saved?.profile.targetBand, 6.5);
  assert.deepEqual(saved?.bookmarks, ["education-ai"]);
  assert.equal(await loadAccount(answering([], []), "u"), null);
});

test("profile input rejects impossible dates and blank names", () => {
  const profile = { name: "An", targetBand: 7, examDate: "", language: "vi", privateProfile: true };
  assert.equal(profileInput.safeParse(profile).success, true);
  assert.equal(profileInput.safeParse({ ...profile, examDate: "2027-02-30" }).success, false);
  assert.equal(profileInput.safeParse({ ...profile, name: "  " }).success, false);
});
