"use client";
import Link from "next/link";
import { ArrowRight, Clock3, FileText, CheckCheck } from "lucide-react";
import { useCatalog } from "./catalog-provider";
import { useLocale } from "./locale";
import { countWords, formatDate, type Submission } from "@/domain/models";
import { Badge } from "./ui";

export function SubmissionCard({ submission }: { submission: Submission }) {
  const { getPrompt } = useCatalog();
  const { language, t } = useLocale();
  const prompt = getPrompt(submission.promptId);
  return (
    <article className="submission-card">
      <div className="min-w-0">
        <div className="flex items-center flex-wrap gap-2 mb-3">
          <Badge tone="green">{prompt?.type ?? "Task 2"}</Badge>
          <Badge>{prompt?.topic}</Badge>
          <span className="text-xs muted">
            {formatDate(submission.createdAt, language)}
          </span>
          {submission.isDemo && (
            <span className="sample-label">{t("Dữ liệu mẫu", "Sample data")}</span>
          )}
          {submission.revisionOf && <Badge tone="amber">{t("Bản sửa", "Revision")}</Badge>}
        </div>
        <Link href={`/writing/history/${submission.id}`} className="submission-title">
          {prompt?.text ?? t("Đề không còn trong thư viện", "This prompt is no longer in the library")}
        </Link>
        <div className="submission-meta">
          <span>
            <FileText size={13} />
            {countWords(submission.essay)} {t("từ", "words")}
          </span>
          <span>
            <Clock3 size={13} />
            {Math.ceil(submission.elapsedSeconds / 60)} {t("phút", "min")} ·{" "}
            {submission.mode === "exam" ? t("Thi thử", "Mock exam") : t("Tự luyện", "Practice")}
          </span>
          <span className="green-text">
            <CheckCheck size={14} />
            {submission.evaluation.provider === "curated-demo" ? t("Phản hồi minh họa", "Illustrative feedback") : submission.evaluation.provider === "local-mistral" ? t("AI chấm thử nghiệm", "Experimental AI assessment") : t("Kiểm tra cơ bản", "Basic checks")}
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
              ? t("Chưa chấm band", "No band")
              : submission.evaluation.provider === "curated-demo" ? t("Band mẫu", "Sample band") : t("Band ước lượng", "Estimated band")}
          </span>
        </div>
        <Link className="text-link text-xs" href={`/writing/history/${submission.id}`}>
          {t("Xem phản hồi", "View feedback")}
          <ArrowRight size={14} />
        </Link>
      </div>
    </article>
  );
}
