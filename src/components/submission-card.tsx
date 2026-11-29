"use client";
import Link from "next/link";
import { ArrowRight, Clock3, FileText, CheckCheck } from "lucide-react";
import { useCatalog } from "./catalog-provider";
import { countWords, formatDate, type Submission } from "@/domain/models";
import { Badge } from "./ui";

export function SubmissionCard({ submission }: { submission: Submission }) {
  const { getPrompt } = useCatalog();
  const prompt = getPrompt(submission.promptId);
  return (
    <article className="submission-card">
      <div className="min-w-0">
        <div className="flex items-center flex-wrap gap-2 mb-3">
          <Badge tone="green">{prompt?.type ?? "Task 2"}</Badge>
          <Badge>{prompt?.topic}</Badge>
          <span className="text-xs muted">
            {formatDate(submission.createdAt)}
          </span>
          {submission.isDemo && (
            <span className="sample-label">Dữ liệu mẫu</span>
          )}
          {submission.revisionOf && <Badge tone="amber">Bản sửa</Badge>}
        </div>
        <Link href={`/reports/${submission.id}`} className="submission-title">
          {prompt?.text ?? "Đề không còn trong thư viện"}
        </Link>
        <div className="submission-meta">
          <span>
            <FileText size={13} />
            {countWords(submission.essay)} từ
          </span>
          <span>
            <Clock3 size={13} />
            {Math.ceil(submission.elapsedSeconds / 60)} phút ·{" "}
            {submission.mode === "exam" ? "Thi thử" : "Tự luyện"}
          </span>
          <span className="green-text">
            <CheckCheck size={14} />
            {submission.evaluation.provider === "curated-demo" ? "Phản hồi minh họa" : submission.evaluation.provider === "local-mistral" ? "AI chấm thử nghiệm" : "Kiểm tra cơ bản"}
          </span>
        </div>
      </div>
      <div className="submission-action">
        <div
          className={`score-pill ${submission.evaluation.overall === null ? "unscored" : ""}`}
        >
          {submission.evaluation.overall?.toFixed(1) ?? "—"}
          <span>
            {submission.evaluation.overall === null
              ? "Chưa chấm band"
              : submission.evaluation.provider === "curated-demo" ? "Band mẫu" : "Band ước lượng"}
          </span>
        </div>
        <Link className="text-link text-xs" href={`/reports/${submission.id}`}>
          Xem phản hồi
          <ArrowRight size={14} />
        </Link>
      </div>
    </article>
  );
}
