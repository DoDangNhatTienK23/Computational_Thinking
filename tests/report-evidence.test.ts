import assert from "node:assert/strict";
import test from "node:test";
import type { Finding } from "../src/domain/models";
import { locateReportFindings, reportTextMetrics, splitAnnotatedText } from "../src/domain/report-evidence";
import { proofread } from "../src/services/proofread";

test("overlapping annotations keep the whole paragraph and attach each note to its exact occurrence", () => {
  const essay = "This example is clear.\n\nAn example and another example.";
  const base: Finding = { id: "long", criterion: "CC", title: "Example", evidence: "another example", explanation: "Check the example.", action: "", skill: "cohesion", kind: "observation" };
  const exact = { ...base, id: "exact", evidence: "example", paragraph: 2, offset: 23 };
  const found = locateReportFindings(essay, [base, { ...base, id: "ambiguous", evidence: "example", paragraph: 2 }, { ...exact, id: "mismatch", offset: 22 }], [exact]);
  assert.deepEqual(found.map(({ finding }) => finding.id), ["long", "exact"]);
  const text = "An example and another example.";
  const fragments = splitAnnotatedText(text, found);
  assert.equal(fragments.map((fragment) => fragment.text).join(""), text);
  assert.deepEqual(fragments.flatMap((fragment) => fragment.ending.map(({ number }) => number)), [1, 2]);
  assert.ok(fragments.some(({ active, text }) => active.length === 2 && text === "example"));
});

test("linking and repetition measurements report occurrences without interpreting them as errors", () => {
  assert.deepEqual(reportTextMetrics("However, teachers help. For example, teachers adapt. However, teachers have time."), {
    linking: ["However", "For example", "However"], repetition: [["teachers", 3]],
  });
});

test("local proofreading returns original spans, specific suggestions and supports both English spellings", async () => {
  const first = "🌱 It is a example about colour and color.";
  const second = "It have already helped two learners. This is definately useful. Did she have two choices?";
  const notes = await proofread(`${first}\n\n${second}`);
  for (const [evidence, suggestion, paragraph, criterion] of [["a", "an", 1, "GRA"], ["have", "has", 2, "GRA"], ["definately", "definitely", 2, "LR"]] as const) {
    const note = notes.find((entry) => entry.evidence === evidence && entry.suggestion === suggestion);
    assert.ok(note);
    assert.equal(note.paragraph, paragraph);
    assert.equal(note.criterion, criterion);
    assert.equal([first, second][paragraph - 1].slice(note.offset!, note.offset! + evidence.length), evidence);
  }
  assert.ok(notes.every(({ evidence }) => !["color", "colour"].includes(evidence)));
  assert.equal(notes.filter(({ evidence }) => evidence === "have").length, 1);
});
