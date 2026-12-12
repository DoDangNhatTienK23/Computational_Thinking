"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, Clock3, Lightbulb, PenLine } from "lucide-react";
import { useCatalog } from "./catalog-provider";
import { useLearning } from "./learning-provider";
import { useLocale } from "./locale";
import { PracticeWorkbench } from "./practice-workbench";
import { Badge, Button, EmptyState, Modal } from "./ui";
import { levelForBand } from "@/domain/level";
import { criteria, levels } from "@/domain/models";
import { isOpen, type Attempt, type AttemptActionInput, type OpenAttemptInput } from "@/domain/practice";
import { PracticeApiError } from "@/services/practice-api";
import { systemText } from "@/domain/system-text";

/** Chờ ngừng gõ chừng này rồi mới lưu nháp. */
const DRAFT_DELAY_MS = 1500;

export function PracticeSession() {
  const params = useSearchParams();
  const attempt = params.get("attempt");
  const feedback = params.get("feedback");
  const item = params.get("item");
  const sample = params.get("sample");
  if (attempt) return <AttemptPage key={attempt} id={attempt} />;
  if (feedback) return <OpenPage key={feedback} input={{ feedbackId: feedback }} />;
  if (item) return <OpenPage key={item} input={{ itemId: item }} />;
  if (sample) return <SamplePage key={sample} findingId={sample} />;
  return <PracticeList />;
}

function Message({ title, description, href = "/writing/practice", label }: { title: string; description: string; href?: string; label: string }) {
  return (
    <div className="container page-body">
      <div className="panel"><EmptyState title={title} description={description} href={href} label={label} /></div>
    </div>
  );
}

/** Tạo hoặc tìm lần làm bài rồi chuyển sang trang làm bài. */
function OpenPage({ input }: { input: OpenAttemptInput }) {
  const { openPractice } = useLearning();
  const { t } = useLocale();
  const router = useRouter();
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const wanted = useRef(input);
  useEffect(() => {
    setError("");
    openPractice(wanted.current).then(
      (attempt) => router.replace(`/writing/practice?attempt=${attempt.id}`),
      (problem) => setError(problem instanceof PracticeApiError ? problem.message : t("Không kết nối được máy chủ.", "Could not reach the server.")),
    );
    // Chỉ chạy khi vào trang hoặc khi bấm thử lại.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retry]);
  if (!error) return <div className="container loading-screen" role="status">{t("Đang mở bài luyện…", "Opening your practice…")}</div>;
  return (
    <div className="container page-body">
      <div className="panel p-6">
        <p className="inline-warning" role="alert">{error}</p>
        <div className="flex gap-3 mt-4">
          <Button onClick={() => setRetry((value) => value + 1)}>{t("Thử lại", "Retry")}</Button>
          <Link className="btn btn-secondary" href="/writing/practice">{t("Xem các bài luyện", "View your practice")}</Link>
        </div>
      </div>
    </div>
  );
}

function AttemptPage({ id }: { id: string }) {
  const { attempts, refreshPractice } = useLearning();
  const { t } = useLocale();
  const attempt = attempts.find((item) => item.id === id);
  const [looked, setLooked] = useState(false);
  const missing = !attempt;
  useEffect(() => {
    if (missing) void refreshPractice().catch(() => {}).finally(() => setLooked(true));
  }, [missing, refreshPractice]);
  if (!attempt) return looked
    ? <Message title={t("Không tìm thấy bài luyện", "Practice not found")} description={t("Bài có thể đã bị xóa cùng bài viết gốc.", "It may have been removed together with its essay.")} label={t("Xem các bài luyện", "View your practice")} />
    : <div className="container loading-screen" role="status">{t("Đang mở bài luyện…", "Opening your practice…")}</div>;
  return <Workspace attempt={attempt} />;
}

function Workspace({ attempt }: { attempt: Attempt }) {
  const { savePractice, openPractice, submissions } = useLearning();
  const { language, t } = useLocale();
  const router = useRouter();
  const [response, setResponse] = useState(attempt.response);
  const [checks, setChecks] = useState(attempt.checks);
  const [saveState, setSaveState] = useState<"idle" | "dirty" | "saving" | "saved" | "failed">("idle");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState<"save" | "skip" | null>(null);
  const [replacement, setReplacement] = useState<Attempt | null>(null);
  const latest = useRef({ response, checks });
  latest.current = { response, checks };
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Gửi lần lượt để bản nháp cũ không ghi đè bản mới.
  const queue = useRef(Promise.resolve());
  const done = attempt.status === "done";
  const problemText = useCallback((problem: unknown) => problem instanceof PracticeApiError
    ? problem.message : t("Không kết nối được máy chủ. Câu trả lời vẫn ở đây, hãy thử lại.", "Could not reach the server. Your answer is still here; try again."), [t]);

  const flush = useCallback((keepalive = false) => {
    clearTimeout(timer.current);
    if (!dirty.current) return queue.current;
    dirty.current = false;
    queue.current = queue.current.then(async () => {
      setSaveState("saving");
      try {
        await savePractice(attempt.id, { action: "draft", ...latest.current }, keepalive);
        setSaveState(dirty.current ? "dirty" : "saved");
      } catch {
        dirty.current = true;
        setSaveState("failed");
        timer.current = setTimeout(() => void flush(), DRAFT_DELAY_MS * 4);
      }
    });
    return queue.current;
  }, [attempt.id, savePractice]);
  function changed() {
    dirty.current = true;
    setSaveState("dirty");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), DRAFT_DELAY_MS);
  }
  const leave = useRef(flush);
  leave.current = flush;
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => { if (dirty.current) event.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    // Rời trang trong ứng dụng: lưu lần cuối.
    return () => {
      window.removeEventListener("beforeunload", warn);
      void leave.current(true);
    };
  }, []);

  async function act(action: Exclude<AttemptActionInput["action"], "draft">) {
    if (busy) return;
    setBusy(true);
    setError("");
    clearTimeout(timer.current);
    dirty.current = false;
    try {
      await queue.current;
      const result = await savePractice(attempt.id, { action, ...latest.current });
      setSaveState("idle");
      setConfirm(null);
      if (action === "save") router.push("/plan");
      else if (action === "skip") {
        if (result.replacement) setReplacement(result.replacement);
        else router.push("/plan");
      }
    } catch (problem) {
      dirty.current = true;
      setSaveState("failed");
      setError(problemText(problem));
    } finally {
      setBusy(false);
    }
  }
  async function again() {
    setBusy(true);
    setError("");
    try {
      const next = await openPractice({ attemptId: attempt.id });
      router.push(`/writing/practice?attempt=${next.id}`);
    } catch (problem) {
      setError(problemText(problem));
      setBusy(false);
    }
  }

  const feedback = attempt.feedback;
  const submission = submissions.find((s) => s.id === feedback?.submissionId);
  // Bản dịch của nhận xét AI nằm trong báo cáo, theo đúng câu được trích.
  const report = submission?.evaluation;
  const translation = language === "vi" && feedback?.evidence && report?.mistralFeedback?.feedback[feedback.criterion] === feedback.explanation
    ? report.mistralFeedback.translations[feedback.criterion]?.split("\n").find((line) => line.includes(feedback.evidence))
    : undefined;
  const explanation = translation?.replace(/^[-*]\s+/, "") ?? (language === "en" ? feedback?.explanationEn : undefined) ?? feedback?.explanation ?? "";
  const level = attempt.level ?? levelForBand(6);
  const criterion = criteria[attempt.criterion];

  if (!attempt.content && !done)
    return <Message title={t("Bài luyện không còn khả dụng", "This exercise is no longer available")} description={t("Bài đã được gỡ hoặc đang chờ duyệt lại.", "It has been removed or is waiting for review.")} label={t("Xem các bài luyện khác", "View other practice")} />;

  return (
    <div className="container page-body practice-page">
      <Link href={feedback ? `/writing/history/${feedback.submissionId}` : "/plan"} className="back-link">
        <ArrowLeft size={15} /> {feedback ? t("Trở lại dẫn chứng trong bài", "Back to the essay evidence") : t("Về lộ trình", "Back to your plan")}
      </Link>
      <div className="practice-intro">
        <div className="flex items-center justify-center flex-wrap gap-2">
          <Badge tone="green">{criterion.name}</Badge>
          <Badge>{attempt.skillName}</Badge>
          {attempt.level && <Badge>{t(`Mức ${levels[attempt.level].name}`, `${levels[attempt.level].nameEn} level`)}</Badge>}
          <Badge><Clock3 size={12} /> {t(`Khoảng ${attempt.minutes} phút`, `About ${attempt.minutes} minutes`)}</Badge>
          {attempt.status === "saved" && <Badge>{t("Đã lưu để làm sau", "Saved for later")}</Badge>}
          {attempt.status === "skipped" && <Badge>{t("Đã bỏ qua", "Skipped")}</Badge>}
        </div>
        <h1>{attempt.title}</h1>
        <p>{attempt.intro}</p>
      </div>
      {error && !confirm && <p className="inline-warning mb-4" role="alert">{error}</p>}
      {done ? (
        <div className="practice-complete panel">
          <span className="complete-icon"><CheckCircle2 size={36} strokeWidth={1.4} /></span>
          <p className="eyebrow">{t("MỘT BƯỚC NHỎ ĐÃ HOÀN THÀNH", "ONE SMALL STEP COMPLETED")}</p>
          <h2>{t("Bạn đã tự làm, tự đọc và tự rà soát.", "You wrote, read and reviewed your own answer.")}</h2>
          <p className="muted">{t("Hoàn thành bài luyện ghi nhận nỗ lực của bạn. Chất lượng và khả năng áp dụng cần được kiểm tra thêm, chưa đồng nghĩa kỹ năng đã thành thạo.", "Completing a practice records your effort. Quality and transfer need further checks; completion does not establish skill mastery.")}</p>
          <div className="completed-response essay-font" lang="en">{attempt.response}</div>
          {attempt.content && <div className="transfer-card">
            <Lightbulb size={21} />
            <div>
              <strong>{t("Thử trên một tình huống mới, không xem gợi ý", "Try a new situation without hints")}</strong>
              <p lang="en">{attempt.content.transferPrompt}</p>
            </div>
          </div>}
          <div className="flex flex-wrap justify-center gap-3 mt-6">
            {submission && <Link href={`/writing/write?prompt=${submission.promptId}&revision=${submission.id}`} className="btn btn-primary">
              <PenLine size={16} /> {t("Áp dụng để tự sửa bài", "Apply it in your revision")}
            </Link>}
            <Link href="/writing/prompts" className="btn btn-secondary">{t("Thử với một đề mới", "Try a new prompt")} <ArrowRight size={16} /></Link>
            <Link href="/plan" className="btn btn-secondary">{t("Về lộ trình học", "Back to the learning plan")}</Link>
            {attempt.content && <Button variant="ghost" disabled={busy} onClick={again}>{t("Luyện lại", "Practise again")}</Button>}
          </div>
        </div>
      ) : (
        <PracticeWorkbench
          exercise={attempt.content!}
          level={level}
          target={feedback ? { ...feedback, explanation } : null}
          essay={submission?.essay}
          response={response}
          checks={checks}
          busy={busy}
          onResponse={(value) => { setResponse(value); setChecks([false, false, false]); changed(); }}
          onChecks={(value) => { setChecks(value); changed(); }}
          onComplete={() => void act("complete")}
          actions={<>
            <Button variant="secondary" disabled={busy} onClick={() => { setError(""); setConfirm("save"); }}>{t("Lưu để làm sau", "Save for later")}</Button>
            {isOpen(attempt.status) && <Button variant="ghost" disabled={busy} onClick={() => { setError(""); setConfirm("skip"); }}>{t("Bỏ qua", "Skip")}</Button>}
          </>}
          status={<p className="muted text-xs mt-3" role="status">
            {saveState === "saving" ? t("Đang lưu…", "Saving…")
              : saveState === "saved" ? t("Đã lưu câu trả lời vào tài khoản.", "Answer saved to your account.")
              : saveState === "failed" ? t("Chưa lưu được. Đang giữ trên màn hình này và sẽ thử lại.", "Not saved yet. It is kept on this screen and will be retried.")
              : saveState === "dirty" ? t("Chưa lưu…", "Unsaved…") : ""}
          </p>}
        />
      )}
      <Modal open={confirm !== null} onClose={() => setConfirm(null)} title={confirm === "save" ? t("Lưu bài luyện để làm sau?", "Save this practice for later?") : t("Bỏ qua bài luyện này?", "Skip this practice?")}>
        <p className="muted">{confirm === "save"
          ? t("Bài luyện và câu trả lời nháp được giữ trong tài khoản. Bạn sẽ trở về lộ trình để tiếp tục sau.", "This practice and your draft answer are kept in your account. You will return to your plan to continue later.")
          : t("Bài luyện được đánh dấu bỏ qua. Nếu còn bài khác cùng tiêu chí, hệ thống sẽ đề xuất thay thế.", "This practice is marked skipped. Another exercise on the same criterion is suggested if one exists.")}</p>
        {error && <p className="inline-warning mt-3" role="alert">{error}</p>}
        <div className="flex justify-end gap-3 mt-6">
          <Button variant="secondary" onClick={() => setConfirm(null)}>{t("Tiếp tục làm", "Keep practising")}</Button>
          <Button disabled={busy} onClick={() => void act(confirm === "save" ? "save" : "skip")}>{confirm === "save" ? t("Lưu và về lộ trình", "Save and return to plan") : t("Bỏ qua bài này", "Skip this one")}</Button>
        </div>
      </Modal>
      <Modal open={replacement !== null} onClose={() => router.push("/plan")} title={t("Có bài luyện thay thế", "Another exercise is available")}>
        <p>{replacement?.title}</p>
        <div className="flex justify-end gap-3 mt-6">
          <Button variant="secondary" onClick={() => router.push("/plan")}>{t("Để sau", "Not now")}</Button>
          <Button onClick={() => router.push(`/writing/practice?attempt=${replacement!.id}`)}>{t("Làm bài này", "Try this one")}</Button>
        </div>
      </Modal>
    </div>
  );
}

/** Xem thử bài luyện từ báo cáo minh họa: không lưu gì vào tài khoản. */
function SamplePage({ findingId }: { findingId: string }) {
  const { submissions } = useLearning();
  const { t } = useLocale();
  const { getExercise } = useCatalog();
  const [response, setResponse] = useState("");
  const [checks, setChecks] = useState([false, false, false]);
  const [done, setDone] = useState(false);
  const submission = submissions.find((s) => s.isDemo && s.evaluation.findings.some((f) => f.id === findingId));
  const finding = submission?.evaluation.findings.find((f) => f.id === findingId);
  const band = finding ? submission?.evaluation.scores[finding.criterion] : null;
  const level = levelForBand(band ?? 6);
  const exercise = finding ? getExercise(finding.skill, level) : undefined;
  if (!submission || !finding || !exercise)
    return <Message title={t("Bài luyện này tạm thời chưa có", "This exercise is not available right now")} description={t("Ngân hàng bài luyện chưa có bài đang mở cho kỹ năng và mức này.", "There is no published exercise for this skill and level yet.")} label={t("Xem các bài luyện", "View your practice")} />;
  return (
    <div className="container page-body practice-page">
      <Link href={`/writing/history/${submission.id}`} className="back-link"><ArrowLeft size={15} /> {t("Về báo cáo mẫu", "Back to the sample report")}</Link>
      <div className="practice-intro">
        <div className="flex justify-center gap-2"><Badge tone="amber">{t("Xem thử · Không lưu", "Preview · Not saved")}</Badge><Badge>{t(`Mức ${levels[level].name}`, `${levels[level].nameEn} level`)}</Badge></div>
        <h1>{exercise.title}</h1>
        <p>{exercise.intro}</p>
      </div>
      <PracticeWorkbench
        exercise={exercise}
        level={level}
        target={finding}
        essay={submission.essay}
        response={response}
        checks={checks}
        onResponse={(value) => { setResponse(value); setChecks([false, false, false]); setDone(false); }}
        onChecks={setChecks}
        onComplete={() => setDone(true)}
        status={done && <p className="notice mt-3" role="status">{t("Bạn đã làm xong bản xem thử. Nộp một bài viết để có bài luyện được lưu vào tài khoản.", "Preview finished. Submit an essay to get practice saved to your account.")}</p>}
      />
    </div>
  );
}

function PracticeList() {
  const { attempts } = useLearning();
  const { language, t } = useLocale();
  const open = attempts.filter((a) => isOpen(a.status) && a.content);
  const done = attempts.filter((a) => a.status === "done");
  const labels = {
    suggested: t("Được đề xuất", "Suggested"), in_progress: t("Đang làm", "In progress"), saved: t("Đã lưu", "Saved"),
    skipped: t("Bỏ qua", "Skipped"), done: t("Đã làm", "Done"),
  };
  if (!attempts.length)
    return <Message title={t("Chưa có bài luyện", "No practice yet")} description={t("Bài luyện được đề xuất sau khi bài viết của bạn được chấm. Bạn cũng có thể mở một báo cáo và chọn “Luyện điểm này”.", "Exercises are suggested after your essay is graded. You can also open a report and choose Practise this point.")} href="/writing/history" label={t("Mở báo cáo phản hồi", "Open a feedback report")} />;
  const group = (title: string, list: Attempt[]) => list.length > 0 && (
    <section className="panel p-6 mb-5">
      <h2>{title}</h2>
      {list.map((attempt) => (
        <div key={attempt.id} className="flex items-center justify-between flex-wrap gap-3 mt-4">
          <span><strong>{attempt.title}</strong><span className="muted text-sm block">{t(criteria[attempt.criterion].short, criteria[attempt.criterion].name)}{attempt.feedback ? ` · ${systemText(attempt.feedback.title, language)}` : ""}</span></span>
          <span className="flex items-center gap-3">
            <Badge tone={attempt.status === "done" ? "green" : "neutral"}>{labels[attempt.status]}</Badge>
            <Link className="text-link" href={`/writing/practice?attempt=${attempt.id}`}>{attempt.status === "done" ? t("Xem lại", "Review") : t("Làm bài", "Practise")} <ArrowRight size={14} /></Link>
          </span>
        </div>
      ))}
    </section>
  );
  return (
    <div className="container page-body">
      <h1 className="mb-5">{t("Bài luyện của bạn", "Your practice")}</h1>
      {group(t("Đang chờ làm", "To do"), open)}
      {group(t("Đã hoàn thành", "Completed"), done.slice(0, 20))}
      {!open.length && !done.length && <p className="muted">{t("Không còn bài đang chờ. Viết một bài mới để nhận gợi ý tiếp theo.", "Nothing waiting. Write a new essay to get more suggestions.")}</p>}
    </div>
  );
}
