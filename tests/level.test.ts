import test from "node:test";
import assert from "node:assert/strict";
import { exerciseFor, exercises } from "../src/data/exercises";
import { lessons } from "../src/data/lessons";
import { levelIds, profileSchema } from "../src/domain/models";

test("profiles default to private Vietnamese and accept band 4", () => {
  const profile = profileSchema.parse({ name: "A", targetBand: 4, examDate: "" });
  assert.deepEqual([profile.language, profile.privateProfile], ["vi", true]);
});

test("every skill has complete lesson content at every level", () => {
  for (const skill of Object.keys(exercises) as (keyof typeof exercises)[]) {
    for (const level of levelIds) {
      const lesson = lessons[skill][level];
      assert.equal(lesson.focus.length, 3, `${skill}/${level}`);
      assert(lesson.example.trim() && lesson.transferPrompt.trim(), `${skill}/${level}`);
      const exercise = exerciseFor(skill, level);
      assert.equal(exercise.title, exercises[skill].title);
      assert.equal(exercise.transferPrompt, lesson.transferPrompt);
    }
  }
});
