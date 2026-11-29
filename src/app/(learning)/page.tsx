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
import { useLocale } from "@/components/locale";
import { SectionHeading, Badge } from "@/components/ui";
import { ProgressChart } from "@/components/progress-chart";
import { SubmissionCard } from "@/components/submission-card";
import {
  criteria,
  criterionIds,
  countWords,
} from "@/domain/models";
import { useWritingSession } from "@/components/writing-session";
import { useCatalog } from "@/components/catalog-provider";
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
  const { t } = useLocale();
  const sample = state.submissions.find((s) => s.isDemo);
  const { getPrompt } = useCatalog();
  const { session: writing } = useWritingSession();
  const draftPrompt = writing ? getPrompt(writing.promptCode) : null;
  const progress = learningProgress(state);
  const { personal, latest } = progress;
  const scored = personal.filter((s) => s.evaluation.overall !== null).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const reference = scored[0] ?? sample;
  const sampleScores = !scored.length;
  const skillLabels = {
    argument: t("Phát triển luận điểm", "Argument development"),
    cohesion: t("Liên kết ý", "Cohesion"),
    precision: t("Diễn đạt chính xác", "Word precision"),
    sentence: t("Cấu trúc câu", "Sentence structure"),
  };
  const skillCounts = Object.entries(skillLabels).map(([skill, label]) => {
    const matches = personal.flatMap((submission) => submission.evaluation.findings.filter((finding) => finding.skill === skill));
    return { skill, label, count: matches.length, observations: matches.filter((finding) => finding.kind === "observation").length };
  }).filter((skill) => skill.count > 0).sort((a, b) => b.count - a.count);
  const days = state.profile.examDate
    ? Math.ceil(
        (new Date(state.profile.examDate + "T00:00:00").getTime() -
          new Date().setHours(0, 0, 0, 0)) /
          86400000,
      )
    : null;
  const completed = new Set(state.attempts.filter((a) => personal.some((s) => s.id === a.submissionId)).map((a) => a.submissionId)).size;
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
              {t("Chào trở lại,", "Welcome back,")} <span>{state.profile.name}.</span>
            </h1>
            <p>
              {t("Một bài viết tốt hơn bắt đầu từ", "Better writing starts with")} {" "}
              <strong>{t("một điều bạn hiểu rõ hơn.", "one thing you understand more clearly.")}</strong>
              <br className="desktop-break" /> {t("Hôm nay, cùng biến phản hồi thành bước tiến tiếp theo.", "Today, turn feedback into your next step.")}
            </p>
            <div className="hero-metrics">
              <div className="hero-metric">
                <span className="metric-icon">
                  <Flag size={20} />
                </span>
                <div>
                  <span className="micro-label">{t("MỤC TIÊU CỦA BẠN", "YOUR TARGET")}</span>
                  <strong>Band {state.profile.targetBand.toFixed(1)}</strong>
                </div>
              </div>
              <span className="metric-separator" />
              <div className="hero-metric">
                <span className="metric-icon">
                  <FilePenLine size={20} />
                </span>
                <div>
                  <span className="micro-label">{t("ĐÃ TỰ MÌNH HOÀN THÀNH", "YOUR COMPLETED ESSAYS")}</span>
                  <strong>
                    {personal.length} <small>{t("bài viết", "essays")}</small>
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
                      <span className="micro-label">{t("NGÀY THI", "EXAM DATE")}</span>
                      <strong>
                        {days >= 0 ? `${days} ${t("ngày nữa", "days to go")}` : t("Đã qua ngày hẹn", "Exam date has passed")}
                      </strong>
                    </div>
                  </div>
                </>
              )}
            </div>
            <div className="hero-footnote">
              <span className="status-dot" /> {t("Góc học tập cá nhân · Theo nhịp của bạn", "Your learning space · At your own pace")}
            </div>
          </div>
          <div className="next-step-card">
            <div className="flex items-center justify-between">
              <span className="eyebrow flex items-center gap-2">
                <span className="status-dot" />
                {writing ? t("TIẾP TỤC BẢN NHÁP", "CONTINUE YOUR DRAFT") : t("BƯỚC NHỎ HÔM NAY", "A SMALL STEP TODAY")}
              </span>
              <span className="step-number">01 / 04</span>
            </div>
            <h2>{draftPrompt?.title ?? t("Đưa một luận điểm đi xa hơn", "Take an argument further")}</h2>
            <p>
              {writing
                ? t("Bản nháp được lưu trong tài khoản. Tiếp tục ngay từ nơi bạn dừng lại.", "Your draft is saved to your account. Continue where you left off.")
                : t("Thêm một lý do, một ví dụ và một kết nối rõ ràng. Chỉ 5 phút để luyện điều tạo nên khác biệt.", "Add a reason, an example and a clear connection. Five focused minutes to practise.")}
            </p>
            <div className="next-step-meta">
              <span>
                <Clock3 size={14} />
                {writing
                  ? `${Math.ceil(writing.remainingSeconds / 60)} ${t("phút còn lại", "minutes left")}`
                  : t("5 phút tập trung", "5 focused minutes")}
              </span>
              <span>
                <PenLine size={14} />
                {writing
                  ? `${countWords(writing.content)} ${t("từ đã viết", "words written")}`
                  : "Task Response"}
              </span>
            </div>
            <Link
              href={
                writing
                  ? "/workspace"
                  : latest
                    ? `/practice?submission=${latest.id}&finding=${latest.evaluation.findings[0]?.id ?? ""}`
                    : "/library"
              }
              className="btn btn-primary w-full"
            >
              {writing ? <Play size={15} /> : <Sparkles size={16} />}
              {writing ? t("Tiếp tục viết", "Continue writing") : t("Bắt đầu bài luyện", "Start practising")}
              <ArrowRight size={16} className="ml-auto" />
            </Link>
            <Link href="/library" className="quiet-link">
              {t("Hoặc bắt đầu một bài viết mới", "Or start a new essay")} <ArrowUpRight size={13} />
            </Link>
          </div>
        </div>
      </section>
      <div className="container dashboard-body">
        <section>
          <SectionHeading
            eyebrow={t("NHÌN RÕ TỪNG KỸ NĂNG", "SEE EACH SKILL CLEARLY")}
            title={t("Bốn tiêu chí. Một hướng đi rõ ràng.", "Four criteria. A clear direction.")}
            action={
              <Link href="/guide" className="text-link">
                {t("Hiểu rubric", "Understand the rubric")} <ArrowRight size={15} />
              </Link>
            }
          />
          <div className="sample-note">
            <Layers3 size={14} />
            <span>
              {!reference ? t("Chưa có điểm để hiển thị. Hãy bắt đầu một bài viết mới.", "No scores to display yet. Start a new essay.") : sampleScores ? t("Bên dưới là điểm từ báo cáo mẫu, không đại diện cho năng lực của bạn. Bài kiểm tra cơ bản của bạn chưa có band.", "The scores below come from a sample report and do not represent your ability. Your basic checks have no band yet.") : t("Điểm ước lượng từ bài cá nhân được chấm gần nhất; có thể sai và không phải kết quả thi chính thức.", "Estimated scores from your latest scored essay; they may be wrong and are not official exam results.")}
            </span>
          </div>
          <div className="criteria-grid">
            {criterionIds.map((id) => {
              const Icon = icons[id];
              const score = reference?.evaluation.scores[id];
              return (
                <Link
                  href={
                    reference
                      ? `/reports/${reference.id}?criterion=${id}`
                      : "/reports"
                  }
                  className="criterion-card"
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
                      {sampleScores ? t("Band minh họa", "Illustrative band") : t("Band ước lượng", "Estimated band")}
                    </span>
                  </div>
                  <p>{sampleScores ? t(notes[id], "Sample feedback — open the report to explore the evidence.") : reference?.evaluation.findings.find((finding) => finding.criterion === id)?.title ?? t("Chưa có nhận xét cho tiêu chí này.", "No feedback for this criterion.")}</p>
                  <div className="criterion-bottom">
                    <span>{t(criteria[id].short, criteria[id].name)}</span>
                    <ArrowUpRight size={15} />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
        <section className="panel p-6 mt-6" aria-label={t("Các kỹ năng được nhắc trong bài cá nhân", "Skills mentioned in your essays")}>
          <SectionHeading eyebrow={t("TỪ DỮ LIỆU CỦA BẠN", "FROM YOUR OWN DATA")} title={t("Kỹ năng xuất hiện trong phản hồi", "Skills appearing in your feedback")} />
          <p className="muted text-sm mb-4">{t("Số lần kỹ năng được nhắc trong nhận xét của bài tự viết. Câu hỏi tự rà soát không phải lỗi đã xác nhận; số lần luyện không chứng minh mức thành thạo.", "Counts of skill mentions in feedback on your own essays. Reflection prompts are not confirmed errors; practice counts do not establish mastery.")}</p>
          {skillCounts.length ? <div className="habit-stats skill-stats">{skillCounts.map((skill) => <div key={skill.skill}><strong>{skill.count}</strong><span>{skill.label}</span><p className="muted text-xs">{skill.observations} {t("quan sát", "observations")} · {skill.count - skill.observations} {t("câu hỏi tự rà soát", "reflection prompts")}</p></div>)}</div> : <p className="muted">{t("Chưa có phản hồi từ bài tự viết để tổng hợp kỹ năng.", "There is no feedback on your own essays to summarise yet.")}</p>}
        </section>
        <div className="analytics-grid">
          <section className="panel chart-panel">
            <SectionHeading
              eyebrow={t("TỪNG BÀI VIẾT, TỪNG BƯỚC TIẾN", "ONE ESSAY AT A TIME")}
              title={t("Nhìn lại hành trình", "Look back at your journey")}
            />
            <ProgressChart
              submissions={state.submissions}
              target={state.profile.targetBand}
            />
            <div className="chart-insight">
              <span className="insight-icon">
                <MoveUpRight size={20} />
              </span>
              <div>
                <strong>{t("Tiến bộ cần được kiểm chứng trên bài mới", "Check your progress on a new essay")}</strong>
                <p>
                  {!reference ? t("Chưa có dữ liệu được chấm. Kiểm tra cơ bản không tạo điểm.", "No scored data is available. Basic checks do not create scores.") : sampleScores ? t("Biểu đồ dùng dữ liệu mẫu vì chưa có bài cá nhân được chấm band. Kiểm tra cơ bản không tạo điểm.", "The chart uses sample data because none of your essays has a band assessment. Basic checks do not create scores.") : t("Biểu đồ chỉ dùng bài cá nhân có điểm. Bài chưa được chấm không được đưa vào xu hướng.", "The chart includes only your scored essays. Unscored essays are excluded from the trend.")}
                </p>
              </div>
            </div>
          </section>
          <section className="panel cycle-panel">
            <p className="eyebrow">{t("KHÔNG CHỈ DỪNG Ở ĐIỂM SỐ", "GO BEYOND THE SCORE")}</p>
            <h2>{t("Một vòng học trọn vẹn", "A complete learning cycle")}</h2>
            <p className="muted mt-2">
              {t("Từ một bài viết đến một kỹ năng được luyện thêm.", "From one essay to a skill you practise further.")}
            </p>
            <div className="learning-cycle">
              {[
                {
                  n: "01",
                  title: t("Viết một bài", "Write an essay"),
                  text: t("Một đề, một lập trường của riêng bạn.", "One prompt, your own position."),
                  done: personal.length > 0,
                },
                {
                  n: "02",
                  title: t("Hiểu điều cần sửa", "Understand what to revise"),
                  text: t("Đọc dẫn chứng, chọn một điểm ưu tiên.", "Read the evidence and choose a priority."),
                  done: progress.read,
                },
                {
                  n: "03",
                  title: t("Luyện một kỹ năng", "Practise a skill"),
                  text: t("Thực hành ngắn, có mục tiêu rõ ràng.", "Short practice with a clear goal."),
                  done: progress.practiced,
                },
                {
                  n: "04",
                  title: t("Áp dụng vào bài mới", "Apply it to a new essay"),
                  text: t("Tự kiểm tra khi không còn gợi ý.", "Check yourself without hints."),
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
              {t("Xem lộ trình của bạn", "View your plan")} <ArrowRight size={15} />
            </Link>
          </section>
        </div>
        <div className="ledger-grid">
          <section>
            <SectionHeading
              eyebrow={t("GÓC NHÌN TỪ BÀI VIẾT", "INSIGHTS FROM YOUR WRITING")}
              title={t("Bài viết & phản hồi gần đây", "Recent essays & feedback")}
              action={
                <Link href="/reports" className="text-link">
                  {t("Xem tất cả", "View all")} <ArrowRight size={15} />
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
                  {t("Việc nhỏ, đều đặn", "Small, steady steps")}
                </h3>
                <Badge tone="green">{state.attempts.length} {t("bài luyện", "practice attempts")}</Badge>
              </div>
              <p className="muted mt-3">
                {t("Không cần viết cả bài mỗi ngày. Một đoạn được hiểu và sửa tốt cũng là một bước tiến.", "You do not need to write a whole essay each day. Understanding and revising one paragraph is a step forward.")}
              </p>
              <div className="habit-stats">
                <div>
                  <strong>{personal.length}</strong>
                  <span>{t("bài tự viết", "your essays")}</span>
                </div>
                <div>
                  <strong>{state.attempts.length}</strong>
                  <span>{t("lượt luyện", "practice attempts")}</span>
                </div>
                <div>
                  <strong>{completed}</strong>
                  <span>{t("bài có luyện tiếp", "essays with practice")}</span>
                </div>
              </div>
            </div>
            <div className="drill-teaser">
              <span className="eyebrow flex gap-2 items-center">
                <Lightbulb size={17} /> GỢI Ý CHO HÔM NAY
              </span>
              <h3>
                {t("Đừng chỉ nói “quan trọng”.", "Go beyond saying important.")}
                <br />
                {t("Hãy cho thấy vì sao.", "Show why it matters.")}
              </h3>
              <p className="essay-font">
                “Teachers play a very important role…”
              </p>
              <div className="drill-divider" />
              <p className="text-sm">
                {t("Giáo viên làm gì cụ thể, và điều đó thay đổi việc học như thế nào?", "What exactly do teachers do, and how does that change learning?")}
              </p>
              <Link
                href="/practice?submission=demo-03&finding=demo-argument"
                className="text-link mt-5"
              >
                {t("Thử bài luyện 5 phút", "Try the 5-minute practice")} <ArrowRight size={15} />
              </Link>
            </div>
          </aside>
        </div>
        <section className="panel resource-section">
          <SectionHeading
            eyebrow={t("HỌC CÓ CHỦ ĐÍCH", "LEARN WITH PURPOSE")}
            title={t("Một chút hướng dẫn, đúng lúc bạn cần", "Guidance when you need it")}
            action={<BookOpen size={22} className="green-text" />}
          />
          <div className="resource-grid">
            {[
              {
                tag: t("HIỂU TIÊU CHÍ", "UNDERSTAND THE CRITERIA"),
                title: t("Rubric không phải một bí ẩn", "The rubric is no mystery"),
                text: t("Bốn góc nhìn giúp bạn tự đọc lại bài viết rõ ràng hơn.", "Four perspectives to help you review your writing more clearly."),
                href: "/guide",
                cta: t("Khám phá rubric", "Explore the rubric"),
              },
              {
                tag: t("CHỌN ĐỀ PHÙ HỢP", "CHOOSE YOUR PROMPT"),
                title: t("Một đề mới, một cơ hội áp dụng", "A new prompt, a chance to apply your learning"),
                text: t("Luyện kỹ năng vừa học trên một chủ đề khác để kiểm tra mình.", "Try the skill you practised on another topic to check yourself."),
                href: "/library",
                cta: t("Mở thư viện đề", "Open the prompt library"),
              },
              {
                tag: t("XÂY NHỊP HỌC", "BUILD A LEARNING RHYTHM"),
                title: t("Tập trung vào một việc tiếp theo", "Focus on one next step"),
                text: t("Một lộ trình nhỏ nối bài viết, bài luyện và lần áp dụng mới.", "A small plan connects your writing, practice and next attempt."),
                href: "/plan",
                cta: t("Xem lộ trình cá nhân", "View your personal plan"),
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
