"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock3, FileText } from "lucide-react";
import { useLearning } from "@/components/learning-provider";
import { useLocale } from "@/components/locale";
import { Button, EmptyState } from "@/components/ui";
import { useCatalog } from "@/components/catalog-provider";
import { countWords, elapsedTime, formatTime, type Submission } from "@/domain/models";
import { httpEvaluator } from "@/services/http-evaluator";

export default function GradingPage() {
  const { state, ready, dispatch } = useLearning();
  const { getPrompt } = useCatalog();
  const { t } = useLocale();
  const router = useRouter();
  const draft = state.draft;
  const [error, setError] = useState("");
  const [finishedId, setFinishedId] = useState("");
  const pending = useRef(false);
  const mounted = useRef(false);
  const evaluated = useRef<Submission | null>(null);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const grade = useCallback(async () => {
    if (!draft?.submittedAt || pending.current) return;
    pending.current = true;
    setError("");
    try {
      const submission = evaluated.current?.id === draft.id ? evaluated.current : {
        id: draft.id,
        promptId: draft.promptId,
        essay: draft.essay,
        createdAt: draft.submittedAt,
        elapsedSeconds: elapsedTime(draft),
        mode: draft.mode,
        revisionOf: draft.revisionOf,
        evaluation: await httpEvaluator.evaluate(draft.essay, draft.promptId),
        isDemo: false,
      };
      // Keep a completed result for a save retry without charging another inference.
      evaluated.current = submission;
      if (!dispatch({ type: "submission/record", submission, snapshot: draft }))
        throw new Error(t("Chưa lưu được báo cáo. Hãy giữ trang này mở và thử lại.", "The report could not be saved. Keep this page open and try again."));
      if (mounted.current) {
        setFinishedId(submission.id);
        router.replace(`/reports/${submission.id}`);
      }
    } catch (problem) {
      if (mounted.current) setError(problem instanceof Error ? problem.message : t("Chưa chấm được bài.", "The essay could not be graded."));
    } finally {
      pending.current = false;
    }
  }, [dispatch, draft, router, t]);

  const startedFor = useRef("");
  useEffect(() => {
    if (!ready || !draft?.submittedAt || startedFor.current === draft.id) return;
    startedFor.current = draft.id;
    void grade();
  }, [draft, grade, ready]);

  if (!ready || finishedId) return <div className="container loading-screen" role="status">{t("Đang mở kết quả…", "Opening your result…")}</div>;
  if (!draft?.submittedAt) return (
    <div className="container page-body">
      <div className="panel">
        <EmptyState title={t("Bạn chưa có bài chờ chấm", "No essay awaiting grading")} description={t("Nộp bài từ phòng viết để bắt đầu chấm.", "Submit an essay from the writing room to start grading.")} href="/library" label={t("Khám phá thư viện đề", "Browse the prompt library")} />
      </div>
    </div>
  );

  return (
    <div className="container page-body">
      <section className="panel mx-auto max-w-xl p-6 sm:p-10">
        <FileText size={24} aria-hidden="true" />
        <p className="muted mt-3">{getPrompt(draft.promptId)?.title ?? t("Bài viết của bạn", "Your essay")}</p>
        <h1 className="mt-2">{error ? t("Chưa có kết quả chấm", "Grading is incomplete") : t("Đã nộp bài, đang chờ chấm", "Essay submitted, grading in progress")}</h1>
        <p className="muted mt-3"><Clock3 size={16} className="inline mr-2" aria-hidden="true" />{t("Thời gian làm bài", "Writing time")} {formatTime(elapsedTime(draft))} · {countWords(draft.essay)} {t("từ", "words")}</p>
        {error ? (
          <>
            <p className="inline-warning mt-5" role="alert">{error}</p>
            <p className="muted mt-3">{t("Bài đã nộp được lưu trong tài khoản. Bạn có thể chấm lại sau trên trình duyệt này.", "Your submitted essay is saved in your account. You can retry grading later in this browser.")}</p>
            <div className="flex flex-wrap gap-3 mt-4">
              <Button onClick={() => void grade()}>{evaluated.current ? t("Thử lưu lại", "Retry saving") : t("Chấm lại bài đã nộp", "Retry grading")}</Button>
              <Button variant="secondary" onClick={() => {
                if (dispatch({ type: "draft/archive" })) router.replace("/library");
              }}>{t("Giữ bài và về thư viện", "Keep essay and return to library")}</Button>
            </div>
          </>
        ) : <p className="mt-5 border-t pt-4" role="status">{t("Đồng hồ đã dừng. Chấm bài có thể mất vài phút. Hãy giữ tab này mở.", "The timer has stopped. Grading may take a few minutes. Keep this tab open.")}</p>}
      </section>
    </div>
  );
}
