"use client";

import { Fragment, type ReactNode } from "react";
import { FileText } from "lucide-react";
import { countWords, criteria, criterionIds, paragraphs, type Evaluation, type Finding, type Prompt } from "@/domain/models";
import { locateReportFindings, reportTextMetrics, splitAnnotatedText } from "@/domain/report-evidence";
import { useLocale } from "./locale";

function feedbackLines(text: string) {
  return text.split("\n").map((line) => line.trim().replace(/^[-*]\s+/, "")).filter(Boolean);
}

export function InlineReport({ essay, evaluation, prompt, renderActions }: {
  essay: string;
  evaluation: Evaluation;
  prompt: Prompt | undefined;
  renderActions: (finding: Finding) => ReactNode;
}) {
  const { language, t } = useLocale();
  const mistral = evaluation.mistralFeedback;
  const notes = locateReportFindings(essay, evaluation.findings, evaluation.proofreading);
  const metrics = reportTextMetrics(essay);
  const words = countWords(essay);
  const blocks = paragraphs(essay);
  const proofreading = evaluation.proofreading;
  const counts = {
    TR: `${words} ${t("từ", "words")} · ${blocks.length} ${t("đoạn", "paragraphs")}`,
    CC: `${metrics.linking.length} ${t("từ nối nhận diện", "linking expressions detected")}`,
    LR: `${metrics.repetition.length} ${t("từ lặp ít nhất 3 lần", "words repeated at least 3 times")}`,
    GRA: proofreading === undefined ? t("Chưa có dữ liệu kiểm tra câu", "No proofreading data") : `${proofreading.filter((f) => f.criterion === "GRA").length} ${t("chỗ ngữ pháp cần kiểm tra", "grammar points to check")}`,
  };

  return (
    <div className="inline-report">
      <section aria-labelledby="criterion-breakdown">
        <h2 id="criterion-breakdown">{t("Phân tích điểm theo tiêu chí", "Criterion score breakdown")}</h2>
        <div className="breakdown-grid">
          {criterionIds.map((criterion) => {
            const translation = language === "vi" ? mistral?.translations[criterion] : undefined;
            const original = mistral?.feedback[criterion] ?? evaluation.criterionFeedback?.[criterion];
            const reasons = feedbackLines(translation || original || "");
            return (
              <section className="panel breakdown-card" data-category={criterion} id={`criterion-${criterion}`} key={criterion}>
                <header>
                  <h3>{t(criteria[criterion].short, criteria[criterion].name)}</h3>
                  <strong>{evaluation.scores[criterion]?.toFixed(1) ?? "—"}</strong>
                </header>
                {reasons.length > 0 && <ul className="breakdown-reasons" lang={translation ? "vi" : "en"}>
                  {reasons.map((reason, index) => <li key={index}>{reason}</li>)}
                </ul>}
                <div className="breakdown-measurement">
                  <strong>{counts[criterion]}</strong>
                  {criterion === "TR" && <span>{t("Mốc yêu cầu 250 từ", "250-word requirement")}</span>}
                  {criterion === "CC" && metrics.linking.length > 0 && <span lang="en">{[...new Set(metrics.linking.map((word) => word.toLowerCase()))].join(", ")}</span>}
                  {criterion === "LR" && metrics.repetition.length > 0 && <span lang="en">{metrics.repetition.slice(0, 10).map(([word, count]) => `${word} ×${count}`).join(", ")}</span>}
                  {criterion === "GRA" && proofreading !== undefined && <span>{t("Theo kiểm tra câu tự động", "From automated proofreading")}</span>}
                </div>
              </section>
            );
          })}
        </div>
      </section>

      <section className="panel inline-essay" aria-labelledby="annotated-essay-title">
        <div className="inline-essay-header">
          <h2 id="annotated-essay-title"><FileText size={19} />{t("Bài viết và nhận xét theo đoạn", "Essay and paragraph feedback")}</h2>
          {notes.length > 0 && <ul className="annotation-legend" aria-label={t("Chú giải màu", "Highlight legend")}>
            {criterionIds.map((criterion) => <li key={criterion} data-category={criterion}>{t(criteria[criterion].short, criteria[criterion].name)}</li>)}
          </ul>}
        </div>
        <div className="review-prompt" lang="en"><p>{prompt?.text}</p><strong>{prompt?.instruction}</strong></div>
        {notes.length === 0 && <p className="inline-empty">{t("Báo cáo này chưa có góp ý gắn với một vị trí cụ thể trong bài.", "This report has no feedback tied to a specific position in the essay.")}</p>}
        {blocks.map((block, index) => {
          const paragraph = index + 1;
          const blockNotes = notes.filter((note) => note.paragraph === paragraph);
          return (
            <section className="inline-paragraph" key={index} id={`essay-paragraph-${paragraph}`} aria-labelledby={`paragraph-${paragraph}-title`}>
              <h3 id={`paragraph-${paragraph}-title`}>{t("Đoạn", "Paragraph")} {paragraph}</h3>
              <p className="inline-original essay-font" lang="en">
                {splitAnnotatedText(block, blockNotes).map((part) => (
                  <Fragment key={part.start}>
                    {part.active.length ? <mark data-category={part.active[0].finding.criterion}>{part.text}</mark> : part.text}
                    {part.ending.map((note) => <sup key={note.number} data-category={note.finding.criterion}>{note.number}</sup>)}
                  </Fragment>
                ))}
              </p>
              {blockNotes.length > 0 && <ol className="inline-annotations">
                {blockNotes.map(({ finding, number, proofreading: isProofread }) => {
                  const original = mistral?.feedback[finding.criterion];
                  const translations = mistral?.translations[finding.criterion];
                  const source = feedbackLines(original ?? "").find((line) => line.includes(finding.evidence) && (!finding.suggestion || line.includes(finding.suggestion)));
                  const translated = language === "vi" ? feedbackLines(translations ?? "").find((line) => line.includes(finding.evidence) && (!finding.suggestion || line.includes(finding.suggestion))) : undefined;
                  const message = isProofread && language === "en" ? finding.explanationEn ?? finding.explanation : !isProofread && mistral ? translated || source || finding.explanation : finding.explanation;
                  return (
                    <li key={number} value={number} data-category={finding.criterion}>
                      <div className="annotation-label">
                        <strong>{number}. {isProofread && language === "vi" ? finding.title : t(criteria[finding.criterion].short, criteria[finding.criterion].name)}</strong>
                        <span>{isProofread ? t("Kiểm tra câu", "Proofreading") : mistral ? "Mistral" : t("Nhận xét đã lưu", "Saved feedback")}</span>
                      </div>
                      <p className="annotation-change">
                        <mark data-category={finding.criterion} lang="en">{finding.evidence}</mark>
                        {finding.suggestion && <><span aria-hidden="true"> → </span><span className="sr-only">{t("Gợi ý sửa", "Suggested revision")} </span><strong lang="en">{finding.suggestion}</strong></>}
                      </p>
                      <p lang={isProofread ? language : mistral ? (translated ? "vi" : "en") : undefined}>{message}</p>
                      {finding.action && <p>{isProofread ? t("Bỏ cụm được tô sáng.", "Remove the highlighted phrase.") : finding.action}</p>}
                      {!isProofread && renderActions(finding)}
                    </li>
                  );
                })}
              </ol>}
            </section>
          );
        })}
      </section>
    </div>
  );
}
