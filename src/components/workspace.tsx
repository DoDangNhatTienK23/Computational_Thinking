"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, AlertTriangle, Shuffle } from "lucide-react";
import { useLearning } from "./learning-provider";
import { useLocale } from "./locale";
import { Badge, Button, Modal, EmptyState } from "./ui";
import { useCatalog } from "./catalog-provider";
import { useWritingSession } from "./writing-session";
import { WritingRoom } from "./writing-room";
import { countWords, formatTime, submittedDraft } from "@/domain/models";
import { EXAM_MINUTES, PRACTICE_MINUTES, type SessionView, type StartInput, type SubmissionView } from "@/domain/writing";
import { draftBackup, localRevision, pendingSubmit } from "@/services/writing-storage";
import { WritingApiError, createSession, fetchOpenSession, requestRandomPrompt, sendSubmission, updateSession } from "@/services/writing-api";

interface Pending { promptId: string; essay?: string; revisionOf?: string }

export function Workspace() {
  const { state, dispatch, ready } = useLearning();
  const { userId, session, setSession } = useWritingSession();
  const { t } = useLocale();
  const { getPrompt, prompts } = useCatalog();
  const router = useRouter();
  const search = useSearchParams();
  const requested = search.get("prompt");
  const revision = search.get("revision");
  const repeated = search.get("repeated") === "1";
  const requestKey = `${requested ?? ""}:${revision ?? ""}`;
  const initialized = useRef("");
  const [load, setLoad] = useState<"loading" | "ready" | "failed">("loading");
  const [attempt, setAttempt] = useState(0);
  const [pending, setPending] = useState<Pending | null>(null);
  const [mode, setMode] = useState<StartInput["mode"]>("practice");
  const [minutes, setMinutes] = useState<StartInput["minutes"]>(40);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [restoreOpen, setRestoreOpen] = useState(false);
  const draft = state.draft;
  const grading = !!draft?.submittedAt;
  const waiting = state.archivedDrafts.filter((item) => item.submittedAt);
  const offlineMessage = t("Không kết nối được máy chủ. Hãy thử lại.", "Could not reach the server. Please try again.");

  /** Chuyển bài đã nộp sang bước chấm. */
  const accept = useCallback((submission: SubmissionView, sessionId: string) => {
    const original = submission.revisionOf ?? localRevision.read(userId, sessionId) ?? undefined;
    if (!dispatch({ type: "draft/start", draft: submittedDraft(submission, original) })) {
      setError("Bài đã nộp vào tài khoản nhưng trình duyệt chưa lưu được để chấm. Hãy giải phóng bộ nhớ trình duyệt rồi tải lại trang.");
      return false;
    }
    pendingSubmit.write(userId, null);
    localRevision.write(userId, sessionId, null);
    setSession(null);
    return true;
  }, [userId, dispatch, setSession]);

  useEffect(() => {
    if (grading) router.replace("/workspace/grading");
  }, [grading, router]);

  // Đọc phiên từ máy chủ mỗi lần mở phòng viết; gửi lại bài đang nộp dở nếu có.
  const loading = useRef(false);
  useEffect(() => {
    if (!ready || loading.current) return;
    loading.current = true;
    void (async () => {
      try {
        const unsent = pendingSubmit.read(userId);
        if (unsent) {
          try {
            const submission = await sendSubmission(unsent.sessionId, {
              content: unsent.content, baseVersion: unsent.baseVersion, idempotencyKey: `submit-${unsent.sessionId}`,
            });
            draftBackup(userId, unsent.sessionId).clear();
            if (accept(submission, unsent.sessionId)) return setLoad("ready");
          } catch (problem) {
            if (!(problem instanceof WritingApiError) || problem.status >= 500) throw problem;
            pendingSubmit.write(userId, null);
          }
        }
        const open = await fetchOpenSession();
        setSession(open);
        if (open && open.status !== "expired" && !requested) setRestoreOpen(true);
        setLoad("ready");
      } catch {
        setLoad("failed");
      } finally {
        loading.current = false;
      }
    })();
    // Chỉ chạy khi vào trang hoặc khi bấm thử lại.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, attempt]);

  useEffect(() => {
    if (load !== "ready" || initialized.current === requestKey) return;
    initialized.current = requestKey;
    setError("");
    if (!requested || !getPrompt(requested)?.available) return setPending(null);
    const original = revision ? state.submissions.find((s) => s.id === revision) : undefined;
    const current = session && session.promptCode === requested && (!original || session.revisionOf === original.id);
    setPending(current ? null : { promptId: requested, essay: original?.essay, revisionOf: original?.id });
  }, [load, requestKey, requested, revision, session, state.submissions, getPrompt]);

  async function start() {
    if (!pending) return;
    setBusy(true);
    setError("");
    try {
      const created = await createSession({
        promptCode: pending.promptId,
        mode,
        minutes: mode === "exam" ? EXAM_MINUTES : minutes,
        initialContent: pending.essay,
        revisionOf: pending.revisionOf,
        replaceSessionId: session?.id,
      });
      if (session) draftBackup(userId, session.id).clear();
      if (pending.revisionOf) localRevision.write(userId, created.id, pending.revisionOf);
      setSession(created);
      setPending(null);
      setRestoreOpen(false);
      router.replace("/workspace");
    } catch (problem) {
      // Có phiên mở từ thiết bị khác: hiện phiên đó để học viên chọn lại.
      if (problem instanceof WritingApiError && problem.session) setSession(problem.session);
      setError(problem instanceof WritingApiError ? problem.message : offlineMessage);
    } finally {
      setBusy(false);
    }
  }
  async function otherPrompt() {
    if (!pending) return;
    setBusy(true);
    setError("");
    try {
      const picked = await requestRandomPrompt(prompts.map((p) => p.id).filter((id) => id !== pending.promptId));
      router.replace(`/workspace?prompt=${picked.code}${picked.repeated ? "&repeated=1" : ""}`);
    } catch (problem) {
      setError(problem instanceof WritingApiError ? problem.message : offlineMessage);
    } finally {
      setBusy(false);
    }
  }
  async function abandonOpen() {
    if (!session) return;
    setBusy(true);
    setError("");
    try {
      await updateSession(session.id, "abandon");
      draftBackup(userId, session.id).clear();
      setSession(null);
      setRestoreOpen(false);
      router.push("/library");
    } catch (problem) {
      setError(problem instanceof WritingApiError ? problem.message : offlineMessage);
    } finally {
      setBusy(false);
    }
  }
  const left = useCallback(() => {
    setSession(null);
    router.push("/library");
  }, [setSession, router]);
  const replaced = useCallback((latest: SessionView | null) => {
    setSession(latest);
    setError(t("Bài này đã được nộp hoặc bỏ ở thiết bị khác.", "This essay was submitted or abandoned on another device."));
  }, [setSession, t]);

  if (load === "failed")
    return (
      <div className="container page-body">
        <div className="panel p-6">
          <p className="inline-warning" role="alert">{t("Chưa mở được phòng viết vì không kết nối được máy chủ.", "The writing room could not reach the server.")}</p>
          <Button className="mt-4" onClick={() => { setLoad("loading"); setAttempt((value) => value + 1); }}>{t("Thử lại", "Retry")}</Button>
        </div>
      </div>
    );
  if (!ready || load === "loading" || grading)
    return <div className="container loading-screen" role="status">{t("Đang mở phiên viết…", "Opening your writing session…")}</div>;

  const prompt = session ? getPrompt(session.promptCode) : undefined;
  const pendingPrompt = pending ? getPrompt(pending.promptId) : undefined;
  const openWords = countWords(session ? draftBackup(userId, session.id).read()?.content ?? session.content : "");
  return (
    <>
      {session && prompt ? (
        <WritingRoom
          key={session.id}
          session={session}
          prompt={prompt}
          onSubmitted={(submission) => accept(submission, session.id)}
          onLeft={left}
          onReplaced={replaced}
        />
      ) : !pending && (
        <div className="container page-body">
          <div className="panel">
            <EmptyState
              title={requested && !getPrompt(requested)?.available
                ? t("Đề này không có trong thư viện", "This prompt is not in the library")
                : t("Một trang giấy mới đang chờ bạn", "A blank page is waiting for you")}
              description={t("Chọn một đề trong thư viện để mở phòng viết. Bản nháp được tự lưu vào tài khoản của bạn.", "Choose a prompt to open the writing room. Drafts are saved to your account automatically.")}
              href="/library"
              label={t("Khám phá thư viện đề", "Browse the prompt library")}
            />
          </div>
          {waiting.length > 0 && <section className="panel p-6 mt-5"><h2>{t("Bài đã nộp chờ chấm", "Submitted essays awaiting grading")}</h2>{waiting.map((saved) => <div key={saved.id} className="flex items-center justify-between flex-wrap gap-3 mt-4"><span>{getPrompt(saved.promptId)?.title ?? saved.promptId} · {countWords(saved.essay)} {t("từ", "words")}</span><Button variant="secondary" onClick={() => dispatch({ type: "draft/restore", id: saved.id })}>{t("Chấm bài", "Grade essay")}</Button></div>)}</section>}
        </div>
      )}
      {error && !pending && !restoreOpen && <p className="container inline-warning" role="alert">{error}</p>}
      <Modal open={restoreOpen && !pending && !!session} onClose={() => setRestoreOpen(false)} title={t("Tiếp tục bài đang viết?", "Continue your draft?")}>
        <p>{prompt?.title} · {openWords} {t("từ", "words")} · {formatTime(session?.remainingSeconds ?? 0)} {t("còn lại", "remaining")}</p>
        <p className="muted mt-3">{t("Bản nháp được lưu trong tài khoản, bạn có thể viết tiếp trên thiết bị khác.", "The draft is saved to your account, so you can continue on another device.")}</p>
        {error && <p role="alert" className="inline-warning mt-4">{error}</p>}
        <div className="flex justify-end flex-wrap gap-3 mt-6">
          <Button variant="secondary" disabled={busy} onClick={abandonOpen}>{t("Bỏ phiên", "Abandon session")}</Button>
          <Button onClick={() => setRestoreOpen(false)}>{t("Tiếp tục viết", "Continue writing")}</Button>
        </div>
      </Modal>
      <Modal
        open={!!pending}
        onClose={() => {
          setPending(null);
          router.replace(session ? "/workspace" : "/library");
        }}
        title={pending?.revisionOf ? t("Tự viết lại, theo cách của bạn", "Revise in your own words") : t("Sẵn sàng cho một bài viết mới?", "Ready for a new essay?")}
      >
        {session && (
          <div className="inline-warning mb-5">
            <AlertTriangle size={18} />
            <div>
              <p>{t(
                `Bạn đang có một bài viết dở (${prompt?.title ?? session.promptCode}, ${openWords} từ). Bắt đầu bài mới sẽ bỏ phiên đó; bản nháp vẫn được lưu nhưng không mở lại được.`,
                `You have an unfinished essay (${prompt?.title ?? session.promptCode}, ${openWords} words). Starting a new one abandons it; the draft is kept but cannot be reopened.`,
              )}</p>
              <Button variant="secondary" className="mt-3" onClick={() => { setPending(null); router.replace("/workspace"); }}>{t("Tiếp tục bài đang viết", "Continue the current essay")}</Button>
            </div>
          </div>
        )}
        {repeated && <p className="notice mb-4" role="status">{t("Bạn vừa gặp hết các đề phù hợp, đây là đề lâu nhất bạn chưa gặp lại.", "You have seen all matching prompts recently; this is the one you saw longest ago.")}</p>}
        <Badge tone="green">{pendingPrompt?.topic ?? "Task 2"}</Badge>
        <h3 className="mt-3">{pendingPrompt?.title}</h3>
        <p className="muted mt-2" lang="en">{pendingPrompt?.text}</p>
        {!pending?.revisionOf && prompts.length > 1 && <Button variant="ghost" className="mt-2 mb-3" disabled={busy} onClick={otherPrompt}><Shuffle size={15} /> {t("Đề khác", "Another prompt")}</Button>}
        <fieldset className="mt-3">
          <legend className="field-label">{t("Bạn muốn luyện theo cách nào?", "How would you like to practise?")}</legend>
          <div className="mode-options">
            <label className={mode === "practice" ? "selected" : ""}>
              <input type="radio" name="mode" value="practice" checked={mode === "practice"} onChange={() => setMode("practice")} />
              <strong>{t("Tự luyện", "Practice")}</strong>
              <span>{t("Có thể tạm dừng, tự chọn thời gian.", "Pause and choose your own duration.")}</span>
            </label>
            <label className={mode === "exam" ? "selected" : ""}>
              <input type="radio" name="mode" value="exam" checked={mode === "exam"} onChange={() => setMode("exam")} />
              <strong>{t("Thi thử", "Mock test")}</strong>
              <span>{t("40 phút, không tạm dừng.", "40 minutes, no pause.")}</span>
            </label>
          </div>
        </fieldset>
        {mode === "practice" && (
          <div className="mt-4">
            <label htmlFor="duration" className="field-label">{t("Thời lượng", "Duration")}</label>
            <select id="duration" className="input" value={minutes} onChange={(e) => setMinutes(Number(e.target.value) as StartInput["minutes"])}>
              {PRACTICE_MINUTES.map((m) => <option key={m} value={m}>{m} {t("phút", "minutes")}</option>)}
            </select>
          </div>
        )}
        <p className="muted text-sm my-5">{t("Đồng hồ bắt đầu chạy ngay khi bạn bấm Bắt đầu viết.", "The timer starts as soon as you choose Start writing.")}</p>
        <Button onClick={start} className="w-full" disabled={busy}>
          {session ? t("Bỏ bài cũ và bắt đầu bài mới", "Abandon the old essay and start") : t("Bắt đầu viết", "Start writing")} <ArrowRight size={16} />
        </Button>
        {error && <p role="alert" className="inline-warning mt-4">{error}</p>}
      </Modal>
    </>
  );
}
