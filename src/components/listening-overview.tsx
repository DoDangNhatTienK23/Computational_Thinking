"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock3,
  Cloud,
  Headphones,
  History,
  Layers,
  Lightbulb,
  Play,
  RotateCcw,
  Youtube,
} from "lucide-react";
import {
  listeningFullTests,
  resolveFullTestParts,
} from "@/data/listening";
import {
  listeningParts,
  partQuestionCategories,
  questionCategoryMeta,
  type ListeningFullTestAttempt,
  type ListeningFullTestDraft,
  type ListeningLayout,
  type ListeningPart,
} from "@/domain/listening";
import {
  deleteRemoteListeningDraft,
  fetchListeningData,
} from "@/services/listening-api";
import {
  clearFullTestDraft,
  readFullTestAttempts,
  readFullTestDraft,
  saveFullTestAttempt,
  writeFullTestDraft,
} from "@/services/listening-storage";
import { useLocale } from "./locale";
import { Badge, Button } from "./ui";

const TIME_LIMIT_OPTIONS = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55] as const;

function formatDuration(seconds: number | undefined): string {
  if (!seconds || seconds <= 0) return "—";
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function ListeningOverview({ userId }: { userId: string }) {
  const { language, t } = useLocale();
  const router = useRouter();

  const [selectedTestId, setSelectedTestId] = useState(listeningFullTests[0]?.id ?? "");
  const [activeTab, setActiveTab] = useState<"practice" | "full" | "history">("practice");
  const [selectedParts, setSelectedParts] = useState<ListeningPart[]>([1, 2, 3, 4]);
  const [timeLimit, setTimeLimit] = useState<string>("");
  const [layout, setLayout] = useState<ListeningLayout>("v2");
  const [partError, setPartError] = useState("");

  const [allAttempts, setAllAttempts] = useState<ListeningFullTestAttempt[]>([]);
  const [drafts, setDrafts] = useState<Record<string, ListeningFullTestDraft>>({});
  const [cloudSynced, setCloudSynced] = useState(false);

  useEffect(() => {
    const localAttempts = readFullTestAttempts(userId);
    setAllAttempts(localAttempts);
    const localDrafts: Record<string, ListeningFullTestDraft> = {};
    for (const ft of listeningFullTests) {
      const draft = readFullTestDraft(userId, ft.id);
      if (draft) localDrafts[ft.id] = draft;
    }
    setDrafts(localDrafts);

    let active = true;
    fetchListeningData()
      .then((remote) => {
        if (!active || !remote.persisted) return;
        setCloudSynced(true);
        setAllAttempts(remote.attempts);
        // Cập nhật bộ đệm local với dữ liệu tài khoản từ PostgreSQL.
        for (const attempt of [...remote.attempts].reverse()) {
          saveFullTestAttempt(userId, attempt);
        }
        const mergedDrafts: Record<string, ListeningFullTestDraft> = { ...remote.drafts };
        for (const [tId, localDraft] of Object.entries(localDrafts)) {
          const remoteDraft = mergedDrafts[tId];
          if (!remoteDraft || localDraft.updatedAt > remoteDraft.updatedAt) {
            mergedDrafts[tId] = localDraft;
          }
        }
        for (const [tId, draft] of Object.entries(mergedDrafts)) {
          writeFullTestDraft(userId, tId, draft);
        }
        setDrafts(mergedDrafts);
      })
      .catch(() => {
        /* Ngoại tuyến hoặc bảng chưa migration: tiếp tục dùng localStorage. */
      });
    return () => {
      active = false;
    };
  }, [userId]);

  const activeTest = useMemo(
    () => listeningFullTests.find((ft) => ft.id === selectedTestId) ?? listeningFullTests[0],
    [selectedTestId],
  );
  const parts = useMemo(() => (activeTest ? resolveFullTestParts(activeTest) : []), [activeTest]);
  const totalQuestions = parts.reduce((sum, p) => sum + p.questions.length, 0);

  const testAttempts = useMemo(
    () => allAttempts.filter((a) => a.testId === activeTest?.id),
    [allAttempts, activeTest?.id],
  );
  const bestFullAttempt = useMemo(() => {
    const fullOnly = testAttempts.filter(
      (a) => a.isFullTest !== false && a.totalQuestions === 40,
    );
    if (!fullOnly.length) return null;
    return fullOnly.reduce((best, cur) =>
      cur.totalCorrect > best.totalCorrect ? cur : best,
    );
  }, [testAttempts]);

  const activeDraft = activeTest ? drafts[activeTest.id] : undefined;
  const draftAnsweredCount = activeDraft
    ? Object.values(activeDraft.answers).filter((v) => v.trim().length > 0).length
    : 0;

  if (!activeTest) return null;

  function togglePart(partNum: ListeningPart) {
    setPartError("");
    setSelectedParts((prev) =>
      prev.includes(partNum)
        ? prev.filter((p) => p !== partNum)
        : [...prev, partNum].sort((a, b) => a - b),
    );
  }

  function startPractice() {
    if (!selectedParts.length) {
      setPartError(
        t("Vui lòng chọn ít nhất một phần thi.", "Please select at least one Part to practise."),
      );
      return;
    }
    const query = new URLSearchParams({
      test: activeTest.id,
      mode: "practice",
      parts: selectedParts.join(","),
      layout,
      fresh: "1",
    });
    if (timeLimit) query.set("time", timeLimit);
    router.push(`/listening?${query.toString()}`);
  }

  function startFullTest() {
    const query = new URLSearchParams({
      test: activeTest.id,
      mode: "exam",
      parts: "1,2,3,4",
      time: "40",
      layout,
      fresh: "1",
    });
    router.push(`/listening?${query.toString()}`);
  }

  function resumeDraft() {
    if (!activeDraft) return;
    const query = new URLSearchParams({
      test: activeTest.id,
      mode: activeDraft.mode,
      parts: (activeDraft.selectedParts ?? [1, 2, 3, 4]).join(","),
      layout: activeDraft.layout ?? layout,
    });
    if (activeDraft.timeLimitMinutes) {
      query.set("time", String(activeDraft.timeLimitMinutes));
    }
    router.push(`/listening?${query.toString()}`);
  }

  function discardDraft() {
    clearFullTestDraft(userId, activeTest.id);
    void deleteRemoteListeningDraft(activeTest.id).catch(() => {});
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[activeTest.id];
      return next;
    });
  }

  return (
    <div className="container page-body s4-overview-page">
      {/* Bộ chọn đề thi ở đầu trang */}
      <div className="s4-test-switcher" role="tablist" aria-label={t("Chọn đề thi Listening", "Select Listening test")}>
        {listeningFullTests.map((ft) => {
          const isCurrent = ft.id === activeTest.id;
          const ftDraft = drafts[ft.id];
          const ftDraftCount = ftDraft
            ? Object.values(ftDraft.answers).filter((v) => v.trim().length > 0).length
            : 0;
          return (
            <button
              key={ft.id}
              type="button"
              role="tab"
              aria-selected={isCurrent}
              className={`s4-test-switch-card ${isCurrent ? "is-active" : ""}`}
              onClick={() => {
                setSelectedTestId(ft.id);
                setPartError("");
              }}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="s4-switch-kicker">
                  {ft.youtubeVideoId ? (
                    <>
                      <Youtube size={13} /> YouTube Audio
                    </>
                  ) : (
                    <>
                      <Headphones size={13} /> {t("Giọng đọc trình duyệt", "Browser Audio")}
                    </>
                  )}
                </span>
                {ftDraftCount > 0 && (
                  <Badge tone="amber">{ftDraftCount}/40</Badge>
                )}
              </div>
              <strong>{language === "en" ? ft.titleEn : ft.title}</strong>
              <span className="muted text-xs">
                4 Parts · 40 {t("câu hỏi", "questions")} · ~{ft.minutes} {t("phút", "min")}
              </span>
            </button>
          );
        })}
      </div>

      {/* Bố cục 2 cột kiểu Study4: Thẻ thông tin chính + Cột tóm tắt nhanh */}
      <div className="s4-overview-grid">
        <article className="panel s4-main-card">
          {/* Hashtags */}
          <div className="s4-tag-row">
            <span className="s4-hash-tag">#IELTS Academic</span>
            <span className="s4-hash-tag">#Listening</span>
            {activeTest.youtubeVideoId ? (
              <span className="s4-hash-tag is-accent">#YouTube Audio</span>
            ) : (
              <span className="s4-hash-tag">#BandCraft POC</span>
            )}
          </div>

          <h1 className="s4-test-title">
            {language === "en" ? activeTest.titleEn : activeTest.title}
          </h1>

          <div className="s4-info-pill-row">
            <span className="s4-info-pill">{t("Thông tin đề thi", "Test information")}</span>
            {bestFullAttempt && (
              <Badge tone="green">
                <Award size={12} /> {t("Điểm cao nhất:", "Best Full Test:")}{" "}
                {bestFullAttempt.totalCorrect}/{bestFullAttempt.totalQuestions} · Band{" "}
                {bestFullAttempt.estimatedBand.toFixed(1)}
              </Badge>
            )}
          </div>

          <div className="s4-meta-lines">
            <p>
              <Clock3 size={15} />
              <span>
                {t(
                  `Thời gian làm bài: 40 phút (nghe ~${activeTest.minutes} phút) | 4 phần thi | ${totalQuestions} câu hỏi`,
                  `Duration: 40 minutes (~${activeTest.minutes} min audio) | 4 Parts | ${totalQuestions} questions`,
                )}
              </span>
            </p>
            <p>
              <Layers size={15} />
              <span>
                {cloudSynced
                  ? t(
                      `Bạn đã hoàn thành ${testAttempts.length} lượt · Đã đồng bộ tài khoản`,
                      `You have completed ${testAttempts.length} ${testAttempts.length === 1 ? "attempt" : "attempts"} · Synced to your account`,
                    )
                  : t(
                      `Bạn đã hoàn thành ${testAttempts.length} lượt trên trình duyệt này`,
                      `You have completed ${testAttempts.length} ${testAttempts.length === 1 ? "attempt" : "attempts"} in this browser`,
                    )}
              </span>
              {cloudSynced && (
                <Badge tone="green">
                  <Cloud size={11} /> PostgreSQL
                </Badge>
              )}
            </p>
          </div>

          <p className="s4-scaled-note">
            {t(
              "Chú ý: để được quy đổi sang IELTS Band Score (thang điểm 9.0), vui lòng chọn chế độ làm FULL TEST.",
              "Note: to receive an estimated IELTS Band Score (9.0 scale), please choose the FULL TEST mode.",
            )}
          </p>

          {activeDraft && draftAnsweredCount > 0 && (
            <div className="s4-resume-banner" role="status">
              <div>
                <strong>
                  {t(
                    `Bạn đang có bài làm dở (${draftAnsweredCount} câu đã điền)`,
                    `You have a saved session in progress (${draftAnsweredCount} answered)`,
                  )}
                </strong>
                <span className="muted text-xs block">
                  {activeDraft.mode === "exam"
                    ? t("Chế độ Full Test", "Full Test mode")
                    : t(
                        `Chế độ Luyện tập · Part ${(activeDraft.selectedParts ?? [1, 2, 3, 4]).join(", ")}`,
                        `Practice mode · Parts ${(activeDraft.selectedParts ?? [1, 2, 3, 4]).join(", ")}`,
                      )}
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <Button type="button" onClick={resumeDraft}>
                  <Play size={14} /> {t("Tiếp tục làm bài", "Resume session")}
                </Button>
                <Button variant="ghost" type="button" onClick={discardDraft}>
                  {t("Bỏ nháp", "Discard")}
                </Button>
              </div>
            </div>
          )}

          {/* Thanh tab gạch chân kiểu Study4 */}
          <div className="s4-mode-tabs" role="tablist" aria-label={t("Chế độ luyện nghe", "Listening mode tabs")}>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "practice"}
              className={`s4-mode-tab ${activeTab === "practice" ? "is-active" : ""}`}
              onClick={() => setActiveTab("practice")}
            >
              {t("Luyện tập", "Practice")}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "full"}
              className={`s4-mode-tab ${activeTab === "full" ? "is-active" : ""}`}
              onClick={() => setActiveTab("full")}
            >
              {t("Làm full test", "Full test")}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "history"}
              className={`s4-mode-tab ${activeTab === "history" ? "is-active" : ""}`}
              onClick={() => setActiveTab("history")}
            >
              {t(`Kết quả của bạn (${testAttempts.length})`, `Your results (${testAttempts.length})`)}
            </button>
          </div>

          {/* TAB 1: Luyện tập theo từng Part */}
          {activeTab === "practice" && (
            <div className="s4-tab-body">
              <div className="s4-alert s4-alert-success">
                <Lightbulb size={18} />
                <p>
                  {t(
                    "Pro tips: Hình thức luyện tập từng phần và chọn mức thời gian phù hợp sẽ giúp bạn tập trung vào đúng dạng câu hỏi cần cải thiện mà không bị áp lực phòng thi.",
                    "Pro tip: Practising individual Parts with a custom timer helps you focus on accuracy and specific question types without full-exam pressure.",
                  )}
                </p>
              </div>

              <div className="s4-form-section">
                <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
                  <strong className="s4-field-label">
                    {t("Chọn phần thi bạn muốn làm", "Select the Parts you want to practise")}
                  </strong>
                  <div className="flex items-center gap-3 text-xs">
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => {
                        setPartError("");
                        setSelectedParts([...listeningParts]);
                      }}
                    >
                      {t("Chọn cả 4 Part", "Select all 4")}
                    </button>
                    <button
                      type="button"
                      className="text-link"
                      onClick={() => setSelectedParts([])}
                    >
                      {t("Bỏ chọn", "Clear")}
                    </button>
                  </div>
                </div>

                <div className="s4-part-checklist">
                  {parts.map((part) => {
                    const checked = selectedParts.includes(part.part);
                    const categories = partQuestionCategories(part);
                    return (
                      <label
                        key={part.id}
                        className={`s4-part-check-item ${checked ? "is-checked" : ""}`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => togglePart(part.part)}
                        />
                        <div className="s4-part-check-body">
                          <div className="flex items-center justify-between flex-wrap gap-2">
                            <strong>
                              Recording {part.part} ({part.questions.length}{" "}
                              {t("câu hỏi", "questions")})
                            </strong>
                            <span className="muted text-xs">
                              {language === "en" ? part.titleEn : part.title}
                            </span>
                          </div>
                          <div className="s4-tag-row mt-2">
                            {categories.map((cat) => (
                              <span key={cat} className="s4-hash-tag">
                                {questionCategoryMeta[cat].tag}
                              </span>
                            ))}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
                {partError && (
                  <p className="inline-warning mt-3" role="alert">
                    {partError}
                  </p>
                )}
              </div>

              <div className="s4-form-grid">
                <div className="s4-form-section">
                  <label htmlFor="s4-time-limit" className="s4-field-label">
                    {t(
                      "Giới hạn thời gian (Để trống để làm không giới hạn)",
                      "Time limit (Leave blank for untimed practice)",
                    )}
                  </label>
                  <select
                    id="s4-time-limit"
                    className="input mt-2"
                    value={timeLimit}
                    onChange={(e) => setTimeLimit(e.target.value)}
                  >
                    <option value="">{t("-- Không giới hạn thời gian --", "-- Untimed --")}</option>
                    {TIME_LIMIT_OPTIONS.map((mins) => (
                      <option key={mins} value={mins}>
                        {mins} {t("phút", "minutes")}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="s4-form-section">
                  <label htmlFor="s4-practice-layout" className="s4-field-label">
                    {t("Giao diện làm bài", "Test interface layout")}
                  </label>
                  <select
                    id="s4-practice-layout"
                    className="input mt-2"
                    value={layout}
                    onChange={(e) => setLayout(e.target.value as ListeningLayout)}
                  >
                    <option value="v2">
                      {t("IELTS Test v2 (Chuẩn thi máy · Thanh dưới)", "IELTS Test v2 (CD-IELTS · Bottom dock)")}
                    </option>
                    <option value="classic">
                      {t("Cổ điển (Sidebar câu 1–40 bên phải)", "Classic (Right-hand 1–40 sidebar)")}
                    </option>
                  </select>
                </div>
              </div>

              <div className="mt-5">
                <Button type="button" onClick={startPractice}>
                  <Play size={15} /> {t("LUYỆN TẬP", "START PRACTICE")} ({selectedParts.length * 10}{" "}
                  {t("câu", "Qs")}) <ArrowRight size={15} />
                </Button>
              </div>
            </div>
          )}

          {/* TAB 2: Làm Full Test 40 câu */}
          {activeTab === "full" && (
            <div className="s4-tab-body">
              <div className="s4-alert s4-alert-warning">
                <AlertCircle size={18} />
                <p>
                  {t(
                    "Sẵn sàng để bắt đầu làm full test? Để đạt được kết quả chính xác nhất, bạn nên dành trọn 40 phút cho cả 4 Recording (40 câu hỏi). Transcript sẽ khóa cho đến khi bạn nộp bài.",
                    "Ready to start the Full Test? For the best simulation, set aside 40 minutes for all 4 Recordings (40 questions). The transcript stays locked until submission.",
                  )}
                </p>
              </div>

              <div className="s4-form-section">
                <label htmlFor="s4-full-layout" className="s4-field-label">
                  {t("Giao diện phòng thi", "Exam interface layout")}
                </label>
                <select
                  id="s4-full-layout"
                  className="input mt-2"
                  style={{ maxWidth: 400 }}
                  value={layout}
                  onChange={(e) => setLayout(e.target.value as ListeningLayout)}
                >
                  <option value="v2">
                    {t("IELTS Test v2 (Chuẩn thi máy · Thanh dưới)", "IELTS Test v2 (CD-IELTS · Bottom dock)")}
                  </option>
                  <option value="classic">
                    {t("Cổ điển (Sidebar câu 1–40 bên phải)", "Classic (Right-hand 1–40 sidebar)")}
                  </option>
                </select>
              </div>

              <div className="mt-5">
                <Button type="button" onClick={startFullTest}>
                  <Headphones size={16} /> {t("BẮT ĐẦU THI (40 CÂU · 40 PHÚT)", "START FULL TEST (40 Qs · 40 MIN)")}{" "}
                  <ArrowRight size={15} />
                </Button>
              </div>
            </div>
          )}

          {/* TAB 3: Lịch sử làm bài của đề này */}
          {activeTab === "history" && (
            <div className="s4-tab-body">
              {testAttempts.length === 0 ? (
                <div className="s4-empty-history">
                  <History size={24} />
                  <p className="muted">
                    {t(
                      "Bạn chưa có kết quả nào cho đề này. Chọn Luyện tập hoặc Làm full test để bắt đầu.",
                      "No results recorded for this test yet. Switch to Practice or Full test to begin.",
                    )}
                  </p>
                </div>
              ) : (
                <div className="s4-history-table-wrap">
                  <table className="s4-history-table">
                    <thead>
                      <tr>
                        <th>{t("Ngày làm", "Date")}</th>
                        <th>{t("Chế độ", "Mode")}</th>
                        <th>{t("Kết quả", "Score")}</th>
                        <th>{t("Thời gian", "Time")}</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {testAttempts.slice(0, 10).map((attempt) => {
                        const isFull =
                          attempt.isFullTest !== false && attempt.totalQuestions === 40;
                        return (
                          <tr key={attempt.id}>
                            <td>
                              {new Date(attempt.completedAt).toLocaleString(
                                language === "en" ? "en-GB" : "vi-VN",
                                {
                                  day: "2-digit",
                                  month: "2-digit",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                },
                              )}
                            </td>
                            <td>
                              <div className="flex items-center flex-wrap gap-1.5">
                                <Badge tone={isFull ? "green" : "neutral"}>
                                  {isFull ? "Full Test" : t("Luyện tập", "Practice")}
                                </Badge>
                                <span className="text-xs muted">
                                  {attempt.partScores.map((p) => `P${p.part}`).join(", ")}
                                </span>
                              </div>
                            </td>
                            <td>
                              <strong>
                                {attempt.totalCorrect}/{attempt.totalQuestions}
                              </strong>{" "}
                              <span className="muted text-xs">({attempt.accuracyPct}%)</span>
                              {isFull && attempt.estimatedBand > 0 && (
                                <Badge tone="green" className="ml-2">
                                  Band {attempt.estimatedBand.toFixed(1)}
                                </Badge>
                              )}
                            </td>
                            <td className="muted">{formatDuration(attempt.elapsedSeconds)}</td>
                            <td>
                              <Link
                                href={`/listening?test=${activeTest.id}&mode=${attempt.mode}&parts=${attempt.partScores.map((p) => p.part).join(",")}&layout=${layout}&fresh=1`}
                                className="text-link text-xs"
                              >
                                <RotateCcw size={13} /> {t("Làm lại", "Retake")}
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </article>

        {/* Cột phụ bên phải: Cấu trúc 4 Recording & Điểm nổi bật */}
        <aside className="s4-side-card panel">
          <p className="eyebrow">{t("CẤU TRÚC ĐỀ THI", "TEST STRUCTURE")}</p>
          <h2 className="mt-1">{t("4 Phần · 40 Câu hỏi", "4 Parts · 40 Questions")}</h2>
          <p className="muted text-sm mt-2">
            {t(activeTest.descriptionVi, activeTest.descriptionEn)}
          </p>

          <ol className="s4-side-parts">
            {parts.map((part, idx) => (
              <li key={part.id}>
                <div className="flex items-center justify-between gap-2">
                  <strong>
                    Recording {part.part}
                  </strong>
                  <span className="text-xs muted">
                    Q{idx * 10 + 1}–{(idx + 1) * 10}
                  </span>
                </div>
                <p className="text-sm">{language === "en" ? part.titleEn : part.title}</p>
              </li>
            ))}
          </ol>

          <div className="s4-side-features">
            <p className="eyebrow mb-2">{t("TÍNH NĂNG PHÒNG THI", "EXAM FEATURES")}</p>
            <ul>
              <li>
                <CheckCircle2 size={14} />{" "}
                {t("Tự lưu đáp án khi chuyển Part", "Auto-saves answers across Parts")}
              </li>
              <li>
                <CheckCircle2 size={14} />{" "}
                {t("Cỡ chữ A-/A+ & Ghi chú nhanh", "Adjustable font size & scratchpad notes")}
              </li>
              <li>
                <CheckCircle2 size={14} />{" "}
                {t("Phân tích theo dạng câu & Làm lại câu sai", "Question-type analytics & Retake wrong")}
              </li>
              <li>
                <CheckCircle2 size={14} />{" "}
                {t("Nghe lại đúng đoạn dẫn chứng sau khi nộp", "Timestamped Play Evidence after submit")}
              </li>
            </ul>
          </div>

          <p className="muted text-xs mt-4">{activeTest.source}</p>
        </aside>
      </div>
    </div>
  );
}
