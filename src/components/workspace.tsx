"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Play,
  Pause,
  Clock3,
  Check,
  FileText,
  Send,
  ShieldCheck,
  Maximize2,
  Minimize2,
  AlertTriangle,
  RotateCcw,
  Download,
  BookOpen,
} from "lucide-react";
import { useLearning } from "./learning-provider";
import { Badge, Button, Modal, EmptyState } from "./ui";
import { getPrompt } from "@/data/prompts";
import { httpEvaluator } from "@/services/http-evaluator";
import {
  newDraft,
  remainingTime,
  elapsedTime,
  countWords,
  paragraphs,
  formatTime,
  type Draft,
  type Submission,
} from "@/domain/models";

export function Workspace() {
  const { state, dispatch, updateDraft, storageError } = useLearning();
  const router = useRouter();
  const search = useSearchParams();
  const requested = search.get("prompt");
  const revision = search.get("revision");
  const requestKey = `${requested ?? ""}:${revision ?? ""}`;
  const initialized = useRef("");
  const [pending, setPending] = useState<{
    promptId: string;
    essay?: string;
    revisionOf?: string;
  } | null>(null);
  const [mode, setMode] = useState<Draft["mode"]>("practice");
  const [minutes, setMinutes] = useState(40);
  const [now, setNow] = useState(() => Date.now());
  const [focused, setFocused] = useState(false);
  const [mobileTab, setMobileTab] = useState("editor");
  const [submitOpen, setSubmitOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submitLock = useRef(false);
  const [error, setError] = useState("");
  const draft = state.draft;
  const prompt = draft ? getPrompt(draft.promptId) : null;
  const remaining = draft ? remainingTime(draft, now) : 0;
  const expired = !!draft && remaining === 0;
  const words = countWords(draft?.essay ?? "");
  useEffect(() => {
    if (initialized.current === requestKey) return;
    initialized.current = requestKey;
    if (!requested || !getPrompt(requested)) return;
    const original = revision
      ? state.submissions.find((s) => s.id === revision)
      : undefined;
    if (
      !draft ||
      draft.promptId !== requested ||
      (original && draft.revisionOf !== original.id)
    )
      setPending({
        promptId: requested,
        essay: original?.essay,
        revisionOf: original?.id,
      });
  }, [requestKey, requested, revision, draft, state.submissions]);
  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    const visibility = () => setNow(Date.now());
    document.addEventListener("visibilitychange", visibility);
    return () => {
      clearInterval(tick);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);
  const activeExam =
    draft?.mode === "exam" && draft.deadlineAt !== null && !expired;
  useEffect(() => {
    const before = (e: BeforeUnloadEvent) => {
      if (submitting || storageError) {
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", before);
    return () => window.removeEventListener("beforeunload", before);
  }, [submitting, storageError]);
  function startDraft() {
    if (!pending) return;
    dispatch({
      type: "draft/start",
      draft: newDraft(
        pending.promptId,
        mode,
        mode === "exam" ? 40 : minutes,
        pending.essay,
        pending.revisionOf,
      ),
    });
    setPending(null);
    setError("");
    router.replace("/workspace");
  }
  function exportEssay() {
    if (!draft) return;
    const blob = new Blob(
      [`${prompt?.text}\n${prompt?.instruction}\n\n${draft.essay}`],
      { type: "text/plain;charset=utf-8" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bandcraft-${draft.promptId}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }
  async function submit() {
    if (!draft || submitLock.current) return;
    submitLock.current = true;
    setSubmitting(true);
    setError("");
    // Freeze the submitted text; the exam clock continues on connection failures.
    const snapshot = { ...draft };
    const elapsedSeconds = elapsedTime(snapshot);
    try {
      const evaluation = await httpEvaluator.evaluate(
        snapshot.essay,
        snapshot.promptId,
      );
      const submission: Submission = {
        id: crypto.randomUUID(),
        promptId: snapshot.promptId,
        essay: snapshot.essay,
        createdAt: new Date().toISOString(),
        elapsedSeconds,
        mode: snapshot.mode,
        evaluation,
        revisionOf: snapshot.revisionOf,
        isDemo: false,
      };
      const saved = dispatch({ type: "submission/record", submission, snapshot });
      if (!saved)
        throw new Error(
          "Chưa lưu được bài nộp. Bản nháp vẫn được giữ; hãy xuất bản sao hoặc thử lại.",
        );
      router.push(`/reports/${submission.id}`);
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Có lỗi kết nối. Bản nháp vẫn được giữ.",
      );
      setSubmitting(false);
      submitLock.current = false;
    }
  }
  if (!draft && !pending)
    return (
      <div className="container page-body">
        <div className="panel">
          <EmptyState
            title={
              requested && !getPrompt(requested)
                ? "Đề này không có trong thư viện"
                : "Một trang giấy mới đang chờ bạn"
            }
            description="Chọn một đề trong thư viện để mở phòng viết. Bản nháp sẽ được lưu tự động trên trình duyệt này."
            href="/library"
            label="Khám phá thư viện đề"
          />
        </div>
      </div>
    );
  return (
    <div className={`workspace-page ${focused ? "focus-mode" : ""}`}>
      {draft && prompt && (
        <>
          <div className="container workspace-topbar">
            <div className="flex items-center gap-3">
              <Link
                href="/library"
                className="icon-button"
                aria-label="Về thư viện"
              >
                <ArrowLeft size={19} />
              </Link>
              <div>
                <span className="eyebrow">PHÒNG VIẾT CỦA BẠN</span>
                <h1>{prompt.title}</h1>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone={draft.mode === "exam" ? "amber" : "green"}>
                {draft.mode === "exam" ? "Thi thử · 40 phút" : "Tự luyện"}
              </Badge>
              <button
                className="icon-button"
                onClick={exportEssay}
                aria-label="Tải bản nháp"
              >
                <Download size={18} />
              </button>
              <button
                className="icon-button"
                onClick={() => setFocused((v) => !v)}
                aria-label={
                  focused ? "Thoát chế độ tập trung" : "Chế độ tập trung"
                }
              >
                {focused ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
              </button>
            </div>
          </div>
          <div className="container">
            <div className="workspace-mobile-tabs segmented">
              <button
                className={mobileTab === "prompt" ? "selected" : ""}
                onClick={() => setMobileTab("prompt")}
              >
                Đề bài
              </button>
              <button
                className={mobileTab === "editor" ? "selected" : ""}
                onClick={() => setMobileTab("editor")}
              >
                Bài viết
              </button>
            </div>
            <div className="workspace-grid">
              <aside
                className={`prompt-pane ${mobileTab === "prompt" ? "mobile-visible" : ""}`}
              >
                <div className="pane-label">
                  <BookOpen size={15} /> YOUR TASK <Badge>{prompt.type}</Badge>
                </div>
                <div className="prompt-pane-body">
                  <Badge tone="green">{prompt.topic}</Badge>
                  <p className="exam-prompt essay-font" lang="en">
                    {prompt.text}
                  </p>
                  <p className="exam-instruction" lang="en">
                    {prompt.instruction}
                  </p>
                  <div className="prompt-rules" lang="en">
                    <p>
                      Give reasons for your answer and include any relevant
                      examples from your own knowledge or experience.
                    </p>
                    <strong>Write at least 250 words.</strong>
                  </div>
                  <div className="timer-card">
                    <div className="flex items-center justify-between">
                      <span className="micro-label">
                        {expired ? "ĐÃ HẾT GIỜ" : "THỜI GIAN CÒN LẠI"}
                      </span>
                      <Clock3 size={17} />
                    </div>
                    <div
                      className={`timer-digits ${remaining <= 300 ? "amber-text" : ""}`}
                      role="timer"
                      aria-label="Thời gian còn lại"
                    >
                      {formatTime(remaining)}
                    </div>
                    {!expired ? (
                      <Button
                        variant="secondary"
                        className="w-full"
                        disabled={activeExam}
                        onClick={() => {
                          const timestamp = Date.now();
                          dispatch({
                            type:
                              draft.deadlineAt === null
                                ? "timer/start"
                                : "timer/pause",
                            now: timestamp,
                          });
                          setNow(timestamp);
                        }}
                      >
                        {draft.deadlineAt ? (
                          <Pause size={15} />
                        ) : (
                          <Play size={15} />
                        )}
                        {activeExam
                          ? "Đang thi · Không tạm dừng"
                          : draft.deadlineAt
                            ? "Tạm dừng"
                            : "Bắt đầu đồng hồ"}
                      </Button>
                    ) : (
                      <Button
                        variant="secondary"
                        className="w-full"
                        disabled={draft.durationMinutes >= 120}
                        onClick={() =>
                          dispatch({
                            type: "timer/extend",
                            updatedAt: new Date().toISOString(),
                          })
                        }
                      >
                        <RotateCcw size={15} /> Luyện thêm 10 phút
                      </Button>
                    )}
                    <p>
                      {draft.mode === "exam"
                        ? "Đồng hồ thi thử tiếp tục chạy khi rời trang. Bắt đầu rồi sẽ không thể tạm dừng."
                        : "Tự luyện theo nhịp của bạn. Bạn có thể tạm dừng đồng hồ."}
                    </p>
                  </div>
                  <div className="notice">
                    <ShieldCheck size={17} />
                    <p>
                      {draft.mode === "exam"
                        ? "Trong khi thi thử, không có gợi ý sửa bài. Hãy thể hiện khả năng của riêng bạn."
                        : "Bài viết là của bạn. Bản POC không tự sửa hay viết thay nội dung."}
                    </p>
                  </div>
                  <p className="source-note">
                    {prompt.source} · v{prompt.version}
                  </p>
                </div>
              </aside>
              <section
                className={`editor-pane ${mobileTab === "editor" ? "mobile-visible" : ""}`}
              >
                <div className="editor-toolbar">
                  <span className="flex items-center gap-2">
                    <FileText size={16} />
                    {draft.revisionOf
                      ? "Bản tự sửa của bạn"
                      : "Bài viết của bạn"}
                  </span>
                  <span
                    className={`save-status ${storageError ? "amber-text" : ""}`}
                    role="status"
                  >
                    {storageError ? (
                      <AlertTriangle size={13} />
                    ) : (
                      <Check size={13} />
                    )}
                    {storageError
                      ? "Chưa lưu trên thiết bị"
                      : "Đã lưu trên thiết bị"}
                  </span>
                </div>
                <div className="editor-page">
                  <span className="editor-page-label">
                    YOUR WORDS. YOUR PERSPECTIVE.
                  </span>
                  <textarea
                    lang="en"
                    aria-label="Nội dung bài viết tiếng Anh"
                    placeholder={
                      draft.mode === "exam" && draft.deadlineAt === null
                        ? "Start the timer to begin your timed essay…"
                        : "Start with your perspective. Let your ideas take shape here…"
                    }
                    className="essay-editor essay-font"
                    value={draft.essay}
                    readOnly={
                      submitting ||
                      expired ||
                      (draft.mode === "exam" && draft.deadlineAt === null)
                    }
                    maxLength={40000}
                    spellCheck={draft.mode !== "exam"}
                    autoCorrect={draft.mode === "exam" ? "off" : "on"}
                    autoCapitalize="off"
                    onChange={(e) => updateDraft({ essay: e.target.value })}
                  />
                  <div className="editor-bottom-line" />
                </div>
                {expired && (
                  <div className="inline-warning" role="alert">
                    <Clock3 size={16} /> Đã hết giờ. Nộp bản hiện tại hoặc chọn
                    “Luyện thêm 10 phút” để tiếp tục ở chế độ tự luyện.
                  </div>
                )}
                <div className="editor-footer">
                  <div className="flex items-center flex-wrap gap-4">
                    <span className={words >= 250 ? "green-text" : "muted"}>
                      <strong>{words}</strong> / 250 từ
                    </span>
                    <span className="muted">
                      {paragraphs(draft.essay).length} đoạn
                    </span>
                    <span className="muted text-xs">
                      Ctrl / ⌘ + Z để hoàn tác
                    </span>
                  </div>
                  <Button
                    onClick={() => setSubmitOpen(true)}
                    disabled={submitting || words < 10}
                  >
                    <Send size={15} /> Nộp bài
                  </Button>
                </div>
                <div className="word-progress">
                  <span
                    style={{ width: `${Math.min(100, (words / 250) * 100)}%` }}
                  />
                </div>
              </section>
            </div>
          </div>
        </>
      )}
      <Modal
        open={!!pending}
        onClose={() => {
          setPending(null);
          if (!draft) router.replace("/library");
          else router.replace("/workspace");
        }}
        title={
          pending?.revisionOf
            ? "Tự viết lại, theo cách của bạn"
            : "Sẵn sàng cho một bài viết mới?"
        }
      >
        {draft && (
          <div className="inline-warning mb-5">
            <AlertTriangle size={18} />
            <p>
              Bạn có một bản nháp ({countWords(draft.essay)} từ). Bắt đầu sẽ
              thay thế bản nháp này. Hãy quay lại và tải bản nháp nếu cần giữ.
            </p>
          </div>
        )}
        <Badge tone="green">
          {pending ? getPrompt(pending.promptId)?.topic : "Task 2"}
        </Badge>
        <h3 className="mt-3 mb-5">
          {pending ? getPrompt(pending.promptId)?.title : ""}
        </h3>
        <fieldset>
          <legend className="field-label">Bạn muốn luyện theo cách nào?</legend>
          <div className="mode-options">
            <label className={mode === "practice" ? "selected" : ""}>
              <input
                type="radio"
                name="mode"
                value="practice"
                checked={mode === "practice"}
                onChange={() => setMode("practice")}
              />
              <strong>Tự luyện</strong>
              <span>Có thể tạm dừng, tự chọn thời gian.</span>
            </label>
            <label className={mode === "exam" ? "selected" : ""}>
              <input
                type="radio"
                name="mode"
                value="exam"
                checked={mode === "exam"}
                onChange={() => setMode("exam")}
              />
              <strong>Thi thử</strong>
              <span>40 phút, không tạm dừng khi bắt đầu.</span>
            </label>
          </div>
        </fieldset>
        {mode === "practice" && (
          <div className="mt-4">
            <label htmlFor="duration" className="field-label">
              Thời lượng
            </label>
            <select
              id="duration"
              className="input"
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value))}
            >
              {[20, 40, 60].map((m) => (
                <option key={m} value={m}>
                  {m} phút
                </option>
              ))}
            </select>
          </div>
        )}
        <p className="muted text-sm my-5">
          Bạn chủ động bắt đầu đồng hồ sau khi mở đề. Dữ liệu được lưu trong
          trình duyệt này.
        </p>
        <Button onClick={startDraft} className="w-full">
          Mở trang viết <ArrowRight size={16} />
        </Button>
      </Modal>
      <Modal
        open={submitOpen}
        onClose={() => {
          if (!submitting) setSubmitOpen(false);
        }}
        title="Lưu bài & xem điều cần luyện"
      >
        <div className="submit-summary">
          <FileText size={25} />
          <strong>{words} từ</strong>
          <span>
            {paragraphs(draft?.essay ?? "").length} đoạn ·{" "}
            {draft ? Math.ceil(elapsedTime(draft) / 60) : 0} phút đã dùng
          </span>
        </div>
        {words < 250 && (
          <div className="inline-warning mb-4">
            <AlertTriangle size={17} />
            <p>
              Bài viết đang dưới 250 từ. Bạn vẫn có thể lưu và luyện tiếp, hoặc
              quay lại để phát triển thêm ý.
            </p>
          </div>
        )}
        <p className="muted">
          Bài nộp được giữ thành một phiên bản riêng. Bản POC thực hiện kiểm tra
          cơ bản và gợi ý tự rà soát,{" "}
          <strong>chưa chấm band hoặc gọi AI.</strong>
        </p>
        {error && (
          <p className="inline-warning mt-4" role="alert">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-3 mt-6">
          <Button
            variant="secondary"
            disabled={submitting}
            onClick={() => setSubmitOpen(false)}
          >
            Viết tiếp
          </Button>
          <Button disabled={submitting || words < 10} onClick={submit}>
            {submitting ? "Đang lưu & kiểm tra…" : "Lưu & xem phản hồi"}
            <ArrowRight size={16} />
          </Button>
        </div>
      </Modal>
    </div>
  );
}
