import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { evaluationSchema, type Evaluation, type Finding } from "../src/domain/models";
import { submissionRecordSchema, UNGRADABLE_INPUT } from "../src/domain/submissions";
import { basicGrader, classifyFailure, createLocalGrader, processNext, type Grader } from "../src/server/grading/grader";
import { NoEvidenceError, locateEvidence, toEvaluation, toRecords, type FeedbackRow } from "../src/server/grading/records";
import { MAX_RETRIES, claimRun, completeRun, maintainQueue } from "../src/server/repositories/assessment-queue";
import { deleteSubmission, loadSubmissions, rateFeedback, reassess, viewSubmission } from "../src/server/repositories/submissions";
import { startSession, submitSession } from "../src/server/repositories/writing";
import { LocalEvaluationError } from "../src/services/local-evaluator";

const essay = "Cities are crowded and people need better transport every day.\n\n"
  + "Governments should invest in buses because they carry many people at once.";
const gibberish = "ad adad**1** ada**23** ad ad**4** adad**5** ada**67** ada**8910** "
  + "ada**111213** ada**141516** adad**17** adad**1819** ad adad**20** adaa**21** da**2223** &#x20;";
const finding = (extra: Partial<Finding> = {}): Finding => ({
  id: "f1", criterion: "TR", title: "Idea", evidence: "invest in buses", explanation: "Develop this idea.",
  action: "Add an example.", kind: "observation", skill: "argument", paragraph: 2, ...extra,
});
const sections = { TR: "TR reason", CC: "CC reason", LR: "LR reason", GRA: "GRA reason", overall: "Overall reason", improvement: "Next step" };
const aiResult = (extra: Partial<Evaluation> = {}): Evaluation => ({
  provider: "local-mistral", rubricVersion: "task2-reference-1.0", overall: 6.5,
  scores: { TR: 6, CC: 6.5, LR: 7, GRA: 6.5 }, summary: "Lý do chung",
  rawFeedback: "raw text", mistralFeedback: { feedback: sections, translations: { overall: "Lý do chung", TR: "Lý do TR" } },
  findings: [finding()],
  proofreading: [finding({ id: "p1", criterion: "GRA", evidence: "people need", paragraph: 1, offset: 23, suggestion: "people want", skill: "sentence" })],
  ...extra,
});

test("evidence must sit exactly where the feedback says it does", () => {
  const place = locateEvidence(essay, finding())!;
  assert.equal(essay.slice(place.start, place.end), "invest in buses");
  assert.equal(place.paragraph, 2);
  assert.equal(locateEvidence(essay, finding({ paragraph: 1 })), null);
  assert.equal(locateEvidence(essay, finding({ evidence: "build more roads" })), null);
  assert.equal(locateEvidence(essay, finding({ offset: 0 })), null);
});

test("feedback without evidence is dropped, and a result with none left fails", () => {
  const records = toRecords(essay, aiResult({ findings: [finding(), finding({ evidence: "not in the essay" })] }));
  assert.deepEqual(records.feedback.map((item) => [item.source, item.rank]), [["ai", 1], ["proofread", 2]]);
  assert.throws(() => toRecords(essay, aiResult({ findings: [finding({ evidence: "not in the essay" })] })), NoEvidenceError);
  assert.equal(toRecords(essay, aiResult({ findings: [] })).confidence, "low");
});

test("a stored report is rebuilt with the same scores, feedback and translations", () => {
  const original = aiResult();
  const records = toRecords(essay, original);
  assert.ok(records.limitations.includes("short_essay"));
  const rows: FeedbackRow[] = records.feedback.map((item, index) => ({
    id: `row-${index}`, criterion: item.finding.criterion, source: item.source, title: item.finding.title,
    kind: item.finding.kind, level: null, comment: item.finding.explanation, explanation_en: null,
    action: item.finding.action || null, suggestion: item.finding.suggestion ?? null,
    evidence_text: item.finding.evidence, paragraph_no: item.paragraph, paragraph_offset: item.offset, skill: item.finding.skill,
  }));
  const rebuilt = toEvaluation(
    {
      provider: "local-mistral", rubric: "task2-reference-1.0", overall_band: "6.5", summary: records.summary,
      overall_feedback_original: records.overallOriginal, improvement_original: records.improvementOriginal,
      improvement_vi: records.improvementVi, raw_result_json: records.raw,
    },
    records.criteria.map((item) => ({ criterion: item.criterion, band: String(item.band), explanation: item.explanation, explanation_vi: item.explanationVi })),
    rows,
  );
  assert.deepEqual(evaluationSchema.parse(rebuilt).scores, original.scores);
  assert.equal(rebuilt.overall, 6.5);
  assert.equal(rebuilt.rawFeedback, "raw text");
  assert.deepEqual(rebuilt.mistralFeedback, original.mistralFeedback);
  assert.deepEqual([rebuilt.findings.length, rebuilt.proofreading?.length], [1, 1]);
  assert.equal(rebuilt.findings[0].id, "row-0");
});

test("a skill code the app does not know falls back to the criterion's skill", () => {
  const rebuilt = toEvaluation(
    { provider: "local-mistral", rubric: "r", overall_band: null, summary: "", overall_feedback_original: null, improvement_original: null, improvement_vi: null, raw_result_json: null },
    [],
    [{ id: "row", criterion: "LR", source: "ai", title: "t", kind: "observation", level: null, comment: "c", explanation_en: null,
      action: null, suggestion: null, evidence_text: "x", paragraph_no: 1, paragraph_offset: 0, skill: "collocation" }],
  );
  assert.equal(evaluationSchema.parse(rebuilt).findings[0].skill, "precision");
});

test("only temporary grading problems are retried", () => {
  const of = (status: number) => classifyFailure(new LocalEvaluationError("x", status));
  assert.deepEqual(of(504), { code: "timeout", transient: true });
  assert.deepEqual(of(503), { code: "unavailable", transient: true });
  assert.deepEqual(of(502), { code: "invalid_schema", transient: false });
  assert.deepEqual(of(422), { code: "rejected", transient: false });
  assert.deepEqual(classifyFailure(new NoEvidenceError()), { code: "no_evidence", transient: false });
  assert.equal(classifyFailure(new LocalEvaluationError("x", 502, "no_evidence")).code, "no_evidence");
  assert.deepEqual(classifyFailure(new LocalEvaluationError("x", 422, UNGRADABLE_INPUT)), { code: UNGRADABLE_INPUT, transient: false });
});

test("the worker refuses obvious placeholders before calling the model and accepts short meaningful writing", async (t) => {
  const examples = [
    { name: "reported input", content: gibberish, blocked: true },
    { name: "reported input as plain text", content: gibberish.replace(/\*|&#x20;/g, ""), blocked: true },
    { name: "repeated placeholder", content: "asdf ".repeat(12), blocked: true },
    { name: "a few made-up words repeated", content: "abababababa a ababa abab ".repeat(20), blocked: true },
    { name: "one sentence copied many times", content: "I think education is very important. ".repeat(20), blocked: true },
    { name: "short English answer", content: essay, blocked: false },
    { name: "English with numbers and acronyms", content: "In 2025, 5G and Wi-Fi 6 helped schools deliver lessons to 120 students in rural areas.", blocked: false },
  ];
  for (const { name, content, blocked } of examples) await t.test(name, async () => {
    let finalized: unknown[] = [];
    async function query(sql: string, params: unknown[] = []) {
      if (sql.includes("FOR UPDATE OF a SKIP LOCKED")) return {
        rows: [{ id: "run", retry_count: 0, content, code: "topic", prompt_text: "Discuss transport.", instruction: "Explain your view." }],
      };
      if (sql.includes("error_code = $4")) finalized = params;
      return { rows: [] };
    }
    const pool = { query, connect: async () => ({ query, release() {} }) } as unknown as Parameters<typeof processNext>[0];
    const assess = t.mock.fn(async () => { throw new LocalEvaluationError("test passed the gate", 503); });
    const grader: Grader = { provider: "local-mistral", ready: basicGrader.ready, assess };
    const result = await processNext(pool, grader, { model: null, translationModel: null, promptVersion: null });
    assert.equal(result, blocked ? "failed" : "retry");
    assert.equal(assess.mock.callCount(), blocked ? 0 : 1);
    assert.deepEqual(finalized.slice(2, 5), blocked ? ["failed", UNGRADABLE_INPUT, 0] : ["queued", "unavailable", 1]);
  });
});

test("the topic check becomes a warning and lowers confidence without removing the band", () => {
  const of = (topicCheck?: "ON_TOPIC" | "OFF_TOPIC") => toRecords("word ".repeat(260) + essay, aiResult({ topicCheck }));
  const off = of("OFF_TOPIC");
  assert.ok(off.limitations.includes("off_topic_suspected") && !off.limitations.includes("no_offtopic_check"));
  assert.deepEqual([off.confidence, off.overall], ["low", aiResult().overall]);
  assert.ok(of("ON_TOPIC").limitations.includes("offtopic_ai_check"));
  assert.equal(of("ON_TOPIC").confidence, null);
  assert.ok(of().limitations.includes("no_offtopic_check"));
});

test("the local grader waits until the AI service reports ready", async () => {
  const token = "local-test-token-0123456789abcdef0123456789";
  const down = createLocalGrader("http://127.0.0.1:8001", token, (async () => { throw new TypeError("offline"); }) as typeof fetch);
  assert.equal(await down.ready(), null);
  const old = createLocalGrader("http://127.0.0.1:8001", token,
    (async () => Response.json({ status: "ready", model: "m1" })) as typeof fetch);
  assert.equal(await old.ready(), null);
  const up = createLocalGrader("http://127.0.0.1:8001", token,
    (async () => Response.json({ status: "ready", model: "m1", translationModel: "m2", inputScreening: true, topicCheck: true })) as typeof fetch);
  const meta = await up.ready();
  assert.deepEqual([meta?.model, meta?.translationModel], ["m1", "m2"]);
  assert.match(meta?.promptVersion ?? "", /^local-[0-9a-f]{12}$/);
});

// Chạy trên cơ sở dữ liệu thật khi có TEST_DATABASE_URL. Mọi thao tác giới hạn trong tài khoản tạm rồi xóa.
const url = process.env.TEST_DATABASE_URL;

test("grading queue and reports on a real database", { skip: !url && "đặt TEST_DATABASE_URL để chạy" }, async (t) => {
  const pool = new Pool({ connectionString: url });
  const users: string[] = [];
  const newUser = async () => {
    const { rows } = await pool.query(
      "INSERT INTO users (email, display_name) VALUES ($1, 'Test grading') RETURNING id",
      [`bc-test-${randomUUID()}@example.com`],
    );
    users.push(rows[0].id);
    return rows[0].id as string;
  };
  const code: string = (await pool.query(
    "SELECT code FROM prompts WHERE review_status = 'approved' AND NOT is_hidden AND license_status <> 'unknown' ORDER BY code LIMIT 1",
  )).rows[0].code;
  const submit = async (userId: string, content = essay) => {
    const started = await startSession(pool, userId, { promptCode: code, mode: "practice", minutes: 20 });
    assert.equal(started.type, "created");
    const session = (started as Extract<typeof started, { type: "created" }>).session;
    const result = await submitSession(pool, userId, session.id, { content, baseVersion: 0, idempotencyKey: `key-${randomUUID()}` });
    assert.equal(result.type, "submitted");
    return { sessionId: session.id, id: (result as Extract<typeof result, { type: "submitted" }>).submission.id };
  };
  const only = async (userId: string) => submissionRecordSchema.parse((await loadSubmissions(pool, userId))[0]);
  const fake = (assess: Grader["assess"]): Grader => ({ provider: "local-mistral", ready: basicGrader.ready, assess });
  const meta = { model: "test-model", translationModel: null, promptVersion: "test" };
  const grade = (userId: string, grader: Grader) => processNext(pool, grader, meta, { userId });
  const runs = async (id: string) =>
    (await pool.query("SELECT * FROM assessment_runs WHERE submission_id = $1 ORDER BY created_at, id", [id])).rows;
  const skipWait = (id: string) =>
    pool.query("UPDATE assessment_runs SET started_at = started_at - interval '1 hour' WHERE submission_id = $1 AND status = 'queued'", [id]);

  try {
    await t.test("submitting queues exactly one run", async () => {
      const user = await newUser();
      const { id } = await submit(user);
      assert.deepEqual((await runs(id)).map((run) => run.status), ["queued"]);
      await maintainQueue(pool, user);
      assert.equal((await runs(id)).length, 1);
      const record = await only(user);
      assert.deepEqual([record.status, record.report, record.canRetry], ["queued", null, false]);
    });

    await t.test("older submissions without a run are queued by the worker", async () => {
      const user = await newUser();
      const { id } = await submit(user);
      await pool.query("DELETE FROM assessment_runs WHERE submission_id = $1", [id]);
      assert.equal((await only(user)).status, "queued");
      await maintainQueue(pool, user);
      assert.equal((await runs(id)).length, 1);
    });

    await t.test("workers starting together queue an old submission once", async () => {
      const user = await newUser();
      const { id } = await submit(user);
      for (let round = 0; round < 3; round++) {
        await pool.query("DELETE FROM assessment_runs WHERE submission_id = $1", [id]);
        await Promise.all([1, 2, 3, 4].map(() => maintainQueue(pool, user)));
        assert.equal((await runs(id)).length, 1);
      }
    });

    await t.test("two workers never take the same run", async () => {
      const user = await newUser();
      await submit(user);
      const claimed = await Promise.all([claimRun(pool, user), claimRun(pool, user)]);
      assert.equal(claimed.filter(Boolean).length, 1);
    });

    await t.test("a graded essay stores scores and evidence and reads back as a report", async () => {
      const user = await newUser();
      const { id } = await submit(user);
      assert.equal(await grade(user, fake(async () => aiResult())), "succeeded");
      assert.equal(await grade(user, fake(async () => aiResult())), "idle");
      const record = await only(user);
      assert.equal(record.status, "succeeded");
      assert.equal(record.report!.evaluation.overall, 6.5);
      assert.deepEqual(record.report!.evaluation.scores, { TR: 6, CC: 6.5, LR: 7, GRA: 6.5 });
      assert.deepEqual(record.report!.evaluation.mistralFeedback, aiResult().mistralFeedback);
      assert.equal(record.report!.evaluation.findings[0].evidence, "invest in buses");
      assert.equal(record.report!.evaluation.proofreading?.length, 1);
      assert.equal(record.report!.confidence, "low");
      const rows = (await pool.query(
        `SELECT f.evidence_start, f.evidence_end, f.evidence_text, f.skill_id FROM feedback_items f
           JOIN assessment_runs a ON a.id = f.run_id WHERE a.submission_id = $1`,
        [id],
      )).rows;
      assert.ok(rows.every((row) => essay.slice(row.evidence_start, row.evidence_end) === row.evidence_text && row.skill_id));
      const [run] = await runs(id);
      assert.deepEqual([run.provider, run.model, run.error_code], ["local-mistral", "test-model", null]);
      await viewSubmission(pool, user, id);
      await viewSubmission(pool, user, id);
      assert.equal((await pool.query("SELECT count(*)::int AS n FROM learning_events WHERE user_id = $1 AND event_type = 'viewed'", [user])).rows[0].n, 1);
    });

    await t.test("basic checks give a report without bands", async () => {
      const user = await newUser();
      await submit(user);
      assert.equal(await grade(user, basicGrader), "succeeded");
      const report = (await only(user)).report!;
      assert.deepEqual([report.evaluation.provider, report.evaluation.overall], ["basic-checks", null]);
      assert.ok(report.evaluation.findings.length > 0 && report.limitations.includes("basic_checks"));
    });

    await t.test("an ungradable submission is preserved and cannot be retried unchanged", async () => {
      const user = await newUser();
      const { id } = await submit(user, gibberish);
      const assess = t.mock.fn(async () => aiResult());
      assert.equal(await grade(user, fake(assess)), "failed");
      assert.equal(assess.mock.callCount(), 0);
      const record = await only(user);
      assert.deepEqual([record.status, record.errorCode, record.canRetry, record.report, record.content],
        ["failed", UNGRADABLE_INPUT, false, null, gibberish]);
      assert.equal(await reassess(pool, user, id), UNGRADABLE_INPUT);
      assert.equal((await runs(id)).length, 1);
    });

    await t.test("a semantic rejection from the AI service also keeps the essay without a band", async () => {
      const user = await newUser();
      const content = "because clock umbrella Wednesday while keyboard chair her quickly before table river";
      const { id } = await submit(user, content);
      const assess = t.mock.fn(async () => { throw new LocalEvaluationError("not intelligible", 422, UNGRADABLE_INPUT); });
      assert.equal(await grade(user, fake(assess)), "failed");
      assert.equal(assess.mock.callCount(), 1);
      const record = await only(user);
      assert.deepEqual([record.errorCode, record.canRetry, record.report, record.content], [UNGRADABLE_INPUT, false, null, content]);
      assert.equal(await reassess(pool, user, id), UNGRADABLE_INPUT);
    });

    await t.test("temporary errors are retried with a delay, then fail", async () => {
      const user = await newUser();
      const { id } = await submit(user);
      const broken = fake(async () => { throw new LocalEvaluationError("down", 503); });
      assert.equal(await grade(user, broken), "retry");
      assert.equal(await grade(user, broken), "idle");
      for (let i = 1; i <= MAX_RETRIES; i++) {
        await skipWait(id);
        assert.equal(await grade(user, broken), i < MAX_RETRIES ? "retry" : "failed");
      }
      const record = await only(user);
      assert.deepEqual([record.status, record.errorCode, record.canRetry], ["failed", "unavailable", true]);
    });

    await t.test("a failed essay can be graded again up to the limit", async () => {
      const user = await newUser();
      const { id } = await submit(user);
      const invalid = fake(async () => { throw new LocalEvaluationError("bad", 502); });
      assert.equal(await grade(user, invalid), "failed");
      assert.equal((await runs(id))[0].error_code, "invalid_schema");
      const results = await Promise.all([reassess(pool, user, id), reassess(pool, user, id)]);
      assert.deepEqual(results, ["queued", "queued"]);
      assert.equal((await runs(id)).length, 2);
      await grade(user, invalid);
      assert.equal(await reassess(pool, user, id), "queued");
      await grade(user, invalid);
      assert.equal(await reassess(pool, user, id), "limit");
      assert.equal((await only(user)).canRetry, false);
    });

    await t.test("unverifiable evidence is never stored", async () => {
      const user = await newUser();
      const { id } = await submit(user);
      assert.equal(await grade(user, fake(async () => aiResult({ findings: [finding({ evidence: "invented quote" })] }))), "failed");
      assert.equal((await runs(id))[0].error_code, "no_evidence");
      assert.equal((await pool.query("SELECT count(*)::int AS n FROM criterion_scores c JOIN assessment_runs a ON a.id = c.run_id WHERE a.submission_id = $1", [id])).rows[0].n, 0);
    });

    await t.test("an abandoned run returns to the queue and the old worker cannot overwrite it", async () => {
      const user = await newUser();
      const { id } = await submit(user);
      const stuck = (await claimRun(pool, user))!;
      await maintainQueue(pool, user);
      assert.equal((await runs(id))[0].status, "running");
      await pool.query("UPDATE assessment_runs SET started_at = now() - interval '1 hour' WHERE id = $1", [stuck.id]);
      await maintainQueue(pool, user);
      assert.deepEqual((await runs(id)).map((run) => [run.status, run.retry_count]), [["queued", 1]]);
      assert.equal(await completeRun(pool, stuck, toRecords(essay, aiResult()), { ...meta, provider: "local-mistral", latencyMs: 1 }), false);
    });

    await t.test("ratings keep one row per learner and belong to the owner", async () => {
      const user = await newUser();
      const other = await newUser();
      const { id } = await submit(user);
      await grade(user, fake(async () => aiResult()));
      const feedbackId = (await only(user)).report!.evaluation.findings[0].id;
      assert.equal(await rateFeedback(pool, other, feedbackId, { rating: "helpful" }), null);
      assert.deepEqual(await rateFeedback(pool, user, feedbackId, { rating: "helpful" }), { rating: "helpful", reported: false, note: "" });
      await rateFeedback(pool, user, feedbackId, { report: true, note: "Wrong quote" });
      assert.deepEqual(await rateFeedback(pool, user, feedbackId, { rating: "unhelpful" }), { rating: "unhelpful", reported: true, note: "Wrong quote" });
      const rows = (await pool.query("SELECT rating, is_error_report, admin_status FROM feedback_ratings WHERE user_id = $1", [user])).rows;
      assert.deepEqual(rows, [{ rating: "unhelpful", is_error_report: true, admin_status: "new" }]);
      assert.deepEqual((await only(user)).report!.ratings[feedbackId].note, "Wrong quote");
      assert.equal(await viewSubmission(pool, other, id), null);
      assert.equal(await reassess(pool, other, id), "not_found");
    });

    await t.test("deleting an essay keeps the later revision of it", async () => {
      const user = await newUser();
      const first = await submit(user);
      const started = await startSession(pool, user, { promptCode: code, mode: "practice", minutes: 20, revisionOf: first.id });
      const session = (started as Extract<typeof started, { type: "created" }>).session;
      await submitSession(pool, user, session.id, { content: essay, baseVersion: 0, idempotencyKey: `key-${randomUUID()}` });
      assert.equal(await deleteSubmission(pool, user, first.id), true);
      const left = await loadSubmissions(pool, user);
      assert.deepEqual(left.map((item) => item.revisionOf), [null]);
    });

    await t.test("deleting an essay removes its drafts, report and ratings only for the owner", async () => {
      const user = await newUser();
      const other = await newUser();
      const { id, sessionId } = await submit(user);
      await grade(user, fake(async () => aiResult()));
      const feedbackId = (await only(user)).report!.evaluation.findings[0].id;
      await rateFeedback(pool, user, feedbackId, { rating: "helpful" });
      await viewSubmission(pool, user, id);
      assert.equal(await deleteSubmission(pool, other, id), false);
      assert.equal(await deleteSubmission(pool, user, id), true);
      assert.equal(await deleteSubmission(pool, user, id), false);
      const left = (await pool.query(
        `SELECT (SELECT count(*) FROM writing_sessions WHERE id = $1) + (SELECT count(*) FROM drafts WHERE session_id = $1)
          + (SELECT count(*) FROM submissions WHERE id = $2) + (SELECT count(*) FROM assessment_runs WHERE submission_id = $2)
          + (SELECT count(*) FROM feedback_items WHERE id = $3) + (SELECT count(*) FROM feedback_ratings WHERE user_id = $4)
          + (SELECT count(*) FROM learning_events WHERE user_id = $4) AS n`,
        [sessionId, id, feedbackId, user],
      )).rows[0].n;
      assert.equal(Number(left), 0);
    });
  } finally {
    await pool.query("DELETE FROM audit_logs WHERE user_id = ANY($1::uuid[])", [users]);
    await pool.query("DELETE FROM users WHERE id = ANY($1::uuid[])", [users]);
    await pool.end();
  }
});
