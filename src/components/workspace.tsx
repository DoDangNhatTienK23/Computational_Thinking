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
import { useLocale } from "./locale";
import { Badge, Button, Modal, EmptyState } from "./ui";
import { useCatalog } from "./catalog-provider";
import {
  newDraft,
  remainingTime,
  elapsedTime,
  countWords,
  paragraphs,
  formatTime,
  type Draft,
} from "@/domain/models";

export function Workspace() {
  const { state, dispatch, updateDraft, storageError, ready } = useLearning();
  const { t, language } = useLocale();
  const { getPrompt } = useCatalog();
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
  const [error, setError] = useState("");
  const [restoreOpen, setRestoreOpen] = useState(false);
  const restoreChecked = useRef(false);
  const expiryHandled = useRef("");
  const draft = state.draft;
  const prompt = draft ? getPrompt(draft.promptId) : null;
  const remaining = draft ? remainingTime(draft, now) : 0;
  const expired = !!draft && !draft.submittedAt && remaining === 0;
  const words = countWords(draft?.essay ?? "");
  useEffect(() => {
    if (draft?.submittedAt) router.replace("/workspace/grading");
  }, [draft?.submittedAt, router]);
  useEffect(() => {
    if (!ready || restoreChecked.current) return;
    restoreChecked.current = true;
    if (draft && !requested && !expired) setRestoreOpen(true);
  }, [draft, requested, expired, ready]);
  useEffect(() => {
    if (expired && draft && expiryHandled.current !== draft.id) {
      expiryHandled.current = draft.id;
      setRestoreOpen(false);
      setSubmitOpen(true);
    }
  }, [expired, draft]);
  useEffect(() => {
    if (!ready || initialized.current === requestKey) return;
    initialized.current = requestKey;
    if (!requested || !getPrompt(requested)?.available) return;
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
  }, [requestKey, requested, revision, draft, state.submissions, ready, getPrompt]);
  useEffect(() => {
    if (!draft?.deadlineAt) return;
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    const visibility = () => setNow(Date.now());
    document.addEventListener("visibilitychange", visibility);
    return () => {
      clearInterval(tick);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [draft?.deadlineAt]);
  const activeExam =
    draft?.mode === "exam" && draft.deadlineAt !== null && !expired;
  useEffect(() => {
    const before = (e: BeforeUnloadEvent) => {
      if (storageError) {
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", before);
    return () => window.removeEventListener("beforeunload", before);
  }, [storageError]);
  function startDraft() {
    if (!pending) return;
    const saved = dispatch({
      type: "draft/start",
      draft: newDraft(
        pending.promptId,
        mode,
        mode === "exam" ? 40 : minutes,
        pending.essay,
        pending.revisionOf,
      ),
    });
    if (!saved) {
      setError(t("Chưa lưu được phiên mới. Giữ trang này và xuất bản sao dữ liệu trước khi tiếp tục.", "The new session could not be saved. Keep this page open and export a backup before continuing."));
      return;
    }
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
  function submit() {
    if (!draft || words < 10) return;
    if (!dispatch({ type: "draft/submit", id: draft.id, now: Date.now() })) {
      setError(t("Chưa lưu được bài nộp. Hãy giữ trang này mở và thử lại.", "The submission could not be saved. Keep this page open and try again."));
      return;
    }
  }
  if (!ready || draft?.submittedAt)
    return <div className="container loading-screen" role="status">{t("Đang mở phiên viết…", "Opening your writing session…")}</div>;
  if (!draft && !pending)
    return (
      <div className="container page-body">
        <div className="panel">
          <EmptyState
            title={
              requested && !getPrompt(requested)?.available
                ? t("Đề này không có trong thư viện", "This prompt is not in the library")
                : t("Một trang giấy mới đang chờ bạn", "A blank page is waiting for you")
            }
            description={t("Chọn một đề trong thư viện để mở phòng viết. Bản nháp sẽ được lưu tự động trên trình duyệt này.", "Choose a prompt to open the writing room. Drafts are automatically saved in this browser.")}
            href="/library"
            label={t("Khám phá thư viện đề", "Browse the prompt library")}
          />
        </div>
        {state.archivedDrafts.length > 0 && <section className="panel p-6 mt-5"><h2>{t("Bản nháp đã giữ lại", "Archived drafts")}</h2><p className="muted mt-2">{t("Bỏ phiên không xóa nội dung. Đồng hồ thi thử vẫn tính theo thời hạn cũ.", "Leaving a session does not delete its text. Mock-test deadlines remain unchanged.")}</p>{state.archivedDrafts.map((saved) => <div key={saved.id} className="flex items-center justify-between flex-wrap gap-3 mt-4"><span>{getPrompt(saved.promptId)?.title ?? saved.promptId} · {countWords(saved.essay)} {t("từ", "words")}</span><Button variant="secondary" disabled={!getPrompt(saved.promptId)} onClick={() => { if (dispatch({ type: "draft/restore", id: saved.id })) { expiryHandled.current = ""; setNow(Date.now()); } }}>{t("Khôi phục bản nháp", "Restore draft")}</Button></div>)}</section>}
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
                aria-label={t("Về thư viện", "Back to library")}
              >
                <ArrowLeft size={19} />
              </Link>
              <div>
                <span className="eyebrow">{t("PHÒNG VIẾT CỦA BẠN", "YOUR WRITING ROOM")}</span>
                <h1>{prompt.title}</h1>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone={draft.mode === "exam" ? "amber" : "green"}>
                {draft.mode === "exam" ? t("Thi thử · 40 phút", "Mock test · 40 minutes") : t("Tự luyện", "Practice")}
              </Badge>
              <Button
                onClick={() => setSubmitOpen(true)}
                disabled={words < 10}
              >
                <Send size={15} /> {expired ? t("Nộp bài", "Submit essay") : t("Nộp bài sớm", "Submit early")}
              </Button>
              <button
                className="icon-button"
                onClick={exportEssay}
                aria-label={t("Tải bản nháp", "Download draft")}
              >
                <Download size={18} />
              </button>
              <button
                className="icon-button"
                onClick={() => setFocused((v) => !v)}
                aria-label={
                  focused ? t("Thoát chế độ tập trung", "Exit focus mode") : t("Chế độ tập trung", "Focus mode")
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
                {t("Đề bài", "Prompt")}
              </button>
              <button
                className={mobileTab === "editor" ? "selected" : ""}
                onClick={() => setMobileTab("editor")}
              >
                {t("Bài viết", "Essay")}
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
                        {expired ? t("ĐÃ HẾT GIỜ", "TIME IS UP") : t("THỜI GIAN CÒN LẠI", "TIME REMAINING")}
                      </span>
                      <Clock3 size={17} />
                    </div>
                    <div
                      className={`timer-digits ${remaining <= 300 ? "amber-text" : ""}`}
                      role="timer"
                      aria-label={t("Thời gian còn lại", "Time remaining")}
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
                          ? t("Đang thi · Không tạm dừng", "Test running · No pause")
                          : draft.deadlineAt
                            ? t("Tạm dừng", "Pause")
                            : t("Bắt đầu đồng hồ", "Start timer")}
                      </Button>
                    ) : draft.mode === "practice" ? (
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
                        <RotateCcw size={15} /> {t("Luyện thêm 10 phút", "Practise for 10 more minutes")}
                      </Button>
                    ) : <Button className="w-full" onClick={() => setSubmitOpen(true)}>{t("Xác nhận nộp bài", "Confirm submission")}</Button>}
                    <p>
                      {draft.mode === "exam"
                        ? t("Đồng hồ thi thử tiếp tục chạy khi rời trang. Bắt đầu rồi sẽ không thể tạm dừng.", "The mock-test timer keeps running when you leave. It cannot be paused once started.")
                        : t("Tự luyện theo nhịp của bạn. Bạn có thể tạm dừng đồng hồ.", "Practise at your own pace. You may pause the timer.")}
                      {" "}{t("Bạn có thể nộp bài trước khi hết giờ.", "You can submit before time is up.")}
                    </p>
                  </div>
                  <div className="notice">
                    <ShieldCheck size={17} />
                    <p>
                      {draft.mode === "exam"
                        ? t("Trong khi thi thử, không có gợi ý sửa bài. Hãy thể hiện khả năng của riêng bạn.", "No writing hints are provided during a mock test. Show your own ability.")
                        : t("Bài viết là của bạn. Bản POC không tự sửa hay viết thay nội dung.", "The writing is yours. This POC does not rewrite or write essays for you.")}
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
                      ? t("Bản tự sửa của bạn", "Your revision")
                      : t("Bài viết của bạn", "Your essay")}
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
                      ? t("Chưa lưu trên thiết bị", "Not saved on this device")
                      : t(`Đã lưu lúc ${new Date(draft.updatedAt).toLocaleTimeString(language === "en" ? "en-GB" : "vi-VN")}`, `Saved at ${new Date(draft.updatedAt).toLocaleTimeString("en-GB")}`)}
                  </span>
                </div>
                <div className="editor-page">
                  <span className="editor-page-label">
                    YOUR WORDS. YOUR PERSPECTIVE.
                  </span>
                  <textarea
                    lang="en"
                    aria-label={t("Nội dung bài viết tiếng Anh", "English essay text")}
                    placeholder={
                      draft.mode === "exam" && draft.deadlineAt === null
                        ? "Start the timer to begin your timed essay…"
                        : "Start with your perspective. Let your ideas take shape here…"
                    }
                    className="essay-editor essay-font"
                    value={draft.essay}
                    readOnly={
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
                    <Clock3 size={16} /> {t("Đã hết giờ. Nội dung đã khóa; xác nhận nộp hoặc giữ bản nháp và rời phiên.", "Time is up. Your writing is locked; submit it or keep the draft and leave the session.")}
                  </div>
                )}
                <div className="editor-footer">
                  <div className="flex items-center flex-wrap gap-4">
                    <span className={words >= 250 ? "green-text" : "muted"}>
                      <strong>{words}</strong> / 250 {t("từ", "words")}
                    </span>
                    <span className="muted">
                      {paragraphs(draft.essay).length} {t("đoạn", "paragraphs")}
                    </span>
                    <span className="muted text-xs">
                      {t("Ctrl / ⌘ + Z để hoàn tác", "Ctrl / ⌘ + Z to undo")}
                    </span>
                  </div>
                  <Button
                    onClick={() => setSubmitOpen(true)}
                    disabled={!expired && words < 10}
                  >
                    <Send size={15} /> {t("Nộp bài", "Submit essay")}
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
        open={restoreOpen}
        onClose={() => setRestoreOpen(false)}
        title={t("Tiếp tục bài đang viết?", "Continue your draft?")}
      >
        <p>{prompt?.title} · {words} {t("từ", "words")} · {formatTime(remaining)} {t("còn lại", "remaining")}</p>
        <p className="muted mt-3">{t("Bản nháp được khôi phục trên trình duyệt này. Chưa có đồng bộ giữa các thiết bị.", "This draft was restored from this browser. Cross-device sync is not available yet.")}</p>
        <div className="flex justify-end flex-wrap gap-3 mt-6"><Button variant="secondary" onClick={() => { if (dispatch({ type: "draft/archive" })) { setRestoreOpen(false); router.push("/library"); } }}>{t("Bỏ phiên, giữ bản nháp", "Leave session and keep draft")}</Button><Button onClick={() => setRestoreOpen(false)}>{t("Tiếp tục viết", "Continue writing")}</Button></div>
      </Modal>
      <Modal
        open={!!pending}
        onClose={() => {
          setPending(null);
          if (!draft) router.replace("/library");
          else router.replace("/workspace");
        }}
        title={
          pending?.revisionOf
            ? t("Tự viết lại, theo cách của bạn", "Revise in your own words")
            : t("Sẵn sàng cho một bài viết mới?", "Ready for a new essay?")
        }
      >
        {draft && (
          <div className="inline-warning mb-5">
            <AlertTriangle size={18} />
            <p>
              {t(`Bạn có một bản nháp (${countWords(draft.essay)} từ). Bắt đầu sẽ giữ lại bản nháp cũ; bạn có thể khôi phục khi không có phiên đang viết.`, `You have a draft (${countWords(draft.essay)} words). Starting a new session archives the old draft so you can restore it later.`)}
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
          <legend className="field-label">{t("Bạn muốn luyện theo cách nào?", "How would you like to practise?")}</legend>
          <div className="mode-options">
            <label className={mode === "practice" ? "selected" : ""}>
              <input
                type="radio"
                name="mode"
                value="practice"
                checked={mode === "practice"}
                onChange={() => setMode("practice")}
              />
              <strong>{t("Tự luyện", "Practice")}</strong>
              <span>{t("Có thể tạm dừng, tự chọn thời gian.", "Pause and choose your own duration.")}</span>
            </label>
            <label className={mode === "exam" ? "selected" : ""}>
              <input
                type="radio"
                name="mode"
                value="exam"
                checked={mode === "exam"}
                onChange={() => setMode("exam")}
              />
              <strong>{t("Thi thử", "Mock test")}</strong>
              <span>{t("40 phút, không tạm dừng khi bắt đầu.", "40 minutes, no pause once started.")}</span>
            </label>
          </div>
        </fieldset>
        {mode === "practice" && (
          <div className="mt-4">
            <label htmlFor="duration" className="field-label">
              {t("Thời lượng", "Duration")}
            </label>
            <select
              id="duration"
              className="input"
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value))}
            >
              {[20, 40, 60].map((m) => (
                <option key={m} value={m}>
                  {m} {t("phút", "minutes")}
                </option>
              ))}
            </select>
          </div>
        )}
        <p className="muted text-sm my-5">
          {t("Bạn chủ động bắt đầu đồng hồ sau khi mở đề. Dữ liệu được lưu trong trình duyệt này.", "Start the timer when you are ready. Your writing is stored in this browser.")}
        </p>
        <Button onClick={startDraft} className="w-full">
          {t("Mở trang viết", "Open writing room")} <ArrowRight size={16} />
        </Button>
        {error && <p role="alert" className="inline-warning mt-4">{error}</p>}
      </Modal>
      <Modal
        open={submitOpen}
        onClose={() => setSubmitOpen(false)}
        title={expired ? t("Hết giờ · Xác nhận nộp bài", "Time is up · Confirm submission") : t("Lưu bài & xem điều cần luyện", "Save your essay and review feedback")}
      >
        <div className="submit-summary">
          <FileText size={25} />
          <strong>{words} {t("từ", "words")}</strong>
          <span>
            {paragraphs(draft?.essay ?? "").length} {t("đoạn", "paragraphs")} ·{" "}
            {draft ? Math.ceil(elapsedTime(draft) / 60) : 0} {t("phút đã dùng", "minutes used")}
          </span>
        </div>
        {words < 250 && (
          <div className="inline-warning mb-4">
            <AlertTriangle size={17} />
            <p>
              {expired ? t("Bài viết dưới 250 từ. Thời gian đã hết; bạn có thể nộp bản hiện tại hoặc giữ lại bản nháp.", "Your essay is below 250 words. Time is up; submit this version or keep your draft.") : t("Bài viết đang dưới 250 từ. Bạn vẫn có thể lưu và luyện tiếp, hoặc quay lại để phát triển thêm ý.", "Your essay is below 250 words. Submit it for practice or keep writing to develop your ideas.")}
            </p>
          </div>
        )}
        <p className="muted">
          {t("Đồng hồ sẽ dừng ngay khi bạn xác nhận nộp.", "The timer stops as soon as you confirm.")}{" "}
          {t("Bài nộp được giữ thành một phiên bản riêng. Báo cáo hiển thị rõ nguồn phản hồi; nếu dùng AI, điểm và nhận xét chỉ mang tính thử nghiệm và có thể sai.", "Your submission is saved as a separate snapshot. The report identifies its feedback source. AI scores and comments are experimental and may be wrong.")}
        </p>
        {expired && words < 10 && <p role="alert" className="inline-warning mt-4">{t("Bài có dưới 10 từ nên chưa đủ nội dung kiểm tra. Bạn có thể tải bản nháp hoặc giữ lại và chọn đề khác.", "Fewer than 10 words are not enough for a basic check. Download your draft or keep it and choose another prompt.")}</p>}
        {error && (
          <p className="inline-warning mt-4" role="alert">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-3 mt-6">
          {expired ? <Button variant="secondary" onClick={() => { if (dispatch({ type: "draft/archive" })) { setSubmitOpen(false); router.push("/library"); } }}>{t("Giữ nháp và rời phiên", "Keep draft and leave")}</Button> : <Button
            variant="secondary"
            onClick={() => setSubmitOpen(false)}
          >
            {t("Viết tiếp", "Keep writing")}
          </Button>}
          <Button disabled={words < 10} onClick={submit}>
            {t("Xác nhận nộp bài", "Confirm submission")}
            <ArrowRight size={16} />
          </Button>
        </div>
      </Modal>
    </div>
  );
}
