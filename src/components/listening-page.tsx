"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  FilterX,
  Headphones,
  Search,
  Sparkles,
} from "lucide-react";
import { authClient } from "@/auth/client";
import { getListeningExercise, listeningExercises } from "@/data/listening";
import {
  evaluateListeningExercise,
  listeningDifficulties,
  listeningPartMeta,
  listeningParts,
  type ListeningAttempt,
  type ListeningEvaluation,
  type ListeningExercise,
  type ListeningMode,
} from "@/domain/listening";
import { useListeningAudio } from "@/services/listening-audio";
import {
  clearListeningDraft,
  readListeningAttempts,
  readListeningDraft,
  saveListeningAttempt,
  writeListeningDraft,
} from "@/services/listening-storage";
import { ListeningPlayer } from "./listening-player";
import { ListeningQuestions } from "./listening-questions";
import { ListeningReview } from "./listening-review";
import { ListeningTranscript } from "./listening-transcript";
import { useLocale } from "./locale";
import { Badge, Button, EmptyState, Modal, PageIntro } from "./ui";

export function ListeningPage() {
  const params = useSearchParams();
  const exerciseId = params.get("exercise");
  const { data: session } = authClient.useSession();
  const userId = session?.user?.id ?? "learner";

  if (exerciseId) {
    const exercise = getListeningExercise(exerciseId);
    if (!exercise) {
      return <MissingExercise />;
    }
    return <ListeningSession key={`${userId}-${exercise.id}`} userId={userId} exercise={exercise} />;
  }

  return <ListeningLibrary userId={userId} />;
}

function MissingExercise() {
  const { t } = useLocale();
  return (
    <div className="container page-body">
      <div className="panel">
        <EmptyState
          title={t("Không tìm thấy bài nghe", "Listening exercise not found")}
          description={t(
            "Bài nghe này không có trong thư viện. Hãy quay lại danh sách để chọn một phần luyện nghe khác.",
            "This listening exercise could not be found. Return to the library to pick another set.",
          )}
          href="/listening"
          label={t("Về thư viện luyện nghe", "Back to listening library")}
        />
      </div>
    </div>
  );
}

function questionTypeTags(exercise: ListeningExercise, t: (vi: string, en: string) => string) {
  const kinds = [...new Set(exercise.questions.map((q) => q.kind))];
  return kinds.map((kind) =>
    kind === "mcq"
      ? t("Trắc nghiệm", "MCQ")
      : kind === "gap_fill"
        ? t("Điền từ", "Gap-fill")
        : t("Nối thông tin", "Matching"),
  );
}

function ListeningLibrary({ userId }: { userId: string }) {
  const { language, t } = useLocale();
  const [search, setSearch] = useState("");
  const [part, setPart] = useState("all");
  const [difficulty, setDifficulty] = useState("all");
  const [attempts, setAttempts] = useState<ListeningAttempt[]>([]);

  useEffect(() => {
    setAttempts(readListeningAttempts(userId));
  }, [userId]);

  const difficultyNames: Record<number, string> = {
    1: t("Dễ", "Easy"),
    2: t("Trung bình", "Medium"),
    3: t("Khó", "Hard"),
  };

  const bestByExercise = useMemo(() => {
    const map = new Map<string, ListeningAttempt>();
    for (const attempt of attempts) {
      const prev = map.get(attempt.exerciseId);
      if (!prev || attempt.accuracyPct > prev.accuracyPct) {
        map.set(attempt.exerciseId, attempt);
      }
    }
    return map;
  }, [attempts]);

  const filtered = useMemo(
    () =>
      listeningExercises.filter((ex) => {
        if (part !== "all" && String(ex.part) !== part) return false;
        if (difficulty !== "all" && String(ex.difficulty) !== difficulty) return false;
        const haystack = `${ex.title} ${ex.titleEn} ${ex.topic} ${ex.contextVi} ${ex.contextEn}`
          .toLocaleLowerCase("vi");
        return haystack.includes(search.trim().toLocaleLowerCase("vi"));
      }),
    [search, part, difficulty],
  );

  const completedSets = bestByExercise.size;

  return (
    <div className="container page-body">
      <PageIntro
        eyebrow={t("LUYỆN NGHE IELTS ACADEMIC · PARTS 1–4", "IELTS ACADEMIC LISTENING · PARTS 1–4")}
        title={t("Nghe chủ động, hiểu rõ từng dẫn chứng.", "Listen actively, trace every answer.")}
        description={t(
          "Chọn một bài nghe tự soạn cho bản POC. Phát bằng giọng đọc trình duyệt, tự chấm theo quy tắc IELTS và nghe lại đúng đoạn dẫn chứng sau khi nộp.",
          "Pick a curated POC listening set. Play with built-in browser audio, get IELTS-aware answer checking, and replay the exact evidence turn after submitting.",
        )}
      >
        <div className="library-count">
          <strong>{listeningExercises.length.toString().padStart(2, "0")}</strong>
          <span>
            {t("bài nghe Part 1–4", "Parts 1–4 sets")}
            <br />
            {completedSets > 0
              ? t(`đã thử ${completedSets}/${listeningExercises.length} bài`, `${completedSets}/${listeningExercises.length} attempted`)
              : t("sẵn sàng luyện ngay", "ready to practise")}
          </span>
        </div>
      </PageIntro>

      <div className="filter-bar">
        <div className="search-field">
          <Search size={18} />
          <input
            aria-label={t("Tìm kiếm bài nghe", "Search listening sets")}
            placeholder={t("Tìm chủ đề, tình huống…", "Search topics or scenarios…")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          aria-label={t("Lọc theo phần thi", "Filter by part")}
          className="input filter-select"
          value={part}
          onChange={(e) => setPart(e.target.value)}
        >
          <option value="all">{t("Tất cả Part 1–4", "All Parts 1–4")}</option>
          {listeningParts.map((p) => (
            <option key={p} value={p}>
              {t(listeningPartMeta[p].labelVi, listeningPartMeta[p].labelEn)}
            </option>
          ))}
        </select>
        <select
          aria-label={t("Lọc độ khó", "Filter by difficulty")}
          className="input filter-select"
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value)}
        >
          <option value="all">{t("Tất cả độ khó", "All difficulty levels")}</option>
          {listeningDifficulties.map((level) => (
            <option key={level} value={level}>
              {difficultyNames[level]}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center justify-between gap-3 mb-5">
        <p className="muted text-sm">
          {filtered.length} {t("bài nghe phù hợp", "matching listening sets")}
        </p>
        <span className="text-xs muted flex items-center gap-1.5">
          <Sparkles size={13} />
          {t("Tiến độ luyện nghe lưu trên trình duyệt này", "Listening history is saved locally in this browser")}
        </span>
      </div>

      {filtered.length ? (
        <div className="prompt-grid">
          {filtered.map((ex) => {
            const best = bestByExercise.get(ex.id);
            const partMeta = listeningPartMeta[ex.part];
            return (
              <article key={ex.id} className="prompt-card listening-card">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge tone="green">{t(partMeta.shortVi, partMeta.shortEn)}</Badge>
                    <Badge>{ex.topic}</Badge>
                  </div>
                  {best && (
                    <Badge tone={best.accuracyPct >= 75 ? "green" : "amber"}>
                      <CheckCircle2 size={12} /> {best.correctCount}/{best.totalCount} ({best.accuracyPct}%)
                    </Badge>
                  )}
                </div>

                <span className="prompt-type">
                  {t(partMeta.labelVi, partMeta.labelEn)}
                </span>
                <h3>{language === "en" ? ex.titleEn : ex.title}</h3>
                <p className="prompt-excerpt">
                  {t(ex.contextVi, ex.contextEn)}
                </p>

                <div className="listening-card-tags">
                  {questionTypeTags(ex, t).map((tag) => (
                    <span key={tag} className="listening-tag">
                      {tag}
                    </span>
                  ))}
                  <span className="listening-tag">
                    {ex.questions.length} {t("câu hỏi", "questions")}
                  </span>
                </div>

                <div className="prompt-card-footer">
                  <span>
                    <Clock3 size={13} /> ~{ex.minutes} {t("phút", "min")} · {difficultyNames[ex.difficulty]}
                  </span>
                  <Link href={`/listening?exercise=${ex.id}`} className="text-link">
                    <Headphones size={15} />
                    {best ? t("Nghe lại", "Practise again") : t("Bắt đầu nghe", "Start listening")}{" "}
                    <ArrowUpRight size={15} />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="panel">
          <EmptyState
            title={t("Chưa tìm thấy bài nghe phù hợp", "No matching listening sets")}
            description={t(
              "Thử từ khóa khác hoặc đặt lại bộ lọc để xem toàn bộ 4 phần luyện nghe.",
              "Try a different keyword or reset the filters to view all 4 listening sets.",
            )}
          />
          <div className="text-center pb-8">
            <Button
              variant="secondary"
              onClick={() => {
                setSearch("");
                setPart("all");
                setDifficulty("all");
              }}
            >
              <FilterX size={16} /> {t("Xóa bộ lọc", "Reset filters")}
            </Button>
          </div>
        </div>
      )}

      {attempts.length > 0 && (
        <section className="panel p-6 mt-8" aria-label={t("Lịch sử luyện nghe gần đây", "Recent listening attempts")}>
          <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
            <div>
              <p className="eyebrow">{t("LỊCH SỬ GẦN ĐÂY", "RECENT HISTORY")}</p>
              <h2 className="mt-1">{t("Các lượt nghe đã hoàn thành", "Completed listening attempts")}</h2>
            </div>
            <span className="text-xs muted">
              {t("Lưu tại trình duyệt hiện tại", "Saved on this browser")}
            </span>
          </div>
          <div className="listening-history-list">
            {attempts.slice(0, 6).map((attempt) => {
              const ex = getListeningExercise(attempt.exerciseId);
              if (!ex) return null;
              return (
                <div key={attempt.id} className="listening-history-row">
                  <div>
                    <strong>{language === "en" ? ex.titleEn : ex.title}</strong>
                    <span className="muted text-xs block">
                      {t(listeningPartMeta[ex.part].shortVi, listeningPartMeta[ex.part].shortEn)}
                      {" · "}
                      {attempt.mode === "exam" ? t("Thi thử", "Exam mode") : t("Tự luyện", "Practice mode")}
                      {" · "}
                      {new Date(attempt.completedAt).toLocaleString(language === "en" ? "en-GB" : "vi-VN", {
                        day: "2-digit",
                        month: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge tone={attempt.accuracyPct >= 75 ? "green" : "amber"}>
                      {attempt.correctCount}/{attempt.totalCount} · {attempt.accuracyPct}%
                    </Badge>
                    <Link href={`/listening?exercise=${ex.id}`} className="text-link text-xs">
                      {t("Làm lại", "Retry")} <ArrowUpRight size={14} />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

function ListeningSession({
  userId,
  exercise,
}: {
  userId: string;
  exercise: ListeningExercise;
}) {
  const { language, t } = useLocale();
  const audio = useListeningAudio(exercise);
  const [mode, setMode] = useState<ListeningMode>("practice");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [evaluation, setEvaluation] = useState<ListeningEvaluation | null>(null);
  const [transcriptVisible, setTranscriptVisible] = useState(false);
  const [focusedSegmentId, setFocusedSegmentId] = useState<string | null>(null);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  // Tải nháp đã lưu từ trình duyệt khi mở bài.
  useEffect(() => {
    const draft = readListeningDraft(userId, exercise.id);
    if (draft) {
      setAnswers(draft.answers);
      setMode(draft.mode);
    }
    setHydrated(true);
  }, [userId, exercise.id]);

  // Tự lưu nháp vào localStorage khi người học nhập câu trả lời.
  useEffect(() => {
    if (!hydrated || evaluation) return;
    writeListeningDraft(userId, exercise.id, {
      answers,
      mode,
      updatedAt: new Date().toISOString(),
    });
  }, [hydrated, evaluation, userId, exercise.id, answers, mode]);

  // Tự mở transcript nếu trình duyệt không hỗ trợ Web Speech API.
  useEffect(() => {
    if (audio.status === "unsupported") {
      setTranscriptVisible(true);
    }
  }, [audio.status]);

  const submitted = evaluation !== null;
  const partMeta = listeningPartMeta[exercise.part];
  const difficultyLabel = {
    1: t("Dễ", "Easy"),
    2: t("Trung bình", "Medium"),
    3: t("Khó", "Hard"),
  }[exercise.difficulty];

  function handleModeChange(nextMode: ListeningMode) {
    if (nextMode === mode) return;
    setMode(nextMode);
    if (nextMode === "exam") {
      setTranscriptVisible(false);
      audio.setRate(1);
    }
  }

  function finalizeSubmit() {
    audio.stop();
    const result = evaluateListeningExercise(exercise, answers);
    setEvaluation(result);
    setTranscriptVisible(true);
    setConfirmSubmit(false);
    clearListeningDraft(userId, exercise.id);

    const attempt: ListeningAttempt = {
      id: `${exercise.id}-${Date.now()}`,
      exerciseId: exercise.id,
      mode,
      answers,
      correctCount: result.correctCount,
      totalCount: result.totalCount,
      accuracyPct: result.accuracyPct,
      indicativeBand: result.indicativeBand,
      completedAt: new Date().toISOString(),
    };
    saveListeningAttempt(userId, attempt);
  }

  function handleSubmitClick() {
    const unanswered = exercise.questions.filter((q) => !(answers[q.id] ?? "").trim()).length;
    if (unanswered > 0) {
      setConfirmSubmit(true);
      return;
    }
    finalizeSubmit();
  }

  function handlePlayEvidence(segmentId: string) {
    setTranscriptVisible(true);
    setFocusedSegmentId(segmentId);
    audio.playSingleSegment(segmentId);
  }

  function handleRetry() {
    audio.stop();
    setEvaluation(null);
    setAnswers({});
    setFocusedSegmentId(null);
    setTranscriptVisible(audio.status === "unsupported");
    clearListeningDraft(userId, exercise.id);
  }

  const unansweredCount = exercise.questions.filter(
    (q) => !(answers[q.id] ?? "").trim(),
  ).length;

  return (
    <div className="container page-body listening-session-page">
      <Link href="/listening" className="back-link">
        <ArrowLeft size={15} /> {t("Về thư viện luyện nghe", "Back to listening library")}
      </Link>

      <div className="listening-session-head">
        <div>
          <div className="flex items-center flex-wrap gap-2 mb-3">
            <Badge tone="green">{t(partMeta.labelVi, partMeta.labelEn)}</Badge>
            <Badge>{exercise.topic}</Badge>
            <Badge>{difficultyLabel}</Badge>
            <Badge>
              <Clock3 size={12} /> ~{exercise.minutes} {t("phút", "min")}
            </Badge>
          </div>
          <h1>{language === "en" ? exercise.titleEn : exercise.title}</h1>
          <p className="muted mt-2">{t(exercise.contextVi, exercise.contextEn)}</p>
        </div>

        {!submitted && (
          <div className="listening-mode-switch" role="group" aria-label={t("Chế độ luyện nghe", "Listening mode")}>
            <button
              type="button"
              className={`listening-tab ${mode === "practice" ? "is-active" : ""}`}
              aria-pressed={mode === "practice"}
              onClick={() => handleModeChange("practice")}
            >
              {t("Tự luyện", "Practice")}
            </button>
            <button
              type="button"
              className={`listening-tab ${mode === "exam" ? "is-active" : ""}`}
              aria-pressed={mode === "exam"}
              onClick={() => handleModeChange("exam")}
            >
              {t("Thi thử", "Exam")}
            </button>
          </div>
        )}
      </div>

      <ListeningPlayer
        exercise={exercise}
        audio={audio}
        mode={mode}
        submitted={submitted}
      />

      <div className="listening-layout">
        <div className="listening-main-col">
          {submitted && evaluation ? (
            <ListeningReview
              exercise={exercise}
              evaluation={evaluation}
              audioSupported={audio.status !== "unsupported"}
              activeEvidenceSegmentId={focusedSegmentId}
              onPlayEvidence={handlePlayEvidence}
              onRetry={handleRetry}
            />
          ) : (
            <ListeningQuestions
              exercise={exercise}
              answers={answers}
              onChange={(questionId, value) =>
                setAnswers((prev) => ({ ...prev, [questionId]: value }))
              }
              onSubmit={handleSubmitClick}
            />
          )}
        </div>

        <aside className="listening-side-col">
          <ListeningTranscript
            exercise={exercise}
            mode={mode}
            submitted={submitted}
            visible={transcriptVisible}
            onToggleVisible={() => setTranscriptVisible((prev) => !prev)}
            activeSegmentIndex={audio.activeSegmentIndex}
            focusedSegmentId={focusedSegmentId}
            evaluatedItems={evaluation?.items ?? null}
            audioSupported={audio.status !== "unsupported"}
            onPlaySegment={(index) => {
              setFocusedSegmentId(exercise.transcript[index]?.id ?? null);
              audio.playFrom(index);
            }}
          />
          <p className="muted text-xs mt-3">{exercise.source}</p>
        </aside>
      </div>

      <Modal
        open={confirmSubmit}
        onClose={() => setConfirmSubmit(false)}
        title={t("Nộp bài khi còn câu trống?", "Submit with unanswered questions?")}
      >
        <p className="muted">
          {t(
            `Bạn còn ${unansweredCount} câu chưa trả lời. Bạn vẫn muốn nộp bài để xem đáp án và dẫn chứng chứ?`,
            `You still have ${unansweredCount} unanswered ${unansweredCount === 1 ? "question" : "questions"}. Submit anyway to view answers and evidence?`,
          )}
        </p>
        <div className="flex justify-end gap-3 mt-6">
          <Button variant="secondary" type="button" onClick={() => setConfirmSubmit(false)}>
            {t("Quay lại làm tiếp", "Keep answering")}
          </Button>
          <Button type="button" onClick={finalizeSubmit}>
            {t("Nộp bài ngay", "Submit now")}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
