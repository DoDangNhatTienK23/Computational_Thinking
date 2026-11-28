"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Clock3,
  Quote,
  Check,
  CheckCircle2,
  Eye,
  PenLine,
  Lightbulb,
} from "lucide-react";
import { useLearning } from "./learning-provider";
import { useLocale } from "./locale";
import { Badge, Button, EmptyState, Modal } from "./ui";
import { useCatalog } from "./catalog-provider";
import { countWords, criteria, levels, paragraphs } from "@/domain/models";
import { practiceSessionState } from "@/domain/learning";
import { practiceLevel } from "@/domain/level";
import { practiceFindings, validWeek } from "@/domain/roadmap";

export function PracticeSession() {
  const params = useSearchParams();
  const { ready } = useLearning();
  if (!ready) return null;
  return <PracticeSessionContent key={params.toString()} />;
}
function PracticeSessionContent() {
  const params = useSearchParams();
  const { state, dispatch, storageError } = useLearning();
  const { language, t } = useLocale();
  const { getExercise } = useCatalog();
  const router = useRouter();
  const submissionId = params.get("submission");
  const submission = state.submissions.find((s) => s.id === submissionId);
  const requestedFinding = params.get("finding");
  const findings = submission ? practiceFindings(submission) : [];
  const finding = requestedFinding ? findings.find((f) => f.id === requestedFinding) : findings[0];
  const session = practiceSessionState(
    state,
    submissionId ?? "",
    finding?.id ?? "",
  );
  const previous = session.previous;
  const draftKey = `${submissionId}:${finding?.id}`;
  const [response, setResponse] = useState(session.response);
  const [checks, setChecks] = useState(session.checks);
  const [showExample, setShowExample] = useState(false);
  const [complete, setComplete] = useState(session.complete);
  const [saveError, setSaveError] = useState("");
  const [pendingStatus, setPendingStatus] = useState<"saved" | "skipped" | null>(null);
  function changeResponse(value: string) {
    setResponse(value);
    setChecks([false, false, false]);
    dispatch({ type: "practice/draft", key: draftKey, response: value });
  }
  if (!submission || !finding)
    return (
      <div className="container page-body">
        <div className="panel">
          <EmptyState
            title={t("Chọn một điểm để luyện trước nhé", "Choose a point to practise first")}
            description={t("Mở một báo cáo, đọc dẫn chứng và chọn “Luyện điểm này” để nhận bài tập phù hợp.", "Open a report, read the evidence and choose Practise this point to open the matching exercise.")}
            href="/reports"
            label={t("Mở báo cáo phản hồi", "Open a feedback report")}
          />
        </div>
      </div>
    );
  const week = params.get("week");
  const plan = week && validWeek(week) ? state.roadmapPlans[week] : undefined;
  const activity = plan?.activities.find((item) => item.kind === "practice" && item.submissionId === submission.id && item.findingId === finding.id);
  const assigned = practiceLevel(state, submission, finding);
  const level = activity?.level ?? assigned.level;
  const exercise = getExercise(finding.skill, level);
  if (!exercise)
    return (
      <div className="container page-body">
        <div className="panel">
          <EmptyState
            title={t("Bài luyện này tạm thời chưa có", "This exercise is not available right now")}
            description={t("Ngân hàng bài luyện chưa có bài đang mở cho kỹ năng và mức này.", "There is no published exercise for this skill and level yet.")}
            href="/plan"
            label={t("Về lộ trình", "Back to your plan")}
          />
        </div>
      </div>
    );
  const target = (activity?.level && plan ? plan.targetBand : state.profile.targetBand).toFixed(1);
  const targeted = Boolean(finding.evidence && (finding.suggestion || (finding.paragraph && finding.action)));
  const paragraph = targeted && finding.paragraph ? paragraphs(submission.essay)[finding.paragraph - 1] : undefined;
  const start = finding.offset ?? paragraph?.indexOf(finding.evidence) ?? -1;
  const end = start + finding.evidence.length;
  const context = start >= 0 && paragraph?.slice(start, end) === finding.evidence ? paragraph : undefined;
  const original = submission.evaluation.mistralFeedback?.feedback[finding.criterion];
  const translation = submission.evaluation.mistralFeedback?.translations[finding.criterion];
  const localized = language === "vi" && original === finding.explanation && finding.evidence
    ? translation?.split("\n").find((line) => line.includes(finding.evidence) && (!finding.suggestion || line.includes(finding.suggestion)))
    : undefined;
  const explanation = localized?.replace(/^[-*]\s+/, "") ?? (language === "en" ? finding.explanationEn : undefined) ?? finding.explanation;
  const applyAgain = {
    foundation: t("Áp dụng cách sửa vào một câu đơn mới.", "Apply the change in a new simple sentence."),
    developing: t("Áp dụng cách sửa trong một ngữ cảnh khác và kiểm tra lại nghĩa.", "Apply the change in a different context and check the meaning."),
    advanced: t("Áp dụng cách sửa trong một đoạn ngắn và giải thích vì sao cách viết đó phù hợp với đoạn.", "Apply the change in a short paragraph and explain why it fits."),
  }[level];
  const checklist = targeted ? [
    t("Tôi đã sửa đúng cụm hoặc câu được nêu trong nhận xét.", "I addressed the phrase or sentence in the feedback."),
    t("Tôi đã đọc lại để chắc rằng cách sửa phù hợp ngữ cảnh.", "I checked that the revision fits the context."),
    t("Tôi đã thử áp dụng cách sửa vào một câu khác.", "I applied the same change in another sentence."),
  ] : exercise.checklist;
  const levelReason = {
    feedback: t("Mức luyện lấy theo nhận xét cho bài viết này.", "Level taken from the feedback on this essay."),
    score: t(`Mức luyện dựa trên điểm ${finding.criterion} của bài viết này.`, `Level based on this essay's ${finding.criterion} score.`),
    target: t(`Chưa có đánh giá trình độ; mức luyện dựa trên band mục tiêu ${target} của bạn.`, `No proficiency assessment yet; level based on your target band ${target}.`),
  }[assigned.source];
  const enough = countWords(response) >= 15;
  function saveStatus() {
    if (!pendingStatus) return;
    const saved = dispatch({ type: "practice/status", key: draftKey, status: pendingStatus });
    if (!saved) {
      setSaveError(t("Chưa lưu được trạng thái trên thiết bị. Câu trả lời vẫn ở trong tab này; hãy thử lại.", "The status could not be saved on this device. Your answer is still in this tab; please try again."));
      return;
    }
    router.push("/plan");
  }
  function finish() {
    if (!enough || !checks.every(Boolean) || !submission || !finding) return;
    const saved = dispatch({
      type: "practice/complete",
      attempt: {
        id: previous?.id ?? crypto.randomUUID(),
        submissionId: submission.id,
        findingId: finding.id,
        response,
        checks,
        completedAt: new Date().toISOString(),
      },
    });
    if (!saved) {
      setSaveError(
        t("Bài luyện đang được giữ trong tab này, chưa lưu trên thiết bị. Hãy xuất bản sao hoặc thử lại.", "Your practice is held in this tab but was not saved on the device. Export a backup or try again."),
      );
      return;
    }
    setSaveError("");
    setComplete(true);
  }
  return (
    <div className="container page-body practice-page">
      <Link href={`/reports/${submission.id}`} className="back-link">
        <ArrowLeft size={15} /> {t("Trở lại dẫn chứng trong bài", "Back to the essay evidence")}
      </Link>
      <div className="practice-intro">
        <div className="flex items-center justify-center gap-2">
          <Badge tone="green">{criteria[finding.criterion].name}</Badge>
          <Badge>{t(`Mức ${levels[level].name}`, `${levels[level].nameEn} level`)}</Badge>
          <Badge>
            <Clock3 size={12} /> {t("Khoảng 5 phút", "About 5 minutes")}
          </Badge>
          {submission.isDemo && <Badge tone="amber">{t("Từ bài mẫu", "From a sample essay")}</Badge>}
          {!complete && state.practiceStatuses[draftKey] && <Badge>{state.practiceStatuses[draftKey] === "saved" ? t("Đã lưu để làm sau", "Saved for later") : t("Đã bỏ qua", "Skipped")}</Badge>}
        </div>
        <h1>{exercise.title}</h1>
        <p>{exercise.intro}</p>
      </div>
      {saveError && (
        <p className="inline-warning mb-4" role="alert">{saveError}</p>
      )}
      {complete ? (
        <div className="practice-complete panel">
          <span className="complete-icon">
            <CheckCircle2 size={36} strokeWidth={1.4} />
          </span>
          <p className="eyebrow">{t("MỘT BƯỚC NHỎ ĐÃ HOÀN THÀNH", "ONE SMALL STEP COMPLETED")}</p>
          <h2>{t("Bạn đã tự làm, tự đọc và tự rà soát.", "You wrote, read and reviewed your own answer.")}</h2>
          <p className="muted">
            {t("Hoàn thành bài luyện ghi nhận nỗ lực của bạn. Chất lượng và khả năng áp dụng cần được kiểm tra thêm, chưa đồng nghĩa kỹ năng đã thành thạo.", "Completing a practice records your effort. Quality and transfer need further checks; completion does not establish skill mastery.")}
          </p>
          <div className="completed-response essay-font" lang="en">
            {response}
          </div>
          <div className="transfer-card">
            <Lightbulb size={21} />
            <div>
              <strong>{t("Thử trên một tình huống mới, không xem gợi ý", "Try a new situation without hints")}</strong>
              <p lang="en">{exercise.transferPrompt}</p>
            </div>
          </div>
          <div className="flex flex-wrap justify-center gap-3 mt-6">
            <Link
              href={`/workspace?prompt=${submission.promptId}&revision=${submission.id}`}
              className="btn btn-primary"
            >
              <PenLine size={16} /> {t("Áp dụng để tự sửa bài", "Apply it in your revision")}
            </Link>
            <Link href="/library" className="btn btn-secondary">
              {t("Thử với một đề mới", "Try a new prompt")} <ArrowRight size={16} />
            </Link>
            {activity && <Link href="/plan" className="btn btn-secondary">{t("Về lộ trình học", "Back to the learning plan")}</Link>}
            <Button variant="ghost" onClick={() => setComplete(false)}>
              {t("Luyện lại", "Practise again")}
            </Button>
          </div>
        </div>
      ) : (
        <div className="practice-grid">
          <aside>
            <div className="panel practice-context">
              <span className="eyebrow">{t("VÌ SAO BẠN LUYỆN ĐIỀU NÀY?", "WHY PRACTISE THIS?")}</span>
              <h3 className="mt-3 mb-4">{finding.title}</h3>
              {finding.evidence && <blockquote className="evidence-quote" lang="en">
                <Quote size={17} />
                <p>{context ? <>{context.slice(0, start)}<mark>{finding.evidence}</mark>{context.slice(end)}</> : finding.evidence}</p>
              </blockquote>}
              <p className="muted whitespace-pre-line mt-4">{explanation}</p>
              <p className="muted text-sm mt-3">{levelReason}</p>
            </div>
            <div className="practice-steps">
              <p className="eyebrow">{t("BA BƯỚC ĐỂ THỬ", "THREE STEPS TO TRY")}</p>
              {exercise.steps.map((step, i) => (
                <div key={step}>
                  <span>{i + 1}</span>
                  <p>{step}</p>
                </div>
              ))}
            </div>
            <div className="practice-steps">
              <p className="eyebrow">{t("TRỌNG TÂM Ở MỨC NÀY", "FOCUS AT THIS LEVEL")}</p>
              {exercise.focus.map((point, i) => (
                <div key={point}>
                  <span>{i + 1}</span>
                  <p>{point}</p>
                </div>
              ))}
              {exercise.references?.map((reference) => (
                <a key={reference.url} className="text-link text-xs" href={reference.url} target="_blank" rel="noreferrer">
                  {reference.label}
                </a>
              ))}
            </div>
          </aside>
          <section className="panel practice-work">
            <div className="pane-label">
              <PenLine size={15} /> {t("ĐẾN LƯỢT BẠN", "YOUR TURN")}{" "}
              <span className="text-xs muted ml-auto">{t("Viết bằng tiếng Anh", "Write in English")}</span>
            </div>
            {targeted && <div className="px-6 pt-4 text-sm">
              <p>{t("Sửa câu có cụm được trích dẫn.", "Revise the sentence containing the quoted phrase.")} {applyAgain}</p>
              {finding.action && <p className="mt-2">{finding.action}</p>}
              {finding.suggestion && <p className="mt-2"><strong>{t("Gợi ý", "Suggestion")} </strong><span lang="en">{finding.suggestion}</span></p>}
            </div>}
            <textarea
              aria-label={t("Câu trả lời bài luyện", "Practice response")}
              lang="en"
              className="practice-editor essay-font"
              placeholder={targeted ? t("Viết câu đã sửa và một câu mới…", "Write the revised sentence and a new one…") : exercise.starter}
              value={response}
              maxLength={10000}
              onChange={(e) => changeResponse(e.target.value)}
            />
            <div className="flex justify-between items-center px-6 pb-5">
              <span className="text-xs muted">
                {countWords(response)} {t("từ · tối thiểu 15 từ để tự rà soát", "words · at least 15 words for self-review")}
              </span>
              <button
                className="text-link text-xs"
                onClick={() => setShowExample((v) => !v)}
                aria-expanded={showExample}
              >
                <Eye size={14} />
                {showExample ? t("Ẩn ví dụ", "Hide example") : t("Xem một ví dụ khác", "See a different example")}
              </button>
            </div>
            {showExample && (
              <div className="exercise-example">
                <span className="micro-label">
                  {t("VÍ DỤ MINH HỌA Ở CHỦ ĐỀ KHÁC", "EXAMPLE FROM A DIFFERENT TOPIC")}
                </span>
                <p className="essay-font whitespace-pre-line" lang="en">
                  {exercise.example}
                </p>
                <span className="text-xs muted">
                  {t("Tham khảo cách phát triển ý; hãy tự viết nội dung của bạn.", "Use this to understand development, then write your own content.")}
                </span>
              </div>
            )}
            <div className="flex flex-wrap justify-end gap-3 px-6 pb-5">
              <Button variant="secondary" onClick={() => { setSaveError(""); setPendingStatus("saved"); }}>{t("Lưu để làm sau", "Save for later")}</Button>
              <Button variant="ghost" onClick={() => { setSaveError(""); setPendingStatus("skipped"); }}>{t("Bỏ qua", "Skip")}</Button>
            </div>
            <div className="self-review">
              <h3>
                <CheckCircle2 size={18} /> {t("Tự đọc lại trước khi hoàn thành", "Review your answer before finishing")}
              </h3>
              <p className="muted text-sm mb-4">
                {t("Đây là tự đánh giá theo hướng dẫn, không phải kết quả chấm tự động.", "This is guided self-review, not an automated assessment.")}
              </p>
              {checklist.map((item, i) => (
                <label key={item} className="checklist-item">
                  <input
                    type="checkbox"
                    checked={checks[i]}
                    onChange={(e) =>
                      setChecks((values) =>
                        values.map((v, index) =>
                          index === i ? e.target.checked : v,
                        ),
                      )
                    }
                  />
                  <span>{item}</span>
                </label>
              ))}
              {storageError && (
                <p role="alert" className="inline-warning mt-3">
                  {storageError}
                </p>
              )}
              <Button
                onClick={finish}
                disabled={!enough || !checks.every(Boolean)}
                className="w-full mt-6"
              >
                <Check size={16} />
                {t("Hoàn thành & chọn bước tiếp theo", "Finish & choose your next step")}
              </Button>
            </div>
          </section>
        </div>
      )}
      <Modal open={pendingStatus !== null} onClose={() => setPendingStatus(null)} title={pendingStatus === "saved" ? t("Lưu bài luyện để làm sau?", "Save this practice for later?") : t("Bỏ qua bài luyện này?", "Skip this practice?")}>
        <p className="muted">{pendingStatus === "saved"
          ? t("Bài luyện và câu trả lời nháp sẽ được giữ trên thiết bị này. Bạn sẽ trở về lộ trình để tiếp tục sau.", "This practice and your draft answer will be kept on this device. You will return to your plan to continue later.")
          : t("Bài luyện sẽ được đánh dấu bỏ qua trong lộ trình. Câu trả lời nháp vẫn được giữ; bạn có thể mở lại sau.", "This practice will be marked skipped in your plan. Your draft answer is kept so you can reopen it later.")}</p>
        {saveError && <p className="inline-warning mt-3" role="alert">{saveError}</p>}
        <div className="flex justify-end gap-3 mt-6"><Button variant="secondary" onClick={() => setPendingStatus(null)}>{t("Tiếp tục làm", "Keep practising")}</Button><Button onClick={saveStatus}>{pendingStatus === "saved" ? t("Lưu và về lộ trình", "Save and return to plan") : t("Bỏ qua và về lộ trình", "Skip and return to plan")}</Button></div>
      </Modal>
    </div>
  );
}
