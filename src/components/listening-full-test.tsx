"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  Columns2,
  Edit3,
  Flag,
  LayoutPanelTop,
  LogOut,
  NotebookPen,
  Play,
  Save,
  Send,
  Volume2,
  X,
} from "lucide-react";
import {
  buildSelectedTestQuestions,
  countAnswerWords,
  evaluateListeningSession,
  listeningPartMeta,
  type FullTestQuestionDescriptor,
  type ListeningExercise,
  type ListeningFullTest,
  type ListeningFullTestAttempt,
  type ListeningFullTestEvaluation,
  type ListeningLayout,
  type ListeningMode,
  type ListeningPart,
} from "@/domain/listening";
import {
  deleteRemoteListeningDraft,
  fetchListeningData,
  postListeningAttempt,
  syncListeningDraft,
} from "@/services/listening-api";
import { useListeningAudio } from "@/services/listening-audio";
import {
  clearFullTestDraft,
  readFullTestDraft,
  saveFullTestAttempt,
  writeFullTestDraft,
} from "@/services/listening-storage";
import { ListeningNavigator } from "./listening-navigator";
import { ListeningPlayer } from "./listening-player";
import { ListeningQuestions } from "./listening-questions";
import { ListeningResultsSummary } from "./listening-results";
import { ListeningReview } from "./listening-review";
import { ListeningTranscript } from "./listening-transcript";
import { useLocale } from "./locale";
import { Badge, Button } from "./ui";

type FullTestPhase = "taking" | "review" | "graded";
type FontScale = "sm" | "md" | "lg";

function questionShortText(descriptor: FullTestQuestionDescriptor) {
  const q = descriptor.question;
  if (q.kind === "gap_fill") {
    return `${q.promptBefore ? `${q.promptBefore} ` : ""}______${q.promptAfter ? ` ${q.promptAfter}` : ""}`;
  }
  return q.prompt;
}

function formatClockMMSS(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function ListeningFullTestSession({
  userId,
  test,
  allParts,
  initialMode,
  initialSelectedParts,
  initialTimeLimitMinutes,
  initialLayout,
  startFresh = false,
}: {
  userId: string;
  test: ListeningFullTest;
  allParts: ListeningExercise[];
  initialMode: ListeningMode;
  initialSelectedParts: ListeningPart[];
  initialTimeLimitMinutes: number | null;
  initialLayout: ListeningLayout;
  startFresh?: boolean;
}) {
  const { language, t } = useLocale();
  const router = useRouter();

  const [phase, setPhase] = useState<FullTestPhase>("taking");
  const [mode, setMode] = useState<ListeningMode>(initialMode);
  const [layout, setLayout] = useState<ListeningLayout>(initialLayout);
  const [selectedPartNumbers, setSelectedPartNumbers] =
    useState<ListeningPart[]>(initialSelectedParts);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState<number | null>(
    initialTimeLimitMinutes,
  );
  const [activePartIndex, setActivePartIndex] = useState(0);
  const [activeQuestionId, setActiveQuestionId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [flaggedIds, setFlaggedIds] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [notesOpen, setNotesOpen] = useState(false);
  const [fontScale, setFontScale] = useState<FontScale>("md");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [soundCheckDone, setSoundCheckDone] = useState(initialMode !== "exam");
  const [onlyQuestionIds, setOnlyQuestionIds] = useState<Set<string> | null>(null);

  const [evaluation, setEvaluation] = useState<ListeningFullTestEvaluation | null>(null);
  const [transcriptVisible, setTranscriptVisible] = useState(false);
  const [focusedSegmentId, setFocusedSegmentId] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [reviewFilter, setReviewFilter] = useState<"all" | "unanswered" | "flagged">("all");
  const [timeUpNotice, setTimeUpNotice] = useState(false);

  const pendingScrollIdRef = useRef<string | null>(null);
  const remoteTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latestPayloadRef = useRef<{
    answers: Record<string, string>;
    flaggedIds: string[];
    activePartIndex: number;
    mode: ListeningMode;
    layout: ListeningLayout;
    selectedParts: ListeningPart[];
    timeLimitMinutes: number | null;
    elapsedSeconds: number;
    notes: string;
  } | null>(null);

  const sessionData = useMemo(
    () => buildSelectedTestQuestions(allParts, selectedPartNumbers),
    [allParts, selectedPartNumbers],
  );
  const parts = sessionData.parts;
  const partOffsets = sessionData.offsets;
  const allQuestions = useMemo(() => {
    if (!onlyQuestionIds) return sessionData.questions;
    return sessionData.questions.filter((d) => onlyQuestionIds.has(d.question.id));
  }, [sessionData.questions, onlyQuestionIds]);

  const flaggedSet = useMemo(() => new Set(flaggedIds), [flaggedIds]);
  const safePartIndex = Math.max(0, Math.min(activePartIndex, Math.max(0, parts.length - 1)));
  const activePart = parts[safePartIndex] ?? allParts[0];
  const activeNumberOffset = partOffsets[safePartIndex] ?? 0;

  const isFullTest =
    !onlyQuestionIds && selectedPartNumbers.length === 4 && sessionData.questions.length === 40;

  const audio = useListeningAudio(activePart);

  // Khôi phục bản nháp từ localStorage và đồng bộ bản mới hơn từ PostgreSQL nếu có.
  useEffect(() => {
    if (startFresh) {
      clearFullTestDraft(userId, test.id);
      void deleteRemoteListeningDraft(test.id).catch(() => {});
      setHydrated(true);
      return;
    }
    const localDraft = readFullTestDraft(userId, test.id);
    if (localDraft) {
      setAnswers(localDraft.answers);
      setFlaggedIds(localDraft.flaggedIds);
      setMode(localDraft.mode);
      if (localDraft.layout) setLayout(localDraft.layout);
      if (localDraft.selectedParts?.length) setSelectedPartNumbers(localDraft.selectedParts);
      if (localDraft.timeLimitMinutes !== undefined) setTimeLimitMinutes(localDraft.timeLimitMinutes);
      if (localDraft.elapsedSeconds !== undefined) setElapsedSeconds(localDraft.elapsedSeconds);
      if (localDraft.notes !== undefined) setNotes(localDraft.notes);
      setActivePartIndex(localDraft.activePartIndex);
      setSoundCheckDone(true);
    }

    let active = true;
    fetchListeningData()
      .then((remote) => {
        if (!active || !remote.persisted) return;
        const remoteDraft = remote.drafts[test.id];
        if (remoteDraft && (!localDraft || remoteDraft.updatedAt > localDraft.updatedAt)) {
          setAnswers(remoteDraft.answers);
          setFlaggedIds(remoteDraft.flaggedIds);
          setMode(remoteDraft.mode);
          if (remoteDraft.layout) setLayout(remoteDraft.layout);
          if (remoteDraft.selectedParts?.length) setSelectedPartNumbers(remoteDraft.selectedParts);
          if (remoteDraft.timeLimitMinutes !== undefined) {
            setTimeLimitMinutes(remoteDraft.timeLimitMinutes);
          }
          if (remoteDraft.elapsedSeconds !== undefined) {
            setElapsedSeconds(remoteDraft.elapsedSeconds);
          }
          if (remoteDraft.notes !== undefined) setNotes(remoteDraft.notes);
          setActivePartIndex(remoteDraft.activePartIndex);
          setSoundCheckDone(true);
          writeFullTestDraft(userId, test.id, remoteDraft);
        }
      })
      .catch(() => {
        /* Ngoại tuyến hoặc chưa migration: tiếp tục dùng bản local. */
      })
      .finally(() => {
        if (active) setHydrated(true);
      });

    return () => {
      active = false;
    };
  }, [userId, test.id, startFresh]);

  // Đồng hồ đếm ngược / đếm thời gian làm bài.
  useEffect(() => {
    if (!hydrated || phase === "graded" || !soundCheckDone) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [hydrated, phase, soundCheckDone]);

  // Tự mở màn rà soát khi hết giờ giới hạn.
  useEffect(() => {
    if (!timeLimitMinutes || phase !== "taking" || !soundCheckDone) return;
    if (elapsedSeconds >= timeLimitMinutes * 60 && !timeUpNotice) {
      setTimeUpNotice(true);
      audio.stop();
      setPhase("review");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [timeLimitMinutes, elapsedSeconds, phase, soundCheckDone, timeUpNotice, audio]);

  // Ghi đồng bộ nháp xuống localStorage và đồng bộ lên PostgreSQL (debounce khi gõ, gửi ngay khi chuyển Part).
  const persistDraft = useCallback(
    (
      nextAnswers: Record<string, string>,
      nextFlagged: string[],
      nextPartIndex: number,
      nextMode: ListeningMode,
      nextLayout: ListeningLayout,
      nextNotes: string,
      immediateRemote = false,
    ) => {
      if (onlyQuestionIds) return; // Chế độ làm lại câu sai không ghi đè nháp chính.
      const now = new Date();
      const payload = {
        answers: nextAnswers,
        flaggedIds: nextFlagged,
        activePartIndex: nextPartIndex,
        mode: nextMode,
        layout: nextLayout,
        selectedParts: selectedPartNumbers,
        timeLimitMinutes,
        elapsedSeconds,
        notes: nextNotes,
      };
      latestPayloadRef.current = payload;
      writeFullTestDraft(userId, test.id, {
        ...payload,
        updatedAt: now.toISOString(),
      });
      setSavedNotice(
        now.toLocaleTimeString(language === "en" ? "en-GB" : "vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
      );

      clearTimeout(remoteTimerRef.current);
      if (immediateRemote) {
        void syncListeningDraft(test.id, payload, true).catch(() => {});
      } else {
        remoteTimerRef.current = setTimeout(() => {
          const latest = latestPayloadRef.current;
          if (latest) void syncListeningDraft(test.id, latest).catch(() => {});
        }, 1200);
      }
    },
    [
      onlyQuestionIds,
      userId,
      test.id,
      selectedPartNumbers,
      timeLimitMinutes,
      elapsedSeconds,
      language,
    ],
  );

  useEffect(() => {
    if (!hydrated || phase === "graded") return;
    persistDraft(answers, flaggedIds, safePartIndex, mode, layout, notes);
  }, [hydrated, phase, answers, flaggedIds, safePartIndex, mode, layout, notes, persistDraft]);

  // Dọn timer và gửi bản nháp cuối khi rời trang.
  useEffect(() => {
    return () => {
      clearTimeout(remoteTimerRef.current);
    };
  }, []);

  // Tự mở transcript nếu trình duyệt không hỗ trợ audio.
  useEffect(() => {
    if (audio.status === "unsupported") {
      setTranscriptVisible(true);
    }
  }, [audio.status]);

  // Cuộn mượt tới câu hỏi sau khi đổi Part.
  useEffect(() => {
    const targetId = pendingScrollIdRef.current;
    if (!targetId) return;
    pendingScrollIdRef.current = null;
    const prefix = phase === "graded" ? "listening-review-q-" : "listening-q-";
    requestAnimationFrame(() => {
      const el = document.getElementById(`${prefix}${targetId}`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }, [safePartIndex, phase]);

  const totalQuestions = allQuestions.length;
  const answeredCount = allQuestions.filter(
    (q) => (answers[q.question.id] ?? "").trim().length > 0,
  ).length;
  const unansweredCount = totalQuestions - answeredCount;

  const remainingSeconds =
    timeLimitMinutes !== null ? Math.max(0, timeLimitMinutes * 60 - elapsedSeconds) : null;
  const timerLabel =
    remainingSeconds !== null ? formatClockMMSS(remainingSeconds) : formatClockMMSS(elapsedSeconds);
  const timerUrgent = remainingSeconds !== null && remainingSeconds <= 300;

  function switchPart(nextIndex: number) {
    const clamped = Math.max(0, Math.min(nextIndex, parts.length - 1));
    if (phase !== "graded") {
      persistDraft(answers, flaggedIds, clamped, mode, layout, notes, true);
    }
    if (clamped !== safePartIndex) {
      audio.stop();
      setFocusedSegmentId(null);
      setActivePartIndex(clamped);
    }
  }

  function handleJumpToQuestion(partIndex: number, questionId: string) {
    setActiveQuestionId(questionId);
    if (phase === "review") {
      setPhase("taking");
    }
    pendingScrollIdRef.current = questionId;
    if (partIndex !== safePartIndex) {
      switchPart(partIndex);
    } else {
      const prefix = phase === "graded" ? "listening-review-q-" : "listening-q-";
      const el = document.getElementById(`${prefix}${questionId}`);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      pendingScrollIdRef.current = null;
    }
  }

  function handleAnswerChange(questionId: string, value: string) {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  }

  function handleToggleFlag(questionId: string) {
    setFlaggedIds((prev) =>
      prev.includes(questionId)
        ? prev.filter((id) => id !== questionId)
        : [...prev, questionId],
    );
  }

  function handleExit() {
    audio.stop();
    if (phase !== "graded") {
      persistDraft(answers, flaggedIds, safePartIndex, mode, layout, notes, true);
    }
    router.push("/listening");
  }

  function openPreSubmitReview() {
    audio.stop();
    persistDraft(answers, flaggedIds, safePartIndex, mode, layout, notes, true);
    setReviewFilter("all");
    setPhase("review");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function submitSession() {
    audio.stop();
    clearTimeout(remoteTimerRef.current);
    const result = evaluateListeningSession(test, allParts, selectedPartNumbers, answers);
    setEvaluation(result);
    setPhase("graded");
    setTranscriptVisible(true);
    setActivePartIndex(0);
    setFocusedSegmentId(null);
    setOnlyQuestionIds(null);
    clearFullTestDraft(userId, test.id);

    const localAttempt: ListeningFullTestAttempt = {
      id: `${test.id}-${Date.now()}`,
      testId: test.id,
      mode,
      isFullTest,
      answers,
      totalCorrect: result.totalCorrect,
      totalQuestions: result.totalQuestions,
      accuracyPct: result.accuracyPct,
      estimatedBand: result.estimatedBand,
      elapsedSeconds,
      partScores: result.partScores,
      completedAt: new Date().toISOString(),
    };

    void postListeningAttempt({
      testId: test.id,
      mode,
      selectedParts: selectedPartNumbers,
      answers,
      elapsedSeconds,
    })
      .then((serverAttempt) => {
        saveFullTestAttempt(userId, serverAttempt);
      })
      .catch(() => {
        saveFullTestAttempt(userId, localAttempt);
      });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleRetakeMissed() {
    if (!evaluation) return;
    const missedIds = new Set<string>();
    const clearedAnswers = { ...answers };
    const missedPartNums = new Set<ListeningPart>();

    for (const partEval of evaluation.parts) {
      for (const item of partEval.evaluation.items) {
        if (!item.check.isCorrect) {
          missedIds.add(item.question.id);
          clearedAnswers[item.question.id] = "";
          missedPartNums.add(partEval.exercise.part);
        }
      }
    }
    if (!missedIds.size) return;

    audio.stop();
    setOnlyQuestionIds(missedIds);
    setAnswers(clearedAnswers);
    setFlaggedIds([]);
    setSelectedPartNumbers([...missedPartNums].sort((a, b) => a - b));
    setActivePartIndex(0);
    setEvaluation(null);
    setMode("practice");
    setTimeLimitMinutes(null);
    setElapsedSeconds(0);
    setTimeUpNotice(false);
    setTranscriptVisible(false);
    setPhase("taking");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleRetakeAll() {
    audio.stop();
    clearTimeout(remoteTimerRef.current);
    setOnlyQuestionIds(null);
    setEvaluation(null);
    setAnswers({});
    setFlaggedIds([]);
    setElapsedSeconds(0);
    setTimeUpNotice(false);
    setActivePartIndex(0);
    setFocusedSegmentId(null);
    setTranscriptVisible(audio.status === "unsupported");
    setPhase("taking");
    clearFullTestDraft(userId, test.id);
    void deleteRemoteListeningDraft(test.id).catch(() => {});
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handlePlayEvidence(segmentId: string) {
    setTranscriptVisible(true);
    setFocusedSegmentId(segmentId);
    audio.playSingleSegment(segmentId);
  }

  const activePartMeta = listeningPartMeta[activePart.part];
  const activePartEval = evaluation?.parts[safePartIndex] ?? null;
  const showBottomDock = layout === "v2" && phase !== "review";
  const showRightRail = layout === "classic" && phase !== "review";

  return (
    <div
      className={`s4-exam-shell s4-font-${fontScale} ${showBottomDock ? "has-bottom-dock" : ""}`}
    >
      {/* Thanh công cụ phòng thi cố định phía trên (kiểu Study4 IELTS Test v2) */}
      <div className="s4-top-toolbar">
        <div className="container s4-top-toolbar-inner">
          <div className="s4-toolbar-left">
            <button
              type="button"
              className="btn btn-secondary s4-compact-btn"
              onClick={handleExit}
            >
              <LogOut size={14} /> {t("Thoát", "Exit")}
            </button>
            <div className="s4-toolbar-title">
              <strong>{language === "en" ? test.titleEn : test.title}</strong>
              <span className="muted text-xs">
                {onlyQuestionIds
                  ? t("Ôn lại các câu sai", "Retaking missed questions")
                  : isFullTest
                    ? t("Full Test · 40 câu", "Full Test · 40 Qs")
                    : t(
                        `Luyện tập · Part ${selectedPartNumbers.join(", ")}`,
                        `Practice · Parts ${selectedPartNumbers.join(", ")}`,
                      )}
                {savedNotice && phase !== "graded"
                  ? ` · ${t("Đã lưu", "Saved")} ${savedNotice}`
                  : ""}
              </span>
            </div>
          </div>

          <div className="s4-toolbar-right">
            {phase !== "graded" && (
              <div
                className={`s4-timer-chip ${timerUrgent ? "is-urgent" : ""}`}
                title={
                  remainingSeconds !== null
                    ? t("Thời gian còn lại", "Time remaining")
                    : t("Thời gian đã làm", "Elapsed time")
                }
              >
                <Clock3 size={14} />
                <strong>{timerLabel}</strong>
              </div>
            )}

            {/* Điều chỉnh cỡ chữ kiểu Study4 v2 */}
            <div className="s4-tool-group" role="group" aria-label={t("Cỡ chữ", "Font size")}>
              {(["sm", "md", "lg"] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  className={`s4-tool-chip ${fontScale === sz ? "is-active" : ""}`}
                  aria-pressed={fontScale === sz}
                  onClick={() => setFontScale(sz)}
                >
                  {sz === "sm" ? "A-" : sz === "md" ? "A" : "A+"}
                </button>
              ))}
            </div>

            {/* Chuyển giao diện v2 / Cổ điển */}
            {phase !== "review" && (
              <button
                type="button"
                className="s4-tool-chip"
                onClick={() => setLayout((prev) => (prev === "v2" ? "classic" : "v2"))}
                title={t("Đổi giao diện IELTS v2 / Cổ điển", "Toggle IELTS v2 / Classic layout")}
              >
                {layout === "v2" ? <Columns2 size={14} /> : <LayoutPanelTop size={14} />}
                <span>{layout === "v2" ? t("Cổ điển", "Classic") : "Test v2"}</span>
              </button>
            )}

            {/* Bảng ghi chú nhanh kiểu Study4 v2 */}
            {phase !== "graded" && (
              <button
                type="button"
                className={`s4-tool-chip ${notesOpen ? "is-active" : ""}`}
                aria-expanded={notesOpen}
                onClick={() => setNotesOpen((prev) => !prev)}
              >
                <NotebookPen size={14} />
                <span>{t("Ghi chú", "Notes")}</span>
              </button>
            )}

            {phase === "taking" && (
              <Button type="button" className="s4-compact-btn" onClick={openPreSubmitReview}>
                <Send size={14} />
                {t("NỘP BÀI", "SUBMIT")} ({answeredCount}/{totalQuestions})
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="container page-body s4-exam-body">
        {/* Khung kiểm tra âm thanh trước khi bắt đầu Full Test (Study4 v2 sound check) */}
        {phase === "taking" && !soundCheckDone && (
          <section className="panel s4-sound-check" aria-label={t("Kiểm tra âm thanh", "Audio check")}>
            <div className="s4-sound-check-icon" aria-hidden="true">
              <Volume2 size={24} />
            </div>
            <div>
              <p className="eyebrow">{t("KIỂM TRA ÂM THANH TRƯỚC KHI THI", "PRE-TEST AUDIO CHECK")}</p>
              <h2 className="mt-1">
                {t("Sẵn sàng cho bài thi IELTS Listening 40 câu?", "Ready for the 40-question IELTS Listening test?")}
              </h2>
              <p className="muted text-sm mt-2">
                {test.youtubeVideoId
                  ? t(
                      "Bài thi phát âm thanh gốc từ YouTube theo từng Part (tự bỏ qua quảng cáo). Bạn có thể chuyển sang giọng đọc trình duyệt (TTS) bất cứ lúc nào nếu cần.",
                      "This test streams original YouTube audio synced per Part (ads skipped). You can switch to browser TTS fallback anytime.",
                    )
                  : t(
                      "Hãy chắc chắn loa/tai nghe của bạn đã bật. Đồng hồ 40 phút sẽ bắt đầu đếm ngược khi bạn bấm Bắt đầu.",
                      "Make sure your speakers or headphones are ready. The 40-minute countdown starts when you click Begin.",
                    )}
              </p>
              <div className="flex flex-wrap gap-3 mt-4">
                <Button type="button" onClick={() => setSoundCheckDone(true)}>
                  <Play size={15} /> {t("Bắt đầu làm bài", "Begin test")}
                </Button>
                <Button variant="secondary" type="button" onClick={handleExit}>
                  {t("Quay lại thông tin đề", "Back to overview")}
                </Button>
              </div>
            </div>
          </section>
        )}

        {/* Khung ghi chú nhanh có thể thu gọn */}
        {notesOpen && phase !== "graded" && (
          <section className="panel s4-notes-drawer" aria-label={t("Ghi chú nháp", "Scratchpad notes")}>
            <div className="flex items-center justify-between gap-2 mb-2">
              <strong className="text-sm flex items-center gap-1.5">
                <NotebookPen size={15} /> {t("Ghi chú nháp trong khi nghe", "Listening scratchpad notes")}
              </strong>
              <button
                type="button"
                className="icon-button"
                onClick={() => setNotesOpen(false)}
                aria-label={t("Đóng ghi chú", "Close notes")}
              >
                <X size={16} />
              </button>
            </div>
            <textarea
              className="input s4-notes-textarea"
              rows={3}
              placeholder={t(
                "Ghi nhanh từ khóa, số liệu hoặc ý cần kiểm tra lại… (tự lưu cùng bài làm)",
                "Jot down keywords, numbers, or things to double-check… (auto-saved with draft)",
              )}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </section>
        )}

        {/* Phase 3: Bảng kết quả & Phân tích chi tiết kiểu Study4 */}
        {phase === "graded" && evaluation && (
          <ListeningResultsSummary
            evaluation={evaluation}
            isFullTest={isFullTest}
            elapsedSeconds={elapsedSeconds}
            activePartIndex={safePartIndex}
            onSelectPart={switchPart}
            onJumpToQuestion={handleJumpToQuestion}
            onRetakeMissed={handleRetakeMissed}
            onRetakeAll={handleRetakeAll}
          />
        )}

        {/* Phase 2: Màn rà soát & chỉnh sửa toàn bộ đáp án trước khi nộp bài */}
        {phase === "review" ? (
          <section
            className="panel listening-presubmit"
            aria-label={t("Rà soát và chỉnh sửa đáp án trước khi nộp", "Review and edit answers before submission")}
          >
            {timeUpNotice && (
              <div className="s4-alert s4-alert-warning mb-4" role="alert">
                <Clock3 size={18} />
                <p>
                  {t(
                    "Đã hết thời gian giới hạn! Hãy kiểm tra nhanh đáp án của bạn và bấm Xác nhận nộp bài.",
                    "Time is up! Do a quick check of your answers and click Confirm & submit.",
                  )}
                </p>
              </div>
            )}

            <div className="listening-presubmit-head">
              <div>
                <p className="eyebrow">{t("BƯỚC RÀ SOÁT TRƯỚC KHI NỘP", "PRE-SUBMISSION REVIEW")}</p>
                <h2 className="mt-1">
                  {t(
                    `Kiểm tra & chỉnh sửa ${totalQuestions} đáp án của bạn`,
                    `Review & edit all ${totalQuestions} answers`,
                  )}
                </h2>
                <p className="muted text-sm mt-2">
                  {t(
                    "Sửa trực tiếp đáp án tại đây hoặc quay lại từng Recording để nghe lại trước khi nộp.",
                    "Edit any answer inline here, or jump back to a Recording to listen again before confirming.",
                  )}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge tone={unansweredCount === 0 ? "green" : "amber"}>
                  <CheckCircle2 size={12} /> {answeredCount}/{totalQuestions}{" "}
                  {t("đã điền", "answered")}
                </Badge>
                {unansweredCount > 0 && (
                  <Badge tone="amber">
                    <AlertTriangle size={12} /> {unansweredCount} {t("câu trống", "blank")}
                  </Badge>
                )}
                {flaggedIds.length > 0 && (
                  <Badge tone="amber">
                    <Flag size={12} /> {flaggedIds.length} {t("đánh dấu", "flagged")}
                  </Badge>
                )}
              </div>
            </div>

            <div className="listening-presubmit-toolbar">
              <div className="listening-filter-tabs" role="group">
                <button
                  type="button"
                  className={`listening-tab ${reviewFilter === "all" ? "is-active" : ""}`}
                  onClick={() => setReviewFilter("all")}
                >
                  {t(`Tất cả (${totalQuestions})`, `All (${totalQuestions})`)}
                </button>
                <button
                  type="button"
                  className={`listening-tab ${reviewFilter === "unanswered" ? "is-active" : ""}`}
                  onClick={() => setReviewFilter("unanswered")}
                >
                  {t(`Chưa điền (${unansweredCount})`, `Unanswered (${unansweredCount})`)}
                </button>
                <button
                  type="button"
                  className={`listening-tab ${reviewFilter === "flagged" ? "is-active" : ""}`}
                  onClick={() => setReviewFilter("flagged")}
                >
                  {t(`Đánh dấu (${flaggedIds.length})`, `Flagged (${flaggedIds.length})`)}
                </button>
              </div>
              <Button variant="secondary" type="button" onClick={() => setPhase("taking")}>
                <ArrowLeft size={15} /> {t("Quay lại bài nghe", "Return to test")}
              </Button>
            </div>

            <div className="listening-presubmit-parts">
              {parts.map((part, pIdx) => {
                const items = allQuestions.filter((d) => {
                  if (d.partIndex !== pIdx) return false;
                  const val = (answers[d.question.id] ?? "").trim();
                  if (reviewFilter === "unanswered") return !val;
                  if (reviewFilter === "flagged") return flaggedSet.has(d.question.id);
                  return true;
                });
                if (!items.length) return null;

                return (
                  <div key={part.id} className="listening-presubmit-group">
                    <div className="listening-presubmit-group-head">
                      <h3>
                        Recording {part.part}: {language === "en" ? part.titleEn : part.title}
                      </h3>
                      <button
                        type="button"
                        className="text-link text-xs"
                        onClick={() => {
                          setActivePartIndex(pIdx);
                          setPhase("taking");
                        }}
                      >
                        <Edit3 size={13} />{" "}
                        {t(`Mở lại Recording ${part.part}`, `Open Recording ${part.part}`)}
                      </button>
                    </div>

                    <div className="listening-presubmit-list">
                      {items.map((descriptor) => {
                        const q = descriptor.question;
                        const val = answers[q.id] ?? "";
                        const empty = !val.trim();
                        const flagged = flaggedSet.has(q.id);
                        const overLimit =
                          q.kind === "gap_fill" && countAnswerWords(val) > q.wordLimit;

                        return (
                          <div
                            key={q.id}
                            className={`listening-presubmit-row ${empty ? "is-empty" : ""}`}
                          >
                            <div className="listening-presubmit-q">
                              <span className="listening-q-num">Q{descriptor.globalNumber}</span>
                              <div>
                                <p className="text-sm" lang="en">
                                  {questionShortText(descriptor)}
                                </p>
                                <div className="flex items-center gap-2 mt-1">
                                  {empty && (
                                    <span className="text-xs listening-wrong-text">
                                      {t("Chưa trả lời", "Unanswered")}
                                    </span>
                                  )}
                                  {flagged && (
                                    <span className="text-xs listening-wrong-text flex items-center gap-1">
                                      <Flag size={11} /> {t("Đã đánh dấu", "Flagged")}
                                    </span>
                                  )}
                                  {overLimit && q.kind === "gap_fill" && (
                                    <span className="text-xs listening-wrong-text">
                                      {t(
                                        `Vượt giới hạn ${q.wordLimit} từ`,
                                        `Exceeds ${q.wordLimit}-word limit`,
                                      )}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="listening-presubmit-edit">
                              {q.kind === "gap_fill" ? (
                                <input
                                  type="text"
                                  lang="en"
                                  autoComplete="off"
                                  spellCheck={false}
                                  className={`input listening-presubmit-input ${overLimit ? "is-over" : ""}`}
                                  aria-label={`${t("Sửa câu", "Edit question")} ${descriptor.globalNumber}`}
                                  placeholder={t("Nhập đáp án…", "Type answer…")}
                                  value={val}
                                  onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                                />
                              ) : (
                                <select
                                  className="input listening-presubmit-input"
                                  aria-label={`${t("Chọn đáp án câu", "Select answer for question")} ${descriptor.globalNumber}`}
                                  value={val}
                                  onChange={(e) => handleAnswerChange(q.id, e.target.value)}
                                >
                                  <option value="">{t("— Chưa chọn —", "— Unanswered —")}</option>
                                  {q.options.map((opt) => (
                                    <option key={opt.key} value={opt.key}>
                                      {opt.key}. {opt.text}
                                    </option>
                                  ))}
                                </select>
                              )}
                              <button
                                type="button"
                                className="text-link text-xs"
                                onClick={() => handleJumpToQuestion(pIdx, q.id)}
                              >
                                {t("Về câu này", "Go to Q")}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="listening-presubmit-footer">
              <Button variant="secondary" type="button" onClick={() => setPhase("taking")}>
                <ArrowLeft size={15} /> {t("Quay lại làm tiếp", "Back to test")}
              </Button>
              <Button type="button" onClick={submitSession}>
                <Send size={15} />
                {t(
                  `Xác nhận nộp bài (${answeredCount}/${totalQuestions} câu đã điền)`,
                  `Confirm & submit (${answeredCount}/${totalQuestions} answered)`,
                )}
              </Button>
            </div>
          </section>
        ) : (
          soundCheckDone && (
            <div className={showRightRail ? "s4-classic-grid" : "s4-v2-main"}>
              <div className="s4-exam-primary">
                {/* Classic layout hiển thị thanh tab Recording 1–4 ở đầu giống Study4 Mặc định */}
                {showRightRail && (
                  <div className="s4-classic-part-pills" role="tablist">
                    {parts.map((part, idx) => (
                      <button
                        key={part.id}
                        type="button"
                        role="tab"
                        aria-selected={idx === safePartIndex}
                        className={`s4-classic-pill ${idx === safePartIndex ? "is-active" : ""}`}
                        onClick={() => switchPart(idx)}
                      >
                        Recording {part.part}
                      </button>
                    ))}
                  </div>
                )}

                <div className="listening-active-part-banner">
                  <span className="eyebrow">
                    {t(activePartMeta.labelVi, activePartMeta.labelEn)} · Q{activeNumberOffset + 1}–
                    {activeNumberOffset + activePart.questions.length}
                  </span>
                  <h2>{language === "en" ? activePart.titleEn : activePart.title}</h2>
                </div>

                <ListeningPlayer
                  exercise={activePart}
                  audio={audio}
                  mode={mode}
                  submitted={phase === "graded"}
                />

                <div className="listening-layout">
                  <div className="listening-main-col">
                    {phase === "graded" && activePartEval ? (
                      <ListeningReview
                        exercise={activePart}
                        evaluation={activePartEval.evaluation}
                        audioSupported={audio.status !== "unsupported"}
                        activeEvidenceSegmentId={focusedSegmentId}
                        onPlayEvidence={handlePlayEvidence}
                        hideSummary
                        numberOffset={activeNumberOffset}
                      />
                    ) : (
                      <ListeningQuestions
                        exercise={activePart}
                        answers={answers}
                        onChange={handleAnswerChange}
                        numberOffset={activeNumberOffset}
                        flaggedIds={flaggedSet}
                        onToggleFlag={handleToggleFlag}
                        activeQuestionId={activeQuestionId}
                        onFocusQuestion={setActiveQuestionId}
                        onlyQuestionIds={onlyQuestionIds}
                        footerActions={
                          <div className="flex flex-wrap items-center gap-3">
                            <Button
                              variant="secondary"
                              type="button"
                              disabled={safePartIndex === 0}
                              onClick={() => switchPart(safePartIndex - 1)}
                            >
                              <ArrowLeft size={15} /> {t("Part trước", "Previous")}
                            </Button>
                            {safePartIndex < parts.length - 1 ? (
                              <Button
                                type="button"
                                onClick={() => switchPart(safePartIndex + 1)}
                              >
                                <Save size={14} />{" "}
                                {t(
                                  `TIẾP THEO (Part ${parts[safePartIndex + 1].part})`,
                                  `NEXT (Part ${parts[safePartIndex + 1].part})`,
                                )}{" "}
                                <ArrowRight size={15} />
                              </Button>
                            ) : (
                              <Button type="button" onClick={openPreSubmitReview}>
                                <ClipboardCheck size={15} />{" "}
                                {t("Rà soát & nộp bài", "Review & submit")}
                              </Button>
                            )}
                          </div>
                        }
                      />
                    )}
                  </div>

                  <aside className="listening-side-col">
                    <ListeningTranscript
                      exercise={activePart}
                      mode={mode}
                      submitted={phase === "graded"}
                      visible={transcriptVisible}
                      onToggleVisible={() => setTranscriptVisible((prev) => !prev)}
                      activeSegmentIndex={audio.activeSegmentIndex}
                      focusedSegmentId={focusedSegmentId}
                      evaluatedItems={activePartEval?.evaluation.items ?? null}
                      audioSupported={audio.status !== "unsupported"}
                      numberOffset={activeNumberOffset}
                      onPlaySegment={(index) => {
                        setFocusedSegmentId(activePart.transcript[index]?.id ?? null);
                        audio.playFrom(index);
                      }}
                    />
                    <p className="muted text-xs mt-3">{test.source}</p>
                  </aside>
                </div>
              </div>

              {/* Classic layout: Sidebar phải cố định */}
              {showRightRail && (
                <ListeningNavigator
                  variant="right-rail"
                  parts={parts}
                  questions={allQuestions}
                  activePartIndex={safePartIndex}
                  activeQuestionId={activeQuestionId}
                  answers={answers}
                  flaggedIds={flaggedSet}
                  evaluation={evaluation}
                  timerLabel={timerLabel}
                  timerUrgent={timerUrgent}
                  onSelectPart={switchPart}
                  onJumpToQuestion={handleJumpToQuestion}
                  onReviewSubmit={openPreSubmitReview}
                />
              )}
            </div>
          )
        )}
      </div>

      {/* IELTS Test v2 layout: Thanh Part & Câu hỏi mở rộng cố định ở cạnh dưới */}
      {showBottomDock && soundCheckDone && (
        <ListeningNavigator
          variant="bottom-dock"
          parts={parts}
          questions={allQuestions}
          activePartIndex={safePartIndex}
          activeQuestionId={activeQuestionId}
          answers={answers}
          flaggedIds={flaggedSet}
          evaluation={evaluation}
          onSelectPart={switchPart}
          onJumpToQuestion={handleJumpToQuestion}
        />
      )}
    </div>
  );
}
