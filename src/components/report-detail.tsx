"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Quote,
  Lightbulb,
  ThumbsUp,
  ThumbsDown,
  Flag,
  Check,
  FilePenLine,
  Trash2,
  Clock3,
  FileText,
  Download,
  ChevronRight,
  AlertTriangle,
} from "lucide-react";
import { useLearning } from "./learning-provider";
import { useSubmissions } from "./submissions-provider";
import { GradingStatus, LoadFailed } from "./grading-status";
import type { LimitationId } from "@/domain/submissions";
import { useLocale } from "./locale";
import { InlineReport } from "./inline-report";
import { Badge, Button, EmptyState, Modal } from "./ui";
import {
  criteria,
  criterionIds,
  countWords,
  paragraphs,
  formatDate,
  type CriterionId,
  type Finding,
} from "@/domain/models";
import { useCatalog } from "./catalog-provider";
import { PracticeApiError, refreshRoadmap } from "@/services/practice-api";
import { systemText } from "@/domain/system-text";

const limitationTexts: Record<LimitationId, [string, string]> = {
  uncalibrated: ["Mô hình thử nghiệm, chưa hiệu chuẩn với giám khảo.", "Experimental model, not calibrated against examiners."],
  no_offtopic_check: ["Bài này không được kiểm tra lạc đề.", "This essay was not checked for relevance to the question."],
  offtopic_ai_check: ["AI chỉ kiểm tra lạc đề ở mức cơ bản và có thể bỏ sót.", "The AI relevance check is basic and can miss off-topic essays."],
  off_topic_suspected: ["AI nhận thấy bài có thể lạc đề.", "The AI found that the essay may be off topic."],
  short_essay: ["Bài dưới 250 từ nên kết quả kém tin cậy.", "The essay is under 250 words, so the result is less reliable."],
  no_quotes: ["AI không trích đoạn nào cụ thể trong bài.", "The AI did not quote any specific passage."],
  basic_checks: ["Chỉ kiểm tra cơ bản: không chấm band, không đánh giá nội dung.", "Basic checks only: no band and no judgement of content."],
};
const confidenceTexts = { low: ["thấp", "low"], medium: ["trung bình", "medium"], high: ["cao", "high"] } as const;

function HighlightedText({
  text,
  evidence,
}: {
  text: string;
  evidence?: string;
}) {
  if (!evidence || !text.includes(evidence)) return <>{text}</>;
  const at = text.indexOf(evidence);
  return (
    <>
      {text.slice(0, at)}
      <mark>{evidence}</mark>
      {text.slice(at + evidence.length)}
    </>
  );
}
export function ReportDetail({ id }: { id: string }) {
  const { submissions, attempts, markViewed } = useLearning();
  // Báo cáo mẫu: đánh giá chỉ giữ trên màn hình này.
  const [sampleVotes, setSampleVotes] = useState<Record<string, { rating: "helpful" | "unhelpful" | null; reported: boolean; note: string }>>({});
  const { records, open, remove, rate: sendRating } = useSubmissions();
  const record = records.find((item) => item.id === id);
  const [busy, setBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  /** Mã bài đã hỏi máy chủ xong, và việc hỏi đó có lỗi kết nối hay không. */
  const [looked, setLooked] = useState({ id: "", failed: false });
  const [attempt, setAttempt] = useState(0);
  const { getPrompt } = useCatalog();
  const { language, t } = useLocale();
  const router = useRouter();
  const params = useSearchParams();
  const requestedCriterion = params.get("criterion") as CriterionId;
  const [criterion, setCriterion] = useState<CriterionId>(
    criterionIds.includes(requestedCriterion) ? requestedCriterion : "TR",
  );
  useEffect(() => {
    if (criterionIds.includes(requestedCriterion)) {
      setCriterion(requestedCriterion);
    }
  }, [requestedCriterion]);
  const [findingId, setFindingId] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);
  const [note, setNote] = useState("");
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [roadmapError, setRoadmapError] = useState("");
  const [mobileTab, setMobileTab] = useState("feedback");
  const submission = submissions.find((s) => s.id === id);
  // Mở báo cáo thì hỏi lại máy chủ: ghi nhận đã xem, và tìm bài mới nộp ở thiết bị khác.
  const sample = !!submission?.isDemo;
  useEffect(() => {
    if (sample) return;
    void open(id).then(() => { setLooked({ id, failed: false }); markViewed(id); }, () => setLooked({ id, failed: true }));
  }, [id, sample, open, attempt, markViewed]);
  useEffect(() => {
    if (submission?.evaluation.provider === "local-mistral" && criterionIds.includes(requestedCriterion)) {
      document.getElementById(`criterion-${requestedCriterion}`)?.scrollIntoView({ block: "start" });
    }
  }, [requestedCriterion, submission?.evaluation.provider]);
  if (!submission && record && !record.report) return <GradingStatus record={record} />;
  if (!submission && !record && looked.id === id && looked.failed)
    return <LoadFailed onRetry={() => { setLooked({ id: "", failed: false }); setAttempt((value) => value + 1); }} />;
  if (!submission && (record || looked.id !== id))
    return <div className="container loading-screen" role="status">{t("Đang mở báo cáo…", "Opening the report…")}</div>;
  if (!submission)
    return (
      <div className="container page-body">
        <div className="panel">
          <EmptyState
            title={t("Không tìm thấy bài viết", "Essay not found")}
            description={t("Bài có thể đã bị xóa hoặc không thuộc tài khoản này.", "The essay may have been deleted or does not belong to this account.")}
            href="/writing/history"
            label={t("Về danh sách bài viết", "Back to essay history")}
          />
        </div>
      </div>
    );
  const prompt = getPrompt(submission.promptId);
  const localAI = submission.evaluation.provider === "local-mistral";
  const mistral = submission.evaluation.mistralFeedback;
  const translated = language === "vi" ? mistral?.translations : undefined;
  const summary = translated?.overall || mistral?.feedback.overall || submission.evaluation.summary;
  const improvement = translated?.improvement || mistral?.feedback.improvement;
  const hasBreakdown = localAI && submission.evaluation.findings.some((finding) => finding.aspect);
  const findings = submission.evaluation.findings.filter(
    (f) => f.criterion === criterion,
  );
  const priorities = [...submission.evaluation.findings]
    .sort((a, b) => Number(a.kind === "reflection") - Number(b.kind === "reflection"))
    .slice(0, 3);
  const selected = findings.find((f) => f.id === findingId) ?? findings[0];
  const completed =
    selected &&
    attempts.some(
      (a) => a.status === "done" && a.feedback?.id === selected.id,
    );
  const suggested = attempts.filter((a) => a.feedback?.submissionId === id && a.status !== "skipped" && a.content);
  const practiceHref = (findingKey: string) => sample ? `/writing/practice?sample=${findingKey}` : `/writing/practice?feedback=${findingKey}`;
  const ratings = record?.report?.ratings ?? {};
  /** Báo cáo thật lưu đánh giá trên máy chủ. */
  function ratingOf(findingKey: string) {
    const saved = submission!.isDemo ? sampleVotes[findingKey] : ratings[findingKey];
    return { rating: saved?.rating ?? null, reported: saved?.reported ?? false, note: saved?.note ?? "" };
  }
  const vote = selected ? ratingOf(selected.id) : null;
  async function rate(choice: "helpful" | "unhelpful" | "issue", finding = selected) {
    if (!finding || busy) return;
    setFindingId(finding.id);
    if (submission!.isDemo) {
      const previous = ratingOf(finding.id);
      setSampleVotes({ ...sampleVotes, [finding.id]: choice === "issue" ? { ...previous, reported: true, note } : { ...previous, rating: choice } });
      setFeedbackMessage(t("Đây là báo cáo mẫu nên phản hồi không được lưu.", "This is a sample report, so feedback is not saved."));
      setIssueOpen(false);
      return;
    }
    setBusy(true);
    setFeedbackMessage("");
    try {
      await sendRating(id, finding.id, choice === "issue" ? { report: true, note } : { rating: choice });
      setFeedbackMessage(t("Cảm ơn phản hồi.", "Thank you for your feedback."));
      setIssueOpen(false);
    } catch {
      setFeedbackMessage(t("Chưa gửi được phản hồi. Hãy kiểm tra kết nối và thử lại.", "Your feedback was not sent. Check your connection and try again."));
    } finally {
      setBusy(false);
    }
  }
  async function deleteEssay() {
    setBusy(true);
    setDeleteError("");
    try {
      await remove(id);
      router.push("/writing/history");
    } catch {
      setDeleteError(t("Chưa xóa được bài. Hãy kiểm tra kết nối và thử lại.", "The essay was not deleted. Check your connection and try again."));
      setBusy(false);
    }
  }
  function inlineActions(finding: Finding) {
    const saved = ratingOf(finding.id);
    return <div className="annotation-actions feedback-votes">
      <div>
        <Link className="text-link" href={practiceHref(finding.id)}>{t("Luyện điểm này", "Practise this point")}</Link>
        <button aria-pressed={saved.rating === "helpful"} disabled={busy} onClick={() => rate("helpful", finding)}>{t("Hữu ích", "Helpful")}</button>
        <button aria-pressed={saved.rating === "unhelpful"} disabled={busy} onClick={() => rate("unhelpful", finding)}>{t("Không hữu ích", "Not helpful")}</button>
        <button aria-pressed={saved.reported} onClick={() => { setFindingId(finding.id); setNote(saved.note); setFeedbackMessage(""); setIssueOpen(true); }}>{saved.reported ? t("Đã báo lỗi", "Issue reported") : t("Báo lỗi chấm", "Report an assessment issue")}</button>
      </div>
      {findingId === finding.id && feedbackMessage && <p role="status">{feedbackMessage}</p>}
    </div>;
  }
  function exportReport() {
    const s = submission!;
    const scores = criterionIds.map((key) => `${key}: ${s.evaluation.scores[key] ?? "—"}`).join(" · ");
    const notes = s.evaluation.findings.map((f) => [
      `${f.criterion} · ${f.title}`,
      f.paragraph ? `${t("Đoạn", "Paragraph")} ${f.paragraph}: ${f.evidence}` : `${t("Dẫn chứng", "Evidence")}: ${f.evidence}`,
      f.explanation, f.action, f.suggestion,
    ].filter(Boolean).join("\n")).join("\n\n");
    const localized = mistral ? [...criterionIds.map((c) => `${c}\n${translated?.[c] || mistral.feedback[c]}`), improvement].filter(Boolean).join("\n\n") : "";
    const checks = s.evaluation.proofreading?.map((f) => `${t("Đoạn", "Paragraph")} ${f.paragraph} · ${f.evidence}: ${language === "en" ? f.explanationEn : f.explanation} ${f.suggestion ?? f.action}`).join("\n");
    const warning = record?.report?.limitations.includes("off_topic_suspected") ? `${t(...limitationTexts.off_topic_suspected)}\n` : "";
    const report = `BANDCRAFT\n${warning}Provider: ${s.evaluation.provider} · Rubric: ${s.evaluation.rubricVersion}\nBand: ${s.evaluation.overall ?? "—"}\n${scores}\n${prompt?.text}\n${prompt?.instruction}\n\n${s.essay}\n\n${summary}\n\n${[localized, s.evaluation.rawFeedback ?? notes, checks].filter(Boolean).join("\n\n")}\n\n${t("Không phải kết quả thi chính thức.", "Not an official exam result.")}`;
    const url = URL.createObjectURL(
      new Blob([report], { type: "text/plain;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `bandcraft-report-${id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <div className="container page-body report-detail">
      <Link href="/writing/history" className="back-link">
        <ArrowLeft size={15} /> {t("Tất cả bài viết", "All essays")}
      </Link>
      <div className="report-heading">
        <div>
          <div className="flex gap-2 items-center mb-3">
            <Badge tone={submission.isDemo || localAI ? "amber" : "green"}>
              {submission.isDemo ? t("BÁO CÁO MẪU", "SAMPLE REPORT") : localAI ? t("AI LOCAL · THỬ NGHIỆM", "LOCAL AI · EXPERIMENTAL") : submission.evaluation.overall === null ? t("KIỂM TRA CƠ BẢN", "BASIC CHECKS") : t("BÁO CÁO CÁ NHÂN", "PERSONAL REPORT")}
            </Badge>
            <span className="muted text-xs">
              {formatDate(submission.createdAt, language)} · {submission.isDemo ? t("Dữ liệu mẫu", "Sample data") : t("Cá nhân", "Personal")}
            </span>
          </div>
          <h1>{prompt?.title ?? t("Bài viết của bạn", "Your essay")}</h1>
          <div className="submission-meta">
            <span>
              <FileText size={14} />
              {countWords(submission.essay)} {t("từ", "words")}
            </span>
            <span>{paragraphs(submission.essay).length} {t("đoạn", "paragraphs")}</span>
            <span>
              <Clock3 size={14} />
              {Math.ceil(submission.elapsedSeconds / 60)} {t("phút", "minutes")}
            </span>
            <span>Rubric · {submission.evaluation.rubricVersion}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            className="icon-button"
            aria-label={t("Tải báo cáo", "Download report")}
            onClick={exportReport}
          >
            <Download size={18} />
          </button>
          {!submission.isDemo && <button
            className="icon-button danger-text"
            aria-label={t("Xóa bài viết", "Delete essay")}
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 size={18} />
          </button>}
          <Link
            href={`/writing/write?prompt=${submission.promptId}&revision=${id}`}
            className="btn btn-secondary"
          >
            <FilePenLine size={16} />
            {t("Tự sửa bài", "Revise your essay")}
          </Link>
        </div>
      </div>
      {record?.report?.limitations.includes("off_topic_suspected") && <div className="inline-warning mb-5" role="status">
        <AlertTriangle size={18} aria-hidden="true" />
        <div>
          <p><strong>{t("Bài có thể lạc đề.", "Your essay may be off topic.")}</strong> {t("Band bên dưới có thể cao hơn thực tế. Hãy đọc lại đề, và nếu bài trả lời chuyện khác thì viết lại.", "The band below may be higher than it should be. Reread the question and rewrite your essay if it answers something else.")}</p>
          {prompt && <p className="mt-2" lang="en">{prompt.text} {prompt.instruction}</p>}
          <p className="mt-2"><Link className="text-link" href={`/writing/write?prompt=${submission.promptId}&revision=${id}`}>{t("Tự sửa bài", "Revise your essay")}</Link> · {t("AI có thể đoán sai; nếu bài đúng đề, bạn bỏ qua cảnh báo này.", "The AI can be wrong; ignore this warning if your essay answers the question.")}</p>
        </div>
      </div>}
      <div className="report-overview">
        <div className="report-overall">
          <span className="micro-label">
            {submission.isDemo ? t("BAND MINH HỌA", "ILLUSTRATIVE BAND") : localAI ? t("BAND AI THỬ NGHIỆM", "EXPERIMENTAL AI BAND") : submission.evaluation.overall === null ? t("CHƯA CHẤM BAND", "NO BAND ASSESSMENT") : t("BAND ƯỚC LƯỢNG", "ESTIMATED BAND")}
          </span>
          <strong>{submission.evaluation.overall?.toFixed(1) ?? "—"}</strong>
          <span>
            {submission.isDemo
              ? t("Không phải điểm của bạn", "Not your score")
              : submission.evaluation.overall === null ? t("Chưa kết nối AI / người chấm", "No AI or human assessor connected") : t("Ước lượng, có thể sai", "Estimate, may be wrong")}
          </span>
        </div>
        <div className="report-summary">
          <h2>
            {submission.isDemo
              ? t("Tập trung vào điều tạo ra khác biệt", "Focus on what makes a difference")
              : localAI ? t("Nhận xét", "Feedback") : t("Một điểm bắt đầu để tự đọc lại bài", "A starting point for reviewing your writing")}
          </h2>
          <p className="whitespace-pre-line" lang={mistral ? (translated?.overall ? "vi" : "en") : undefined}>{summary}</p>
          {!submission.isDemo && <div className="mt-4">
            <Button disabled={busy} onClick={async () => {
              setBusy(true);
              setRoadmapError("");
              try {
                await refreshRoadmap(submission.id);
                router.push("/plan");
              } catch (problem) {
                setRoadmapError(problem instanceof PracticeApiError ? problem.message : t("Chưa cập nhật được lộ trình. Hãy thử lại.", "The plan could not be updated. Try again."));
                setBusy(false);
              }
            }}>{t("Đến với lộ trình học", "Go to my learning plan")} <ArrowRight size={16} /></Button>
            {roadmapError && <p role="alert">{roadmapError}</p>}
          </div>}
          <p className="sample-explanation">
            {t("Nguồn kết quả", "Result provider")}: {submission.evaluation.provider === "curated-demo" ? t("Báo cáo mẫu biên soạn sẵn", "Curated demonstration") : mistral ? t("Mistral 7B chấm và giải thích điểm. Qwen dịch phần nhận xét sang tiếng Việt", "Mistral 7B scores and explains the bands. Qwen translates the feedback into Vietnamese") : hasBreakdown ? t("Báo cáo cũ · Mistral chấm điểm, Qwen viết nhận xét riêng", "Earlier report · Mistral scored and Qwen wrote separate feedback") : localAI ? t("Mistral local · Chưa hiệu chuẩn với giám khảo", "Local Mistral · Not calibrated against examiners") : t("Kiểm tra cơ bản · Không chấm band", "Basic checks · No band estimate")}.
            {" "}{record?.report?.confidence
              ? t(`Độ tin cậy: ${confidenceTexts[record.report.confidence][0]}.`, `Confidence: ${confidenceTexts[record.report.confidence][1]}.`)
              : t("Không có độ tin cậy chấm được cung cấp.", "No assessment confidence is supplied.")}
            {" "}{t("Quan sát và câu hỏi tự rà soát không phải kết luận chấm IELTS; điểm minh họa hoặc ước lượng có thể sai, không phải kết quả thi chính thức.", "Observations and reflection questions are not IELTS judgments; illustrative or estimated scores may be wrong and are not official exam results.")}
          </p>
          {!!record?.report?.limitations.length && <ul className="sample-explanation" aria-label={t("Giới hạn của kết quả", "Limitations of this result")}>
            {record.report.limitations.map((item) => <li key={item}>{item in limitationTexts ? t(...limitationTexts[item as LimitationId]) : item}</li>)}
          </ul>}
          {submission.isDemo && (
            <p className="sample-explanation">
              {t("Các lần mẫu minh họa cách trình bày lịch sử; cùng dùng một bài viết và không chứng minh mức tăng band.", "Sample entries demonstrate the history view using the same essay. They do not show a real increase in band.")}
            </p>
          )}
        </div>
      </div>
      {localAI ? <InlineReport essay={submission.essay} evaluation={submission.evaluation} prompt={prompt} renderActions={inlineActions} /> : <>
      {priorities.length > 0 && <section className="panel p-6 mb-6" aria-label={t("Điểm ưu tiên", "Priority points")}>
        <h2>{t("Tối đa 3 điểm để bắt đầu", "Up to 3 points to start with")}</h2>
        <p className="muted text-sm mt-2">{t("Quan sát cụ thể được xếp trước câu hỏi tự rà soát. Chọn một điểm để đọc dẫn chứng và luyện tiếp.", "Concrete observations come before reflection questions. Select a point to read the evidence and practise.")}</p>
        <ol className="finding-picker mt-4">
          {priorities.map((finding, index) => <li key={finding.id}><button onClick={() => { setCriterion(finding.criterion); setFindingId(finding.id); setMobileTab("feedback"); setFeedbackMessage(""); }}>
            <span>{index + 1}. {finding.criterion} · {finding.title}</span><ChevronRight size={14} />
          </button></li>)}
        </ol>
      </section>}
      <h2 className="mb-3">{t("Phân tích điểm theo tiêu chí", "Score breakdown")}</h2>
      <div
        className="criterion-tabs"
        role="tablist"
        aria-label={t("Tiêu chí phản hồi", "Feedback criteria")}
      >
        {criterionIds.map((c) => (
          <button
            role="tab"
            id={`tab-${c}`}
            aria-controls="feedback-panel"
            aria-selected={criterion === c}
            key={c}
            onClick={() => {
              setCriterion(c);
              setFindingId(null);
              setFeedbackMessage("");
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                e.preventDefault();
                const next =
                  criterionIds[
                    (criterionIds.indexOf(c) +
                      (e.key === "ArrowRight" ? 1 : 3)) %
                      4
                  ];
                setCriterion(next);
                setFindingId(null);
                setFeedbackMessage("");
                document.getElementById(`tab-${next}`)?.focus();
              }
            }}
            tabIndex={criterion === c ? 0 : -1}
            className={criterion === c ? "active" : ""}
          >
            <span className="criterion-tab-code">{c}</span>
            <span>{t(criteria[c].short, criteria[c].name)}</span>
            <strong>
              {submission.evaluation.scores[c]?.toFixed(1) ?? "—"}
            </strong>
          </button>
        ))}
      </div>
      <div className="report-mobile-tabs segmented">
        <button
          className={mobileTab === "essay" ? "selected" : ""}
          onClick={() => setMobileTab("essay")}
        >
          {t("Bài viết & dẫn chứng", "Essay & evidence")}
        </button>
        <button
          className={mobileTab === "feedback" ? "selected" : ""}
          onClick={() => setMobileTab("feedback")}
        >
          {t("Phản hồi & bài luyện", "Feedback & practice")}
        </button>
      </div>
      <div className="review-grid">
        <section
          className={`panel annotated-essay ${mobileTab === "essay" ? "mobile-visible" : ""}`}
        >
          <div className="pane-label">
            <FileText size={15} />
            {t("BÀI VIẾT ĐÃ NỘP", "SUBMITTED ESSAY")}{" "}
            <span className="ml-auto text-xs muted">
              {t("Bản gốc được giữ nguyên", "Your original is preserved")}
            </span>
          </div>
          <div className="review-prompt" lang="en">
            <p>{prompt?.text}</p>
            <strong>{prompt?.instruction}</strong>
          </div>
          <div className="review-essay essay-font" lang="en">
            {paragraphs(submission.essay).map((p, i) => (
              <div key={i} id={`essay-paragraph-${i + 1}`} className="essay-paragraph scroll-mt-24">
                <span className="paragraph-number">
                  {(i + 1).toString().padStart(2, "0")}
                </span>
                <p>
                  <HighlightedText text={p} evidence={!selected?.paragraph || selected.paragraph === i + 1 ? selected?.evidence : undefined} />
                </p>
              </div>
            ))}
          </div>
        </section>
        <aside
          className={`feedback-pane ${mobileTab === "feedback" ? "mobile-visible" : ""}`}
          id="feedback-panel"
          role="tabpanel"
          aria-labelledby={`tab-${criterion}`}
        >
          <div className="panel feedback-card">
            <span className="eyebrow">{criteria[criterion].name}</span>
            <h2 className="mt-2">{t("Hiểu trước, sửa sau.", "Understand first, then revise.")}</h2>
            <p className="muted text-sm mt-2">
              {t(criteria[criterion].description, criteria[criterion].descriptionEn)}
            </p>
            {submission.evaluation.criterionFeedback && <p className="finding-explanation mt-3">{submission.evaluation.criterionFeedback[criterion]}</p>}
            {findings.length > 1 && (
              <div className="finding-picker">
                {findings.map((f) => (
                  <button
                    className={selected?.id === f.id ? "active" : ""}
                    onClick={() => { setFindingId(f.id); setFeedbackMessage(""); }}
                    key={f.id}
                  >
                    {f.title}
                    <ChevronRight size={14} />
                  </button>
                ))}
              </div>
            )}
            {selected ? (
              <>
                <div className="finding-heading">
                  <Badge tone={criterion === "TR" ? "amber" : "green"}>
                    {selected.paragraph
                      ? `${t("Đoạn", "Paragraph")} ${selected.paragraph}`
                      : selected.kind === "observation"
                      ? t("Quan sát cụ thể", "Concrete observation")
                      : t("Góc tự rà soát", "Reflection prompt")}
                  </Badge>
                  <h3>{selected.title}</h3>
                </div>
                {selected.paragraph && (
                  <a className="text-link" href={`#essay-paragraph-${selected.paragraph}`} onClick={(event) => {
                    event.preventDefault();
                    setMobileTab("essay");
                    requestAnimationFrame(() => document.getElementById(`essay-paragraph-${selected.paragraph}`)?.scrollIntoView({ block: "center" }));
                  }}>{t("Xem đoạn được tô sáng", "See the highlighted paragraph")}</a>
                )}
                <blockquote className="evidence-quote" lang="en">
                  <Quote size={18} />
                  <p>{selected.evidence}</p>
                </blockquote>
                <p className="finding-explanation">{selected.explanation}</p>
                {(selected.action || selected.suggestion) && <div className="finding-action">
                  <Lightbulb size={18} />
                  <div>
                    {selected.action && <><strong>{t("Thử làm điều này", "Try this")}</strong><p>{selected.action}</p></>}
                    {selected.suggestion && <p className="mt-2"><strong className="block">{t("Gợi ý cách viết", "Suggested wording")}</strong><span lang="en">{selected.suggestion}</span></p>}
                  </div>
                </div>}
                <div className="feedback-votes">
                  <span>{t("Phản hồi có giúp bạn hiểu bài hơn?", "Did this feedback help you understand your writing?")}</span>
                  <div>
                    <button className={vote?.rating === "helpful" ? "is-active" : ""} aria-pressed={vote?.rating === "helpful"} disabled={busy} onClick={() => rate("helpful")}><ThumbsUp size={14} />{t("Hữu ích", "Helpful")}</button>
                    <button className={vote?.rating === "unhelpful" ? "is-active" : ""} aria-pressed={vote?.rating === "unhelpful"} disabled={busy} onClick={() => rate("unhelpful")}><ThumbsDown size={14} />{t("Không hữu ích", "Not helpful")}</button>
                    <button className={vote?.reported ? "is-active" : ""} onClick={() => { setNote(vote?.note ?? ""); setFeedbackMessage(""); setIssueOpen(true); }}><Flag size={14} />{vote?.reported ? t("Đã báo lỗi", "Issue reported") : t("Báo lỗi chấm", "Report an assessment issue")}</button>
                  </div>
                  {feedbackMessage && <p role="status">{feedbackMessage}</p>}
                  {(vote?.rating || vote?.reported) && !feedbackMessage && <p className="muted text-xs">{t("Phản hồi đã được ghi nhận.", "Your feedback is recorded.")}</p>}
                </div>
              </>
            ) : (
              <p className="muted my-8">{t("Chưa có nhận xét cho tiêu chí này.", "No feedback for this criterion.")}</p>
            )}
          </div>
          {selected && (
            <div className="practice-cta">
              <div className="flex items-center justify-between">
                <span className="eyebrow">{t("BIẾN PHẢN HỒI THÀNH HÀNH ĐỘNG", "TURN FEEDBACK INTO ACTION")}</span>
                <Clock3 size={17} />
              </div>
              <h3>
                {completed
                  ? t("Bạn đã luyện điểm này", "You have practised this point")
                  : t("5 phút để hiểu và làm được", "Five minutes to understand and practise")}
              </h3>
              <p>
                {completed
                  ? t("Thử áp dụng vào bài viết cũ, rồi kiểm tra trên một đề mới.", "Apply it to your revision, then try a new prompt.")
                  : t("Một bài luyện ngắn gắn trực tiếp với câu trong bài của bạn.", "A short practice linked directly to evidence in this essay.")}
              </p>
              <Link
                href={practiceHref(selected.id)}
                className="btn btn-primary w-full"
              >
                {completed ? <Check size={15} /> : <FilePenLine size={15} />}
                {completed ? t("Xem lại bài luyện", "Review practice") : t("Luyện điểm này", "Practise this point")}
                <ArrowRight size={16} className="ml-auto" />
              </Link>
            </div>
          )}
        </aside>
      </div>
      </>}
      {improvement && <section className="panel p-6 mt-6">
        <h2>{t("Hướng cải thiện", "Areas to improve")}</h2>
        <p className="finding-explanation whitespace-pre-wrap mt-4" lang={translated?.improvement ? "vi" : "en"}>{improvement}</p>
      </section>}
      {suggested.length > 0 && <section className="panel p-6 mt-6" aria-labelledby="suggested-practice">
        <h2 id="suggested-practice">{t("Bài luyện đề xuất", "Suggested practice")}</h2>
        {suggested.slice(0, 4).map((item) => (
          <div key={item.id} className="mt-4 border-t pt-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <strong>{item.title}</strong>
              <Link className="text-link" href={`/writing/practice?attempt=${item.id}`}>{item.status === "done" ? t("Xem lại", "Review") : t("Làm bài", "Practise")} <ArrowRight size={14} /></Link>
            </div>
            <p className="muted text-sm mt-2">{t("Vì sao chọn", "Why this one")}: {t(criteria[item.feedback!.criterion].short, criteria[item.feedback!.criterion].name)} · {systemText(item.feedback!.title, language)}</p>
            <p className="muted text-sm">{t("Kỹ năng cải thiện", "Skill")}: {item.skillName}</p>
            <p className="muted text-sm">{t("Xem là tiến bộ khi bài viết mới trên đề khác không còn bị nhắc điểm này.", "Counts as progress when a new essay on another prompt no longer gets this comment.")}</p>
          </div>
        ))}
      </section>}
      {submission.evaluation.rawFeedback && <details className="panel p-6 mt-6">
        <summary>{t("Xem toàn bộ phản hồi gốc của Mistral (tiếng Anh)", "View the full original Mistral feedback (English)")}</summary>
        <div className="finding-explanation whitespace-pre-wrap mt-4" lang="en">{submission.evaluation.rawFeedback}</div>
      </details>}
      <Modal open={issueOpen} onClose={() => setIssueOpen(false)} title={t("Báo lỗi chấm", "Report an assessment issue")}>
        <p className="muted mb-4">{submission.isDemo
          ? t("Đây là báo cáo mẫu nên ghi chú không được lưu.", "This is a sample report, so the note is not saved.")
          : t("Báo lỗi và ghi chú được lưu để quản trị viên xem. Điểm số không thay đổi.", "Your report and note are saved for an administrator to review. Scores do not change.")}</p>
        <label className="field-label" htmlFor="feedback-note">{t("Ghi chú (không bắt buộc)", "Note (optional)")}</label>
        <textarea id="feedback-note" className="input" rows={5} maxLength={1000} value={note} onChange={(event) => setNote(event.target.value)} aria-describedby="feedback-note-limit" />
        <p id="feedback-note-limit" className="muted text-xs">{note.length} / 1000</p>
        {feedbackMessage && <p role="status" className="inline-warning mt-3">{feedbackMessage}</p>}
        <div className="flex justify-end gap-3 mt-6"><Button variant="secondary" onClick={() => setIssueOpen(false)}>{t("Hủy", "Cancel")}</Button><Button disabled={busy} onClick={() => rate("issue", submission.evaluation.findings.find((f) => f.id === findingId) ?? selected)}>{t("Gửi báo lỗi", "Send report")}</Button></div>
      </Modal>
      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title={t("Xóa bài viết này?", "Delete this essay?")}
      >
        <p className="muted">
          {t("Bài viết, bản nháp, báo cáo, nhận xét và đánh giá của bạn sẽ bị xóa vĩnh viễn; lượt chấm đang chờ bị hủy. Câu trả lời bài luyện đã làm được giữ nhưng không còn nối với bài viết. Không thể hoàn tác.", "The essay, drafts, report, feedback and ratings are permanently deleted, and any pending grading is cancelled. Practice answers are kept but no longer linked to the essay. This cannot be undone.")}
        </p>
        {deleteError && <p role="alert" className="inline-warning mt-4">{deleteError}</p>}
        <div className="flex justify-end gap-3 mt-6">
          <Button variant="secondary" onClick={() => setDeleteOpen(false)}>
            {t("Giữ bài viết", "Keep essay")}
          </Button>
          <Button variant="danger" disabled={busy} onClick={deleteEssay}>
            {t("Xóa bài viết", "Delete essay")}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
