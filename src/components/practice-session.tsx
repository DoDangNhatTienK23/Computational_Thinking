"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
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
import { Badge, Button, EmptyState } from "./ui";
import { exercises } from "@/data/exercises";
import { countWords, criteria } from "@/domain/models";
import { practiceSessionState } from "@/domain/learning";

export function PracticeSession() {
  const params = useSearchParams();
  return <PracticeSessionContent key={params.toString()} />;
}
function PracticeSessionContent() {
  const params = useSearchParams();
  const { state, dispatch, storageError } = useLearning();
  const submissionId = params.get("submission");
  const submission = state.submissions.find((s) => s.id === submissionId);
  const finding =
    submission?.evaluation.findings.find(
      (f) => f.id === params.get("finding"),
    ) ?? submission?.evaluation.findings[0];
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
            title="Chọn một điểm để luyện trước nhé"
            description="Mở một báo cáo, đọc dẫn chứng và chọn “Luyện điểm này” để nhận bài tập phù hợp."
            href="/reports"
            label="Mở báo cáo phản hồi"
          />
        </div>
      </div>
    );
  const exercise = exercises[finding.skill];
  const enough = countWords(response) >= 15;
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
        "Bài luyện đang được giữ trong tab này, chưa lưu trên thiết bị. Hãy xuất bản sao hoặc thử lại.",
      );
      return;
    }
    setSaveError("");
    setComplete(true);
  }
  return (
    <div className="container page-body practice-page">
      <Link href={`/reports/${submission.id}`} className="back-link">
        <ArrowLeft size={15} /> Trở lại dẫn chứng trong bài
      </Link>
      <div className="practice-intro">
        <div className="flex items-center justify-center gap-2">
          <Badge tone="green">{criteria[finding.criterion].name}</Badge>
          <Badge>
            <Clock3 size={12} /> Khoảng 5 phút
          </Badge>
          {submission.isDemo && <Badge tone="amber">Từ bài mẫu</Badge>}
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
          <p className="eyebrow">MỘT BƯỚC NHỎ ĐÃ HOÀN THÀNH</p>
          <h2>Bạn đã tự làm, tự đọc và tự rà soát.</h2>
          <p className="muted">
            Hoàn thành bài luyện ghi nhận nỗ lực của bạn. Chất lượng và khả năng
            áp dụng cần được kiểm tra thêm, chưa đồng nghĩa kỹ năng đã thành
            thạo.
          </p>
          <div className="completed-response essay-font" lang="en">
            {response}
          </div>
          <div className="transfer-card">
            <Lightbulb size={21} />
            <div>
              <strong>Thử trên một tình huống mới, không xem gợi ý</strong>
              <p lang="en">{exercise.transferPrompt}</p>
            </div>
          </div>
          <div className="flex flex-wrap justify-center gap-3 mt-6">
            <Link
              href={`/workspace?prompt=${submission.promptId}&revision=${submission.id}`}
              className="btn btn-primary"
            >
              <PenLine size={16} /> Áp dụng để tự sửa bài
            </Link>
            <Link href="/library" className="btn btn-secondary">
              Thử với một đề mới <ArrowRight size={16} />
            </Link>
            <Button variant="ghost" onClick={() => setComplete(false)}>
              Luyện lại
            </Button>
          </div>
        </div>
      ) : (
        <div className="practice-grid">
          <aside>
            <div className="panel practice-context">
              <span className="eyebrow">VÌ SAO BẠN LUYỆN ĐIỀU NÀY?</span>
              <h3 className="mt-3 mb-4">{finding.title}</h3>
              <blockquote className="evidence-quote" lang="en">
                <Quote size={17} />
                <p>{finding.evidence}</p>
              </blockquote>
              <p className="muted mt-4">{finding.explanation}</p>
            </div>
            <div className="practice-steps">
              <p className="eyebrow">BA BƯỚC ĐỂ THỬ</p>
              {exercise.steps.map((step, i) => (
                <div key={step}>
                  <span>{i + 1}</span>
                  <p>{step}</p>
                </div>
              ))}
            </div>
          </aside>
          <section className="panel practice-work">
            <div className="pane-label">
              <PenLine size={15} /> ĐẾN LƯỢT BẠN{" "}
              <span className="text-xs muted ml-auto">Viết bằng tiếng Anh</span>
            </div>
            <textarea
              aria-label="Câu trả lời bài luyện"
              lang="en"
              className="practice-editor essay-font"
              placeholder={exercise.starter}
              value={response}
              maxLength={10000}
              onChange={(e) => changeResponse(e.target.value)}
            />
            <div className="flex justify-between items-center px-6 pb-5">
              <span className="text-xs muted">
                {countWords(response)} từ · tối thiểu 15 từ để tự rà soát
              </span>
              <button
                className="text-link text-xs"
                onClick={() => setShowExample((v) => !v)}
                aria-expanded={showExample}
              >
                <Eye size={14} />
                {showExample ? "Ẩn ví dụ" : "Xem một ví dụ khác"}
              </button>
            </div>
            {showExample && (
              <div className="exercise-example">
                <span className="micro-label">
                  VÍ DỤ MINH HỌA Ở CHỦ ĐỀ KHÁC
                </span>
                <p className="essay-font whitespace-pre-line" lang="en">
                  {exercise.example}
                </p>
                <span className="text-xs muted">
                  Tham khảo cách phát triển ý; hãy tự viết nội dung của bạn.
                </span>
              </div>
            )}
            <div className="self-review">
              <h3>
                <CheckCircle2 size={18} /> Tự đọc lại trước khi hoàn thành
              </h3>
              <p className="muted text-sm mb-4">
                Đây là tự đánh giá theo hướng dẫn, không phải kết quả chấm tự
                động.
              </p>
              {exercise.checklist.map((item, i) => (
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
                Hoàn thành & chọn bước tiếp theo
              </Button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
