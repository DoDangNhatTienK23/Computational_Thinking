import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer, type IncomingHttpHeaders } from "node:http";
import type { AddressInfo } from "node:net";
import { speakingPrompts } from "../src/data/speaking-prompts";
import { speakingReport, speakingScores } from "../src/domain/speaking-result";
import { createSpeakingClient, SpeakingServiceError } from "../src/server/speaking/client";

test("web prompts match the cue cards the AI service accepts", () => {
  const python = readFileSync(new URL("../scripts/speaking_ai.py", import.meta.url), "utf8");
  assert.equal(python.match(/CueCard\("/g)?.length, speakingPrompts.length);
  for (const prompt of speakingPrompts) {
    assert.ok(python.includes(`CueCard("${prompt.code}", "${prompt.text}"`), prompt.code);
    for (const point of prompt.points) assert.ok(python.includes(`"${point}"`), point);
  }
});

const segment = { id: 1, startSeconds: 0.5, endSeconds: 6, text: "I learned to cook." };
const graded = (band: number) => ({ status: "experimental", band, feedback: "Nhận xét đủ dài.", nextStep: "Bước tiếp theo.", evidence: [segment] });
const reply = {
  promptId: "useful-skill", transcript: segment.text, segments: [segment], overallBand: null,
  metrics: { durationSeconds: 60, detectedSpeechSeconds: 50, wordCount: 90, wordsPerMinute: 108, longPauses: [{ startSeconds: 1, endSeconds: 3 }] },
  criteria: {
    fluencyCoherence: graded(6), lexicalResource: graded(5), grammaticalRangeAccuracy: graded(6),
    pronunciation: { status: "not_assessed", band: null, feedback: null, nextStep: null, evidence: [] },
  },
  models: { stt: "whisper", grader: "qwen" },
};

test("the report reads the AI result and leaves pronunciation unscored", () => {
  const report = speakingReport(reply);
  assert.deepEqual(report.criteria.map((item) => [item.id, item.band]), [["FC", 6], ["LR", 5], ["GRA", 6], ["PR", null]]);
  assert.equal(report.metrics?.longPauses, 1);
  assert.equal(report.criteria[0].evidence[0].text, segment.text);
  assert.deepEqual(speakingScores(reply), { FC: 6, LR: 5, GRA: 6 });
  assert.deepEqual(speakingReport(null), { criteria: [], metrics: null });
});

async function withService(status: number, body: unknown, run: (url: string, seen: { headers: IncomingHttpHeaders; body: string }) => Promise<void>) {
  const seen = { headers: {} as IncomingHttpHeaders, body: "" };
  const server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk) => chunks.push(chunk));
    request.on("end", () => {
      seen.headers = request.headers;
      seen.body = Buffer.concat(chunks).toString("latin1");
      response.writeHead(status, { "content-type": "application/json" });
      response.end(JSON.stringify(body));
    });
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  try {
    await run(`http://127.0.0.1:${(server.address() as AddressInfo).port}`, seen);
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

const upload = { promptCode: "useful-skill", mime: "audio/webm", data: Buffer.from("fake audio") };

test("the worker sends what the AI service requires: length, no origin, prompt and file", async () => {
  await withService(200, reply, async (url, seen) => {
    const output = await createSpeakingClient(url).assess(upload);
    assert.equal(output.transcript, segment.text);
    assert.equal(output.model, "whisper + qwen");
    assert.match(seen.headers["content-length"] ?? "", /^\d+$/);
    assert.equal(seen.headers.origin, undefined);
    assert.match(seen.body, /name="promptId"\r\n\r\nuseful-skill/);
    assert.match(seen.body, /name="audio"; filename="answer\.webm"/);
  });
});

test("recording problems stop at once, service problems are retried", async () => {
  for (const [status, code, transient] of [[422, "insufficient_speech", false], [429, "busy", true], [503, "grader_unavailable", true]] as const) {
    await withService(status, { code }, async (url) => {
      await assert.rejects(createSpeakingClient(url).assess(upload), (error: SpeakingServiceError) => error.code === code && error.transient === transient);
    });
  }
  await withService(200, { transcript: "x" }, async (url) => {
    await assert.rejects(createSpeakingClient(url).assess(upload), (error: SpeakingServiceError) => error.code === "invalid_format");
  });
});
