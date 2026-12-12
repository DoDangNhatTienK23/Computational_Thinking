"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
  Download,
  BookOpen,
} from "lucide-react";
import { useLocale } from "./locale";
import { useWritingSession } from "./writing-session";
import { Badge, Button, Modal } from "./ui";
import type { CatalogPrompt } from "@/domain/content";
import { countWords, paragraphs, formatTime } from "@/domain/models";
import { AUTOSAVE_MS, MAX_ESSAY_CHARS, MIN_SUBMIT_WORDS, type SessionView, type SubmissionView } from "@/domain/writing";
import { createDraftSync } from "@/services/draft-sync";
import { draftBackup, pendingSubmit } from "@/services/writing-storage";
import { WritingApiError, fetchOpenSession, sendDraft, sendSubmission, updateSession } from "@/services/writing-api";

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function WritingRoom({ session, prompt, onSubmitted, onLeft, onReplaced }: {
  session: SessionView;
  prompt: CatalogPrompt;
  onSubmitted: (submission: SubmissionView) => void;
  /** Học viên đã bỏ phiên. */
  onLeft: () => void;
  /** Phiên đã được nộp hoặc bỏ ở nơi khác. */
  onReplaced: (latest: SessionView | null) => void;
}) {
  const { userId, receivedAt, refreshSession } = useWritingSession();
  const { t, language } = useLocale();
  const [, setRevision] = useState(0);
  const [sync] = useState(() => createDraftSync(session, {
    send: (content, baseVersion) => sendDraft(session.id, content, baseVersion),
    backup: draftBackup(userId, session.id),
    onChange: () => setRevision((value) => value + 1),
    onSaved: refreshSession,
  }));
  const { content, savedContent, savedAt, status, remote } = sync.state;
  const [now, setNow] = useState(() => Date.now());
  const [focused, setFocused] = useState(false);
  const [mobileTab, setMobileTab] = useState("editor");
  const [submitOpen, setSubmitOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const expiryHandled = useRef(false);

  const running = session.status === "active";
  const remaining = running
    ? Math.max(0, Math.ceil(session.remainingSeconds - Math.max(0, now - receivedAt) / 1000))
    : session.remainingSeconds;
  const expired = session.status === "expired" || remaining === 0;
  const words = countWords(content);
  const exam = session.mode === "exam";
  const dirty = content !== savedContent;
  const offlineMessage = t("Không kết nối được máy chủ. Nội dung vẫn được giữ; hãy thử lại.", "Could not reach the server. Your writing is kept; please try again.");

  /** Đọc lại phiên: đồng hồ lấy từ máy chủ, và phát hiện thay đổi từ thiết bị khác. */
  const refresh = useCallback(async () => {
    try {
      const latest = await fetchOpenSession();
      if (latest?.id !== session.id) return onReplaced(latest);
      sync.receive(latest);
      refreshSession(latest);
    } catch { /* Mất mạng: giữ nguyên màn hình, lần tự lưu sau sẽ báo. */ }
  }, [session.id, sync, refreshSession, onReplaced]);

  useEffect(() => {
    if (!running) return;
    const tick = window.setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(tick);
  }, [running]);
  useEffect(() => {
    const save = () => void sync.flush();
    const timer = window.setInterval(save, AUTOSAVE_MS);
    const visibility = () => {
      setNow(Date.now());
      if (document.visibilityState === "hidden") save();
      else void sync.flush().then(refresh);
    };
    const leaving = (event: BeforeUnloadEvent) => {
      if (sync.state.content === sync.state.savedContent) return;
      save();
      event.preventDefault();
    };
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("beforeunload", leaving);
    window.addEventListener("online", save);
    save(); // bản tạm còn giữ từ lần trước
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("beforeunload", leaving);
      window.removeEventListener("online", save);
      save();
    };
  }, [sync, refresh]);
  useEffect(() => {
    if (!expired || expiryHandled.current) return;
    expiryHandled.current = true;
    setSubmitOpen(true);
    void sync.flush().then(refresh);
  }, [expired, sync, refresh]);
  useEffect(() => {
    if (status === "closed") void refresh();
  }, [status, refresh]);

  async function togglePause() {
    setBusy(true);
    setError("");
    try {
      await sync.flush();
      const updated = await updateSession(session.id, running ? "pause" : "resume");
      setNow(Date.now());
      if (updated) refreshSession(updated);
    } catch (problem) {
      if (problem instanceof WritingApiError) await refresh();
      else setError(offlineMessage);
    } finally {
      setBusy(false);
    }
  }
  async function abandon() {
    if (!window.confirm(t("Bỏ bài này? Bản nháp vẫn được lưu nhưng bạn không mở lại được phiên.", "Abandon this essay? The draft is kept, but this session cannot be reopened."))) return;
    setBusy(true);
    setError("");
    try {
      await sync.flush();
      await updateSession(session.id, "abandon");
      draftBackup(userId, session.id).clear();
      onLeft();
    } catch (problem) {
      setError(problem instanceof WritingApiError ? problem.message : offlineMessage);
      setBusy(false);
    }
  }
  async function submit() {
    setBusy(true);
    setError("");
    await sync.flush();
    const { content: text, version, status: state } = sync.state;
    if (state === "conflict") {
      setSubmitOpen(false);
      setBusy(false);
      return;
    }
    const request = { sessionId: session.id, content: text, baseVersion: version };
    pendingSubmit.write(userId, request);
    try {
      const submission = await sendSubmission(session.id, { content: text, baseVersion: version, idempotencyKey: `submit-${session.id}` });
      draftBackup(userId, session.id).clear();
      onSubmitted(submission);
    } catch (problem) {
      // Máy chủ đã từ chối thì bỏ yêu cầu chờ; mất mạng thì giữ để gửi lại.
      if (problem instanceof WritingApiError && problem.status < 500) pendingSubmit.write(userId, null);
      setError(problem instanceof WritingApiError ? problem.message : offlineMessage);
      if (problem instanceof WritingApiError && problem.status === 409) await refresh();
      setBusy(false);
    }
  }

  const clock = savedAt ? new Date(savedAt).toLocaleTimeString(language === "en" ? "en-GB" : "vi-VN") : "";
  const saveText = {
    saved: savedAt ? t(`Đã lưu lúc ${clock}`, `Saved at ${clock}`) : t("Chưa có nội dung để lưu", "Nothing to save yet"),
    dirty: t("Chưa lưu · tự lưu sau ít giây", "Unsaved · autosaves shortly"),
    saving: t("Đang lưu…", "Saving…"),
    offline: t("Chưa lưu được · giữ tạm trên máy này, sẽ thử lại", "Not saved · kept on this device, will retry"),
    conflict: t("Chưa lưu · có bản khác trên máy chủ", "Unsaved · the server has another version"),
    closed: t("Chưa lưu được · phiên đã đóng", "Not saved · the session is closed"),
  }[status];
  const warn = status === "offline" || status === "conflict" || status === "closed";

  return (
    <div className={`workspace-page ${focused ? "focus-mode" : ""}`}>
      <div className="container workspace-topbar">
        <div className="flex items-center gap-3">
          <Link href="/writing/prompts" className="icon-button" aria-label={t("Về thư viện", "Back to library")}>
            <ArrowLeft size={19} />
          </Link>
          <div>
            <span className="eyebrow">{t("PHÒNG VIẾT CỦA BẠN", "YOUR WRITING ROOM")}</span>
            <h1>{prompt.title}</h1>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={exam ? "amber" : "green"}>
            {exam ? t("Thi thử · 40 phút", "Mock test · 40 minutes") : t("Tự luyện", "Practice")}
          </Badge>
          <Button onClick={() => setSubmitOpen(true)} disabled={words < MIN_SUBMIT_WORDS}>
            <Send size={15} /> {expired ? t("Nộp bài", "Submit essay") : t("Nộp bài sớm", "Submit early")}
          </Button>
          <button className="icon-button" onClick={() => download(`bandcraft-${prompt.id}.txt`, `${prompt.text}\n${prompt.instruction}\n\n${content}`)} aria-label={t("Tải bản nháp", "Download draft")}>
            <Download size={18} />
          </button>
          <button className="icon-button" onClick={() => setFocused((v) => !v)} aria-label={focused ? t("Thoát chế độ tập trung", "Exit focus mode") : t("Chế độ tập trung", "Focus mode")}>
            {focused ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          </button>
        </div>
      </div>
      <div className="container">
        <div className="workspace-mobile-tabs segmented">
          <button className={mobileTab === "prompt" ? "selected" : ""} onClick={() => setMobileTab("prompt")}>{t("Đề bài", "Prompt")}</button>
          <button className={mobileTab === "editor" ? "selected" : ""} onClick={() => setMobileTab("editor")}>{t("Bài viết", "Essay")}</button>
        </div>
        <div className="workspace-grid">
          <aside className={`prompt-pane ${mobileTab === "prompt" ? "mobile-visible" : ""}`}>
            <div className="pane-label">
              <BookOpen size={15} /> YOUR TASK <Badge>{prompt.type}</Badge>
            </div>
            <div className="prompt-pane-body">
              <Badge tone="green">{prompt.topic}</Badge>
              <p className="exam-prompt essay-font" lang="en">{prompt.text}</p>
              <p className="exam-instruction" lang="en">{prompt.instruction}</p>
              <div className="prompt-rules" lang="en">
                <p>Give reasons for your answer and include any relevant examples from your own knowledge or experience.</p>
                <strong>Write at least 250 words.</strong>
              </div>
              <div className="timer-card">
                <div className="flex items-center justify-between">
                  <span className="micro-label">
                    {expired ? t("ĐÃ HẾT GIỜ", "TIME IS UP") : session.status === "paused" ? t("ĐANG TẠM DỪNG", "PAUSED") : t("THỜI GIAN CÒN LẠI", "TIME REMAINING")}
                  </span>
                  <Clock3 size={17} />
                </div>
                <div className={`timer-digits ${remaining <= 300 ? "amber-text" : ""}`} role="timer" aria-label={t("Thời gian còn lại", "Time remaining")}>
                  {formatTime(remaining)}
                </div>
                {!expired ? (
                  <Button variant="secondary" className="w-full" disabled={exam || busy} onClick={togglePause}>
                    {running ? <Pause size={15} /> : <Play size={15} />}
                    {exam ? t("Đang thi · Không tạm dừng", "Test running · No pause") : running ? t("Tạm dừng", "Pause") : t("Tiếp tục đồng hồ", "Resume timer")}
                  </Button>
                ) : <Button className="w-full" onClick={() => setSubmitOpen(true)}>{t("Xác nhận nộp bài", "Confirm submission")}</Button>}
                <p>
                  {exam
                    ? t("Đồng hồ thi thử chạy từ lúc bắt đầu, kể cả khi bạn rời trang.", "The mock-test timer runs from the start, even when you leave.")
                    : t("Tự luyện theo nhịp của bạn. Bạn có thể tạm dừng đồng hồ.", "Practise at your own pace. You may pause the timer.")}
                  {" "}{t("Bạn có thể nộp bài trước khi hết giờ.", "You can submit before time is up.")}
                </p>
                {error && !submitOpen && <p className="inline-warning" role="alert">{error}</p>}
              </div>
              <div className="notice">
                <ShieldCheck size={17} />
                <p>
                  {exam
                    ? t("Trong khi thi thử, không có gợi ý sửa bài. Hãy thể hiện khả năng của riêng bạn.", "No writing hints are provided during a mock test. Show your own ability.")
                    : t("Bài viết là của bạn. Bản POC không tự sửa hay viết thay nội dung.", "The writing is yours. This POC does not rewrite or write essays for you.")}
                </p>
              </div>
              <p className="source-note">{prompt.source} · v{prompt.version}</p>
            </div>
          </aside>
          <section className={`editor-pane ${mobileTab === "editor" ? "mobile-visible" : ""}`}>
            <div className="editor-toolbar">
              <span className="flex items-center gap-2">
                <FileText size={16} />
                {session.revisionOf ? t("Bản tự sửa của bạn", "Your revision") : t("Bài viết của bạn", "Your essay")}
              </span>
              <span className={`save-status ${warn ? "amber-text" : ""}`} role="status">
                {warn ? <AlertTriangle size={13} /> : <Check size={13} />}
                {saveText}
              </span>
            </div>
            <div className="editor-page">
              <span className="editor-page-label">YOUR WORDS. YOUR PERSPECTIVE.</span>
              <textarea
                lang="en"
                aria-label={t("Nội dung bài viết tiếng Anh", "English essay text")}
                placeholder="Start with your perspective. Let your ideas take shape here…"
                className="essay-editor essay-font"
                value={content}
                readOnly={expired || status === "conflict" || status === "closed"}
                maxLength={MAX_ESSAY_CHARS}
                spellCheck={!exam}
                autoCorrect={exam ? "off" : "on"}
                autoCapitalize="off"
                onChange={(e) => sync.edit(e.target.value)}
              />
              <div className="editor-bottom-line" />
            </div>
            {expired && (
              <div className="inline-warning" role="alert">
                <Clock3 size={16} /> {dirty
                  ? t("Đã hết giờ. Phần chữ chưa kịp lưu có thể không được tính; hãy tải bản nháp nếu cần giữ.", "Time is up. Unsaved text may not count; download the draft if you need it.")
                  : t("Đã hết giờ. Nội dung đã khóa; xác nhận nộp hoặc bỏ bài.", "Time is up. Your writing is locked; submit it or abandon the essay.")}
              </div>
            )}
            <div className="editor-footer">
              <div className="flex items-center flex-wrap gap-4">
                <span className={words >= 250 ? "green-text" : "muted"}><strong>{words}</strong> / 250 {t("từ", "words")}</span>
                <span className="muted">{paragraphs(content).length} {t("đoạn", "paragraphs")}</span>
                <Button variant="ghost" className="danger-text" disabled={busy} onClick={abandon}>{t("Bỏ bài", "Abandon essay")}</Button>
              </div>
              <Button onClick={() => setSubmitOpen(true)} disabled={!expired && words < MIN_SUBMIT_WORDS}>
                <Send size={15} /> {t("Nộp bài", "Submit essay")}
              </Button>
            </div>
            <div className="word-progress"><span style={{ width: `${Math.min(100, (words / 250) * 100)}%` }} /></div>
          </section>
        </div>
      </div>
      <Modal open={!!remote} onClose={() => { /* Cần chọn trước khi viết tiếp. */ }} title={t("Bài này đã được sửa ở nơi khác", "This essay was edited elsewhere")}>
        <p>{t(
          `Bản trên máy chủ có ${countWords(remote?.content ?? "")} từ; bản trên màn hình này có ${words} từ. Hãy tải bản của màn hình này nếu cần giữ, rồi dùng bản mới nhất.`,
          `The server version has ${countWords(remote?.content ?? "")} words; this screen has ${words} words. Download this screen's text if you need it, then use the latest version.`,
        )}</p>
        <div className="flex justify-end flex-wrap gap-3 mt-6">
          <Button variant="secondary" onClick={() => download(`bandcraft-${prompt.id}-ban-may-nay.txt`, content)}><Download size={15} /> {t("Tải bản trên màn hình này", "Download this version")}</Button>
          <Button onClick={() => { sync.useRemote(); void refresh(); }}>{t("Dùng bản mới nhất", "Use latest version")}</Button>
        </div>
      </Modal>
      <Modal open={submitOpen && !remote} onClose={() => setSubmitOpen(false)} title={expired ? t("Hết giờ · Xác nhận nộp bài", "Time is up · Confirm submission") : t("Nộp bài & xem điều cần luyện", "Submit your essay and review feedback")}>
        <div className="submit-summary">
          <FileText size={25} />
          <strong>{words} {t("từ", "words")}</strong>
          <span>
            {paragraphs(content).length} {t("đoạn", "paragraphs")} · {Math.ceil((session.durationSeconds - remaining) / 60)} {t("phút đã dùng", "minutes used")}
          </span>
        </div>
        {words < 250 && (
          <div className="inline-warning mb-4">
            <AlertTriangle size={17} />
            <p>{expired
              ? t("Bài viết dưới 250 từ. Thời gian đã hết; bạn có thể nộp bản hiện tại hoặc bỏ bài.", "Your essay is below 250 words. Time is up; submit this version or abandon it.")
              : t("Bài viết đang dưới 250 từ. Bạn vẫn có thể nộp, hoặc quay lại để phát triển thêm ý.", "Your essay is below 250 words. Submit it anyway or keep writing to develop your ideas.")}</p>
          </div>
        )}
        <p className="muted">
          {t("Sau khi nộp, nội dung được khóa và không sửa được. Muốn viết lại thì tạo phiên mới.", "Once submitted, the text is locked. Start a new session to rewrite it.")}{" "}
          {t("Báo cáo hiển thị rõ nguồn phản hồi; nếu dùng AI, điểm và nhận xét chỉ mang tính thử nghiệm và có thể sai.", "The report identifies its feedback source. AI scores and comments are experimental and may be wrong.")}
        </p>
        {expired && words < MIN_SUBMIT_WORDS && <p role="alert" className="inline-warning mt-4">{t("Bài có dưới 10 từ nên không nộp được. Bạn có thể tải bản nháp rồi bỏ bài.", "Fewer than 10 words cannot be submitted. Download your draft, then abandon the essay.")}</p>}
        {error && <p className="inline-warning mt-4" role="alert">{error}</p>}
        <div className="flex justify-end flex-wrap gap-3 mt-6">
          {expired
            ? <Button variant="secondary" disabled={busy} onClick={abandon}>{t("Bỏ bài", "Abandon essay")}</Button>
            : <Button variant="secondary" onClick={() => setSubmitOpen(false)}>{t("Viết tiếp", "Keep writing")}</Button>}
          <Button disabled={words < MIN_SUBMIT_WORDS || busy} onClick={submit}>
            {busy ? t("Đang nộp…", "Submitting…") : t("Xác nhận nộp bài", "Confirm submission")}
            <ArrowRight size={16} />
          </Button>
        </div>
      </Modal>
    </div>
  );
}
