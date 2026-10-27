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
  Flag,
  Check,
  FilePenLine,
  Trash2,
  Clock3,
  FileText,
  Download,
  ChevronRight,
} from "lucide-react";
import { useLearning } from "./learning-provider";
import { Badge, Button, EmptyState, Modal } from "./ui";
import {
  criteria,
  criterionIds,
  countWords,
  paragraphs,
  formatDate,
  type CriterionId,
} from "@/domain/models";
import { getPrompt } from "@/data/prompts";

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
  const { state, dispatch } = useLearning();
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
  const [mobileTab, setMobileTab] = useState("feedback");
  const submission = state.submissions.find((s) => s.id === id);
  useEffect(() => {
    if (submission && !state.reportViews.includes(id))
      dispatch({ type: "report/view", id });
  }, [id, submission, state.reportViews, dispatch]);
  if (!submission)
    return (
      <div className="container page-body">
        <div className="panel">
          <EmptyState
            title="Không tìm thấy bài viết trên thiết bị này"
            description="Bài có thể đã bị xóa hoặc được tạo trên trình duyệt khác. Bạn có thể nhập bản sao trong phần Cài đặt & dữ liệu."
            href="/reports"
            label="Về danh sách bài viết"
          />
        </div>
      </div>
    );
  const prompt = getPrompt(submission.promptId);
  const findings = submission.evaluation.findings.filter(
    (f) => f.criterion === criterion,
  );
  const selected = findings.find((f) => f.id === findingId) ?? findings[0];
  const completed =
    selected &&
    state.attempts.some(
      (a) => a.submissionId === id && a.findingId === selected.id,
    );
  const feedbackKey = `${id}:${selected?.id}`;
  const vote = state.feedbackVotes[feedbackKey];
  function exportReport() {
    const s = submission!;
    const report = `BANDCRAFT · ${s.isDemo ? "BÁO CÁO MẪU" : "KIỂM TRA CƠ BẢN"}\n${prompt?.text}\n${prompt?.instruction}\n\n${s.essay}\n\n${s.evaluation.summary}\n\n${s.evaluation.findings.map((f) => `${f.criterion}: ${f.title}\nDẫn chứng: ${f.evidence}\n${f.explanation}\nBước tiếp: ${f.action}`).join("\n\n")}\n\nKhông phải kết quả thi chính thức.`;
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
      <Link href="/reports" className="back-link">
        <ArrowLeft size={15} /> Tất cả bài viết
      </Link>
      <div className="report-heading">
        <div>
          <div className="flex gap-2 items-center mb-3">
            <Badge tone={submission.isDemo ? "amber" : "green"}>
              {submission.isDemo ? "BÁO CÁO MẪU" : "KIỂM TRA CƠ BẢN"}
            </Badge>
            <span className="muted text-xs">
              {formatDate(submission.createdAt)} · Cá nhân
            </span>
          </div>
          <h1>{prompt?.title ?? "Bài viết của bạn"}</h1>
          <div className="submission-meta">
            <span>
              <FileText size={14} />
              {countWords(submission.essay)} từ
            </span>
            <span>
              <Clock3 size={14} />
              {Math.ceil(submission.elapsedSeconds / 60)} phút
            </span>
            <span>Rubric tham chiếu · v1.0</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            className="icon-button"
            aria-label="Tải báo cáo"
            onClick={exportReport}
          >
            <Download size={18} />
          </button>
          <button
            className="icon-button danger-text"
            aria-label="Xóa bài viết"
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 size={18} />
          </button>
          <Link
            href={`/workspace?prompt=${submission.promptId}&revision=${id}`}
            className="btn btn-secondary"
          >
            <FilePenLine size={16} />
            Tự sửa bài
          </Link>
        </div>
      </div>
      <div className="report-overview">
        <div className="report-overall">
          <span className="micro-label">
            {submission.isDemo ? "BAND MINH HỌA" : "CHƯA CHẤM BAND"}
          </span>
          <strong>{submission.evaluation.overall?.toFixed(1) ?? "—"}</strong>
          <span>
            {submission.isDemo
              ? "Không phải điểm của bạn"
              : "Chưa kết nối AI / người chấm"}
          </span>
        </div>
        <div className="report-summary">
          <h2>
            {submission.isDemo
              ? "Tập trung vào điều tạo ra khác biệt"
              : "Một điểm bắt đầu để tự đọc lại bài"}
          </h2>
          <p>{submission.evaluation.summary}</p>
          {submission.isDemo && (
            <p className="sample-explanation">
              Các lần mẫu minh họa cách trình bày lịch sử; cùng dùng một bài
              viết và không chứng minh mức tăng band.
            </p>
          )}
        </div>
      </div>
      <div
        className="criterion-tabs"
        role="tablist"
        aria-label="Tiêu chí phản hồi"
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
                document.getElementById(`tab-${next}`)?.focus();
              }
            }}
            tabIndex={criterion === c ? 0 : -1}
            className={criterion === c ? "active" : ""}
          >
            <span className="criterion-tab-code">{c}</span>
            <span>{criteria[c].short}</span>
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
          Bài viết & dẫn chứng
        </button>
        <button
          className={mobileTab === "feedback" ? "selected" : ""}
          onClick={() => setMobileTab("feedback")}
        >
          Phản hồi & bài luyện
        </button>
      </div>
      <div className="review-grid">
        <section
          className={`panel annotated-essay ${mobileTab === "essay" ? "mobile-visible" : ""}`}
        >
          <div className="pane-label">
            <FileText size={15} />
            BÀI VIẾT ĐÃ NỘP{" "}
            <span className="ml-auto text-xs muted">
              Bản gốc được giữ nguyên
            </span>
          </div>
          <div className="review-prompt" lang="en">
            <p>{prompt?.text}</p>
            <strong>{prompt?.instruction}</strong>
          </div>
          <div className="review-essay essay-font" lang="en">
            {paragraphs(submission.essay).map((p, i) => (
              <div key={i} className="essay-paragraph">
                <span className="paragraph-number">
                  {(i + 1).toString().padStart(2, "0")}
                </span>
                <p>
                  <HighlightedText text={p} evidence={selected?.evidence} />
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
            <h2 className="mt-2">Hiểu trước, sửa sau.</h2>
            <p className="muted text-sm mt-2">
              {criteria[criterion].description}
            </p>
            {findings.length > 1 && (
              <div className="finding-picker">
                {findings.map((f) => (
                  <button
                    className={selected?.id === f.id ? "active" : ""}
                    onClick={() => setFindingId(f.id)}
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
                    {selected.kind === "observation"
                      ? "Quan sát cụ thể"
                      : "Góc tự rà soát"}
                  </Badge>
                  <h3>{selected.title}</h3>
                </div>
                <blockquote className="evidence-quote" lang="en">
                  <Quote size={18} />
                  <p>{selected.evidence}</p>
                </blockquote>
                <p className="finding-explanation">{selected.explanation}</p>
                <div className="finding-action">
                  <Lightbulb size={18} />
                  <div>
                    <strong>Thử làm điều này</strong>
                    <p>{selected.action}</p>
                  </div>
                </div>
                <div className="feedback-votes">
                  <span>Phản hồi có giúp bạn hiểu bài hơn?</span>
                  <div>
                    <button
                      className={vote === "helpful" ? "is-active" : ""}
                      aria-pressed={vote === "helpful"}
                      onClick={() =>
                        dispatch({
                          type: "finding/vote",
                          submissionId: id,
                          findingId: selected.id,
                          vote: "helpful",
                        })
                      }
                    >
                      <ThumbsUp size={14} />
                      Hữu ích
                    </button>
                    <button
                      className={vote === "issue" ? "is-active" : ""}
                      aria-pressed={vote === "issue"}
                      onClick={() =>
                        dispatch({
                          type: "finding/vote",
                          submissionId: id,
                          findingId: selected.id,
                          vote: "issue",
                        })
                      }
                    >
                      <Flag size={14} />
                      Cần xem lại
                    </button>
                  </div>
                  {vote && (
                    <p role="status">
                      {vote === "issue"
                        ? "Đã ghi nhận trên thiết bị này. Chưa có người chấm nhận yêu cầu."
                        : "Đã lưu đánh giá của bạn."}
                    </p>
                  )}
                </div>
              </>
            ) : (
              <p className="muted my-8">Chưa có nhận xét cho tiêu chí này.</p>
            )}
          </div>
          {selected && (
            <div className="practice-cta">
              <div className="flex items-center justify-between">
                <span className="eyebrow">BIẾN PHẢN HỒI THÀNH HÀNH ĐỘNG</span>
                <Clock3 size={17} />
              </div>
              <h3>
                {completed
                  ? "Bạn đã luyện điểm này"
                  : "5 phút để hiểu và làm được"}
              </h3>
              <p>
                {completed
                  ? "Thử áp dụng vào bài viết cũ, rồi kiểm tra trên một đề mới."
                  : "Một bài luyện ngắn gắn trực tiếp với câu trong bài của bạn."}
              </p>
              <Link
                href={`/practice?submission=${id}&finding=${selected.id}`}
                className="btn btn-primary w-full"
              >
                {completed ? <Check size={15} /> : <FilePenLine size={15} />}
                {completed ? "Xem lại bài luyện" : "Luyện điểm này"}
                <ArrowRight size={16} className="ml-auto" />
              </Link>
            </div>
          )}
        </aside>
      </div>
      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Xóa bài viết này?"
      >
        <p className="muted">
          Bài viết, bài luyện và đánh giá phản hồi liên quan sẽ bị xóa khỏi
          trình duyệt này. Thao tác này không thể hoàn tác.
        </p>
        <div className="flex justify-end gap-3 mt-6">
          <Button variant="secondary" onClick={() => setDeleteOpen(false)}>
            Giữ bài viết
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              dispatch({ type: "submission/delete", id });
              router.push("/reports");
            }}
          >
            Xóa bài viết
          </Button>
        </div>
      </Modal>
    </div>
  );
}
