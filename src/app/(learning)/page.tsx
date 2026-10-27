"use client";

import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Flag,
  Sparkles,
  FilePenLine,
  Play,
  Clock3,
  BookOpen,
  ListChecks,
  Network,
  SpellCheck,
  Lightbulb,
  Check,
  MoveUpRight,
  PenLine,
  CalendarDays,
  Layers3,
} from "lucide-react";
import { useLearning } from "@/components/learning-provider";
import { SectionHeading, Badge } from "@/components/ui";
import { ProgressChart } from "@/components/progress-chart";
import { SubmissionCard } from "@/components/submission-card";
import {
  criteria,
  criterionIds,
  countWords,
  remainingTime,
} from "@/domain/models";
import { getPrompt } from "@/data/prompts";
import { learningProgress } from "@/domain/learning";

const icons = { TR: ListChecks, CC: Network, LR: BookOpen, GRA: SpellCheck };
const notes = {
  TR: "Lập trường rõ ràng. Luận điểm thứ hai cần một tình huống cụ thể để thuyết phục hơn.",
  CC: "Các đoạn có trình tự. Rà lại một từ nối để mối quan hệ giữa hai ý rõ hơn.",
  LR: "Từ vựng phù hợp chủ đề. Ưu tiên diễn đạt chính xác thay vì dùng từ khó.",
  GRA: "Có phối hợp câu đơn và câu phức. Tiếp tục giữ cấu trúc rõ ràng, dễ đọc.",
};

export default function Dashboard() {
  const { state } = useLearning();
  const sample = state.submissions.find((s) => s.isDemo);
  const draftPrompt = state.draft ? getPrompt(state.draft.promptId) : null;
  const progress = learningProgress(state);
  const { personal, latest } = progress;
  const days = state.profile.examDate
    ? Math.ceil(
        (new Date(state.profile.examDate + "T00:00:00").getTime() -
          new Date().setHours(0, 0, 0, 0)) /
          86400000,
      )
    : null;
  const completed = new Set(state.attempts.map((a) => a.submissionId)).size;
  return (
    <>
      <section className="dashboard-hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <div className="hero-topline">
              <span className="tiny-line" />
              <span>YOUR WRITING, ONE STEP FORWARD</span>
            </div>
            <h1>
              Chào trở lại, <span>{state.profile.name}.</span>
            </h1>
            <p>
              Một bài viết tốt hơn bắt đầu từ{" "}
              <strong>một điều bạn hiểu rõ hơn.</strong>
              <br className="desktop-break" /> Hôm nay, cùng biến phản hồi thành
              bước tiến tiếp theo.
            </p>
            <div className="hero-metrics">
              <div className="hero-metric">
                <span className="metric-icon">
                  <Flag size={20} />
                </span>
                <div>
                  <span className="micro-label">MỤC TIÊU CỦA BẠN</span>
                  <strong>Band {state.profile.targetBand.toFixed(1)}</strong>
                </div>
              </div>
              <span className="metric-separator" />
              <div className="hero-metric">
                <span className="metric-icon">
                  <FilePenLine size={20} />
                </span>
                <div>
                  <span className="micro-label">ĐÃ TỰ MÌNH HOÀN THÀNH</span>
                  <strong>
                    {personal.length} <small>bài viết</small>
                  </strong>
                </div>
              </div>
              {days !== null && (
                <>
                  <span className="metric-separator" />
                  <div className="hero-metric">
                    <span className="metric-icon">
                      <CalendarDays size={20} />
                    </span>
                    <div>
                      <span className="micro-label">NGÀY THI</span>
                      <strong>
                        {days >= 0 ? `${days} ngày nữa` : "Đã qua ngày hẹn"}
                      </strong>
                    </div>
                  </div>
                </>
              )}
            </div>
            <div className="hero-footnote">
              <span className="status-dot" /> Góc học tập cá nhân · Theo nhịp
              của bạn
            </div>
          </div>
          <div className="next-step-card">
            <div className="flex items-center justify-between">
              <span className="eyebrow flex items-center gap-2">
                <span className="status-dot" />
                {state.draft ? "TIẾP TỤC BẢN NHÁP" : "BƯỚC NHỎ HÔM NAY"}
              </span>
              <span className="step-number">01 / 04</span>
            </div>
            <h2>{draftPrompt?.title ?? "Đưa một luận điểm đi xa hơn"}</h2>
            <p>
              {state.draft
                ? `Bản nháp được lưu trên thiết bị này. Tiếp tục ngay từ nơi bạn dừng lại.`
                : "Thêm một lý do, một ví dụ và một kết nối rõ ràng. Chỉ 5 phút để luyện điều tạo nên khác biệt."}
            </p>
            <div className="next-step-meta">
              <span>
                <Clock3 size={14} />
                {state.draft
                  ? `${Math.ceil(remainingTime(state.draft) / 60)} phút còn lại`
                  : "5 phút tập trung"}
              </span>
              <span>
                <PenLine size={14} />
                {state.draft
                  ? `${countWords(state.draft.essay)} từ đã viết`
                  : "Task Response"}
              </span>
            </div>
            <Link
              href={
                state.draft
                  ? "/workspace"
                  : latest
                    ? `/practice?submission=${latest.id}&finding=${latest.evaluation.findings[0]?.id ?? ""}`
                    : "/library"
              }
              className="btn btn-primary w-full"
            >
              {state.draft ? <Play size={15} /> : <Sparkles size={16} />}
              {state.draft ? "Tiếp tục viết" : "Bắt đầu bài luyện"}
              <ArrowRight size={16} className="ml-auto" />
            </Link>
            <Link href="/library" className="quiet-link">
              Hoặc bắt đầu một bài viết mới <ArrowUpRight size={13} />
            </Link>
          </div>
        </div>
      </section>
      <div className="container dashboard-body">
        <section>
          <SectionHeading
            eyebrow="NHÌN RÕ TỪNG KỸ NĂNG"
            title="Bốn tiêu chí. Một hướng đi rõ ràng."
            action={
              <Link href="/guide" className="text-link">
                Hiểu rubric <ArrowRight size={15} />
              </Link>
            }
          />
          <div className="sample-note">
            <Layers3 size={14} />
            <span>
              Khám phá báo cáo mẫu bên dưới. Điểm minh họa không đại diện cho
              năng lực của bạn.
            </span>
          </div>
          <div className="criteria-grid">
            {criterionIds.map((id) => {
              const Icon = icons[id];
              const score = sample?.evaluation.scores[id];
              return (
                <Link
                  href={
                    sample
                      ? `/reports/${sample.id}?criterion=${id}`
                      : "/reports"
                  }
                  className={`criterion-card ${id === "TR" ? "priority" : ""}`}
                  key={id}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`criterion-code ${id === "TR" ? "amber-code" : ""}`}
                    >
                      {id}
                    </span>
                    <Icon
                      size={21}
                      strokeWidth={1.5}
                      className={id === "TR" ? "amber-text" : "green-text"}
                    />
                  </div>
                  <h3>{criteria[id].name}</h3>
                  <div className="criterion-score">
                    <strong>{score?.toFixed(1) ?? "—"}</strong>
                    <span>
                      {id === "TR" ? (
                        <Badge tone="amber">Ưu tiên luyện</Badge>
                      ) : (
                        "Band minh họa"
                      )}
                    </span>
                  </div>
                  <p>{notes[id]}</p>
                  <div className="criterion-bottom">
                    <span>{criteria[id].short}</span>
                    <ArrowUpRight size={15} />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
        <div className="analytics-grid">
          <section className="panel chart-panel">
            <SectionHeading
              eyebrow="TỪNG BÀI VIẾT, TỪNG BƯỚC TIẾN"
              title="Nhìn lại hành trình"
            />
            <ProgressChart
              submissions={state.submissions.filter((s) => s.isDemo)}
              target={state.profile.targetBand}
            />
            <div className="chart-insight">
              <span className="insight-icon">
                <MoveUpRight size={20} />
              </span>
              <div>
                <strong>Tiến bộ cần được kiểm chứng trên bài mới</strong>
                <p>
                  Biểu đồ hiện dùng dữ liệu mẫu. Bài tự viết được lưu riêng,
                  chưa có band khi chưa được chấm.
                </p>
              </div>
            </div>
          </section>
          <section className="panel cycle-panel">
            <p className="eyebrow">KHÔNG CHỈ DỪNG Ở ĐIỂM SỐ</p>
            <h2>Một vòng học trọn vẹn</h2>
            <p className="muted mt-2">
              Từ một bài viết đến một kỹ năng bạn làm chủ.
            </p>
            <div className="learning-cycle">
              {[
                {
                  n: "01",
                  title: "Viết một bài",
                  text: "Một đề, một lập trường của riêng bạn.",
                  done: personal.length > 0,
                },
                {
                  n: "02",
                  title: "Hiểu điều cần sửa",
                  text: "Đọc dẫn chứng, chọn một điểm ưu tiên.",
                  done: progress.read,
                },
                {
                  n: "03",
                  title: "Luyện một kỹ năng",
                  text: "Thực hành ngắn, có mục tiêu rõ ràng.",
                  done: progress.practiced,
                },
                {
                  n: "04",
                  title: "Áp dụng vào bài mới",
                  text: "Tự kiểm tra khi không còn gợi ý.",
                  done: progress.transferred,
                },
              ].map((step, i) => (
                <div
                  className={`cycle-step ${i === 2 ? "current" : ""}`}
                  key={step.n}
                >
                  <span className="cycle-number">
                    {step.done ? <Check size={15} /> : step.n}
                  </span>
                  <div>
                    <h3>{step.title}</h3>
                    <p>{step.text}</p>
                  </div>
                </div>
              ))}
            </div>
            <Link href="/plan" className="text-link">
              Xem lộ trình của bạn <ArrowRight size={15} />
            </Link>
          </section>
        </div>
        <div className="ledger-grid">
          <section>
            <SectionHeading
              eyebrow="GÓC NHÌN TỪ BÀI VIẾT"
              title="Bài viết & phản hồi gần đây"
              action={
                <Link href="/reports" className="text-link">
                  Xem tất cả <ArrowRight size={15} />
                </Link>
              }
            />
            <div className="submission-list">
              {state.submissions.slice(0, 3).map((s) => (
                <SubmissionCard key={s.id} submission={s} />
              ))}
            </div>
          </section>
          <aside className="dashboard-aside">
            <div className="panel habit-panel">
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2">
                  <span className="mini-icon">
                    <Check size={17} />
                  </span>
                  Việc nhỏ, đều đặn
                </h3>
                <Badge tone="green">{state.attempts.length} bài luyện</Badge>
              </div>
              <p className="muted mt-3">
                Không cần viết cả bài mỗi ngày. Một đoạn được hiểu và sửa tốt
                cũng là một bước tiến.
              </p>
              <div className="habit-stats">
                <div>
                  <strong>{personal.length}</strong>
                  <span>bài tự viết</span>
                </div>
                <div>
                  <strong>{state.attempts.length}</strong>
                  <span>lượt luyện</span>
                </div>
                <div>
                  <strong>{completed}</strong>
                  <span>bài có luyện tiếp</span>
                </div>
              </div>
            </div>
            <div className="drill-teaser">
              <span className="eyebrow flex gap-2 items-center">
                <Lightbulb size={17} /> GỢI Ý CHO HÔM NAY
              </span>
              <h3>
                Đừng chỉ nói “quan trọng”.
                <br />
                Hãy cho thấy vì sao.
              </h3>
              <p className="essay-font">
                “Teachers play a very important role…”
              </p>
              <div className="drill-divider" />
              <p className="text-sm">
                Giáo viên làm gì cụ thể, và điều đó thay đổi việc học như thế
                nào?
              </p>
              <Link
                href="/practice?submission=demo-03&finding=demo-argument"
                className="text-link mt-5"
              >
                Thử bài luyện 5 phút <ArrowRight size={15} />
              </Link>
            </div>
          </aside>
        </div>
        <section className="panel resource-section">
          <SectionHeading
            eyebrow="HỌC CÓ CHỦ ĐÍCH"
            title="Một chút hướng dẫn, đúng lúc bạn cần"
            action={<BookOpen size={22} className="green-text" />}
          />
          <div className="resource-grid">
            {[
              {
                tag: "HIỂU TIÊU CHÍ",
                title: "Rubric không phải một bí ẩn",
                text: "Bốn góc nhìn giúp bạn tự đọc lại bài viết rõ ràng hơn.",
                href: "/guide",
                cta: "Khám phá rubric",
              },
              {
                tag: "CHỌN ĐỀ PHÙ HỢP",
                title: "Một đề mới, một cơ hội áp dụng",
                text: "Luyện kỹ năng vừa học trên một chủ đề khác để kiểm tra mình.",
                href: "/library",
                cta: "Mở thư viện đề",
              },
              {
                tag: "XÂY NHỊP HỌC",
                title: "Tập trung vào một việc tiếp theo",
                text: "Một lộ trình nhỏ nối bài viết, bài luyện và lần áp dụng mới.",
                href: "/plan",
                cta: "Xem lộ trình cá nhân",
              },
            ].map((r) => (
              <Link href={r.href} key={r.tag} className="resource-card">
                <span className="resource-tag">{r.tag}</span>
                <h3>{r.title}</h3>
                <p>{r.text}</p>
                <span className="text-link">
                  {r.cta}
                  <ArrowUpRight size={14} />
                </span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
