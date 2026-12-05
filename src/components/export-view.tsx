"use client";

import Link from "next/link";
import { useEffect } from "react";
import { ArrowLeft, Download, Printer } from "lucide-react";
import { countWords, criteria, criterionIds, paragraphs } from "@/domain/models";
import { systemText } from "@/domain/system-text";
import type { SubmissionRecord } from "@/domain/submissions";
import { useCatalog } from "./catalog-provider";
import { useLearning } from "./learning-provider";
import { useLocale } from "./locale";
import { useSubmissions } from "./submissions-provider";
import { Button, PageIntro } from "./ui";

/** Bản đọc được của dữ liệu học tập; học viên lưu thành PDF bằng hộp thoại in của trình duyệt. */
export function ExportView() {
  const { profile, bookmarks, attempts } = useLearning();
  const { records } = useSubmissions();
  const { getPrompt } = useCatalog();
  const { language, t } = useLocale();
  const date = (value: string) => new Date(value).toLocaleDateString(language === "en" ? "en-GB" : "vi-VN", { dateStyle: "long" });
  const today = new Date().toISOString().slice(0, 10);

  // Trình duyệt lấy tiêu đề trang làm tên file PDF gợi ý.
  useEffect(() => {
    const previous = document.title;
    document.title = `BandCraft-${language === "en" ? "learning-record" : "ho-so-hoc-tap"}-${today}`;
    return () => { document.title = previous; };
  }, [language, today]);

  const practised = attempts.filter((attempt) => attempt.response.trim());
  const saved = bookmarks.map(getPrompt).filter((prompt) => prompt !== undefined);

  function downloadRaw() {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ profile, bookmarks, submissions: records, practice: attempts }, null, 2)], { type: "application/json" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `bandcraft-data-${today}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const status = (record: SubmissionRecord) => record.status === "failed"
    ? t("Chấm bị lỗi, chưa có báo cáo.", "Assessment failed; there is no report.")
    : t("Đang chờ chấm.", "Waiting for assessment.");

  return (
    <div className="container page-body export-page">
      <div className="no-print">
        <Link href="/" className="back-link"><ArrowLeft size={15} />{t("Về trang tổng quan", "Back to overview")}</Link>
        <PageIntro
          eyebrow={t("DỮ LIỆU CỦA BẠN", "YOUR DATA")}
          title={t("Xuất hồ sơ học tập", "Export your learning record")}
          description={t("Bấm nút bên dưới, trong hộp thoại in chọn máy in “Lưu dưới dạng PDF”.", "Press the button below, then choose “Save as PDF” as the printer.")}
        />
        <div className="export-actions">
          <Button onClick={() => window.print()}><Printer size={16} />{t("Lưu thành PDF", "Save as PDF")}</Button>
          <Button variant="ghost" onClick={downloadRaw}><Download size={16} />{t("Tải dữ liệu gốc (JSON)", "Download raw data (JSON)")}</Button>
        </div>
      </div>

      <article className="panel export-document">
        <header>
          <p className="eyebrow">BANDCRAFT · IELTS WRITING TASK 2</p>
          <h1>{t("Hồ sơ học tập", "Learning record")}</h1>
          <dl className="export-facts">
            <div><dt>{t("Họ tên", "Name")}</dt><dd>{profile.name}</dd></div>
            <div><dt>{t("Band mục tiêu", "Target band")}</dt><dd>{profile.targetBand.toFixed(1)}</dd></div>
            <div><dt>{t("Ngày thi", "Exam date")}</dt><dd>{profile.examDate ? date(profile.examDate) : "—"}</dd></div>
            <div><dt>{t("Ngày xuất", "Exported on")}</dt><dd>{date(today)}</dd></div>
          </dl>
          <p className="export-note">{t("Điểm và nhận xét chỉ để tự học, không phải kết quả thi chính thức.", "Scores and comments are for self-study and are not official exam results.")}</p>
        </header>

        <section>
          <h2>{t("Bài viết", "Essays")} ({records.length})</h2>
          {!records.length && <p>{t("Chưa nộp bài nào.", "No essays submitted yet.")}</p>}
          {records.map((record, index) => {
            const prompt = getPrompt(record.promptCode);
            const evaluation = record.report?.evaluation;
            return (
              <section className="export-item" key={record.id}>
                <h3>{index + 1}. {prompt?.title ?? record.promptCode}</h3>
                <p className="export-meta">
                  {date(record.submittedAt)} · {record.mode === "exam" ? t("Thi thử", "Mock exam") : t("Tự luyện", "Practice")} · {countWords(record.content)} {t("từ", "words")} · {Math.ceil(record.elapsedSeconds / 60)} {t("phút", "min")}
                </p>
                {prompt && <p className="export-prompt">{prompt.text} {prompt.instruction}</p>}
                <h4>{t("Bài làm", "Your essay")}</h4>
                {paragraphs(record.content).map((paragraph, i) => <p className="export-essay" key={i}>{paragraph}</p>)}
                <h4>{t("Phản hồi", "Feedback")}</h4>
                {!evaluation ? <p>{status(record)}</p> : <>
                  {record.report?.limitations.includes("off_topic_suspected") && <p><strong>{t("AI nhận thấy bài có thể lạc đề; band có thể cao hơn thực tế.", "The AI found that the essay may be off topic; the band may be too high.")}</strong></p>}
                  <table className="export-scores">
                    <thead><tr><th>{t("Band chung", "Overall")}</th>{criterionIds.map((id) => <th key={id}>{id}</th>)}</tr></thead>
                    <tbody><tr><td>{evaluation.overall?.toFixed(1) ?? "—"}</td>{criterionIds.map((id) => <td key={id}>{evaluation.scores[id]?.toFixed(1) ?? "—"}</td>)}</tr></tbody>
                  </table>
                  <p>{evaluation.summary}</p>
                  {evaluation.criterionFeedback && criterionIds.map((id) => <p key={id}><strong>{criteria[id].name}:</strong> {evaluation.criterionFeedback![id]}</p>)}
                  {[...evaluation.findings, ...evaluation.proofreading ?? []].map((finding) => (
                    <div className="export-finding" key={finding.id}>
                      <p><strong>{finding.criterion} · {systemText(finding.title, language)}</strong></p>
                      {finding.evidence && <p>“{finding.evidence}”</p>}
                      <p>{language === "en" ? finding.explanationEn ?? finding.explanation : finding.explanation}</p>
                      {(finding.suggestion || finding.action) && <p>{t("Gợi ý", "Suggestion")}: {finding.suggestion || finding.action}</p>}
                    </div>
                  ))}
                </>}
              </section>
            );
          })}
        </section>

        <section>
          <h2>{t("Bài luyện đã làm", "Practice you wrote")} ({practised.length})</h2>
          {!practised.length && <p>{t("Chưa viết bài luyện nào.", "No practice answers yet.")}</p>}
          {practised.map((attempt) => (
            <section className="export-item" key={attempt.id}>
              <h3>{attempt.title}</h3>
              <p className="export-meta">
                {date(attempt.completedAt ?? attempt.createdAt)} · {attempt.status === "done" ? t("Đã hoàn thành", "Completed") : t("Chưa hoàn thành", "Not finished")}
              </p>
              {paragraphs(attempt.response).map((paragraph, i) => <p className="export-essay" key={i}>{paragraph}</p>)}
            </section>
          ))}
        </section>

        <section>
          <h2>{t("Đề đã lưu", "Saved prompts")} ({saved.length})</h2>
          {saved.length
            ? <ul>{saved.map((prompt) => <li key={prompt.id}><strong>{prompt.title}</strong>: {prompt.text}</li>)}</ul>
            : <p>{t("Chưa lưu đề nào.", "No saved prompts.")}</p>}
        </section>
      </article>
    </div>
  );
}
