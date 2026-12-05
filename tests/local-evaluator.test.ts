import assert from "node:assert/strict";
import test from "node:test";
import { createLocalEvaluator, LocalEvaluationError } from "../src/services/local-evaluator";
import { evaluationSchema } from "../src/domain/models";
import { sampleSubmissions } from "../src/data/seed";

const token = "local-test-token-0123456789abcdef0123456789";
const response = {
  scores: { TR: 7.5, CC: 8, LR: 7, GRA: 7 },
  overall: 7,
  feedback: {
    TR: '"My second paragraph" could be "For example, tutors can give immediate feedback."',
    CC: "Coherence feedback", LR: "Vocabulary feedback", GRA: "Grammar feedback",
    overall: "Mistral's overall explanation", improvement: "Develop the example.",
  },
  translations: { TR: "Ý này còn chung chung.", overall: "Lý do cho điểm tổng." },
  rawFeedback: "Original model feedback",
  annotations: [
    { criterion: "TR", evidence: "My second paragraph", suggestion: "For example, tutors can give immediate feedback." },
    { criterion: "TR", evidence: "My second paragraph", suggestion: "An unrelated rewrite." },
    { criterion: "CC", evidence: "My essay", suggestion: "" },
  ],
};

test("local evaluator sends the real prompt server-side and preserves feedback without invented evidence", async () => {
  const request = (async (url, init) => {
    assert.equal(String(url), "http://127.0.0.1:8001/evaluate");
    assert.equal(new Headers(init?.headers).get("Authorization"), `Bearer ${token}`);
    const body = JSON.parse(String(init?.body));
    assert.equal(body.essay, "My essay\n\nMy second paragraph");
    assert.match(body.prompt, /Discuss both views and give your own opinion/);
    return Response.json(response);
  }) as typeof fetch;
  const result = await createLocalEvaluator("http://127.0.0.1:8001", token, request).evaluate("My essay\n\nMy second paragraph", "education-ai");
  assert.equal(result.overall, response.overall);
  assert.equal(result.provider, "local-mistral");
  assert.equal(result.findings.length, 1);
  assert.equal(evaluationSchema.parse(result).findings[0].paragraph, 2);
  assert.equal(result.findings[0].suggestion, response.annotations[0].suggestion);
  assert.equal(result.rawFeedback, response.rawFeedback);
  assert.deepEqual(evaluationSchema.parse(result).mistralFeedback, { feedback: response.feedback, translations: response.translations });
});

test("Mistral's reason remains available when it provides no exact quote or Vietnamese translation", async () => {
  const request = (async () => Response.json({ ...response, annotations: [], translations: {} })) as typeof fetch;
  const result = await createLocalEvaluator("http://127.0.0.1:8001", token, request).evaluate("My essay", "education-ai");
  assert.equal(result.summary, response.feedback.overall);
  assert.equal(result.mistralFeedback?.feedback.CC, response.feedback.CC);
  assert.deepEqual(result.findings, []);
});

test("invalid or incomplete AI scores fail without fabricated bands or basic-check fallback", async () => {
  for (const scores of [{ ...response.scores, TR: 10 }, { ...response.scores, CC: 7.25 }, { TR: 7 }]) {
    const request = (async () => Response.json({ ...response, scores })) as typeof fetch;
    await assert.rejects(createLocalEvaluator("http://127.0.0.1:8001", token, request).evaluate("My essay", "education-ai"), (error) => error instanceof LocalEvaluationError && error.status === 502);
  }
});

test("unavailable, busy and timed-out AI requests remain retryable failures", async () => {
  for (const request of [
    (async () => { throw new TypeError("fetch failed"); }) as typeof fetch,
    (async () => Response.json({ detail: "AI is busy" }, { status: 503 })) as typeof fetch,
    (async () => { throw new DOMException("Timed out", "TimeoutError"); }) as typeof fetch,
  ]) {
    await assert.rejects(createLocalEvaluator("http://127.0.0.1:8001", token, request).evaluate("My essay", "education-ai"), (error) => error instanceof LocalEvaluationError && [503, 504].includes(error.status));
  }
});

test("the local adapter passes the topic check through and ignores unknown values", async () => {
  const of = async (topicCheck: unknown) => {
    const request = (async () => Response.json({
      scores: { TR: 6, CC: 6, LR: 6, GRA: 6 }, overall: 6, annotations: [], rawFeedback: "raw", translations: {},
      feedback: { TR: "a", CC: "b", LR: "c", GRA: "d", overall: "e", improvement: "" }, topicCheck,
    })) as typeof fetch;
    return (await createLocalEvaluator("http://127.0.0.1:8001", token, request).evaluate("An essay.", "education-ai")).topicCheck;
  };
  assert.equal(await of("OFF_TOPIC"), "OFF_TOPIC");
  assert.equal(await of("ON_TOPIC"), "ON_TOPIC");
  for (const value of [null, undefined, "MAYBE"]) assert.equal(await of(value), undefined);
});

test("the local adapter retains the input rejection from FastAPI", async () => {
  const request = (async () => Response.json({ detail: { code: "ungradable_input", message: "Bài chưa có nội dung có nghĩa." } }, { status: 422 })) as typeof fetch;
  await assert.rejects(createLocalEvaluator("http://127.0.0.1:8001", token, request).evaluate("Broken input", "education-ai"),
    (error) => error instanceof LocalEvaluationError && error.status === 422 && error.code === "ungradable_input");
});

test("local configuration rejects public hosts, embedded credentials, and missing keys", () => {
  for (const url of ["https://example.com", "http://192.168.1.2:8001", "http://key@127.0.0.1:8001", "http://127.0.0.1:8001/?key=secret", "http://127.0.0.1:8001/path"]) {
    assert.throws(() => createLocalEvaluator(url, token), LocalEvaluationError);
  }
  assert.throws(() => createLocalEvaluator("http://127.0.0.1:8001", undefined), LocalEvaluationError);
});

test("sample reports and local AI feedback match the report schema", () => {
  const [sample] = sampleSubmissions();
  assert.equal(evaluationSchema.parse(sample.evaluation).provider, "curated-demo");
  const stored = { ...sample.evaluation, provider: "local-mistral", ...response, findings: [] };
  assert.equal(evaluationSchema.parse(JSON.parse(JSON.stringify(stored))).rawFeedback, response.rawFeedback);
});
