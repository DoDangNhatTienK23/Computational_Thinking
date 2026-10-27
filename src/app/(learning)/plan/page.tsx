"use client";

import Link from "next/link";
import {
  ArrowRight,
  Check,
  PenLine,
  MessageSquareText,
  Dumbbell,
  Sprout,
  Clock3,
  Info,
} from "lucide-react";
import { useLearning } from "@/components/learning-provider";
import { Badge, PageIntro } from "@/components/ui";
import { criteria } from "@/domain/models";
import { learningProgress } from "@/domain/learning";

export default function Plan() {
  const { state } = useLearning();
  const progress = learningProgress(state);
  const { personal, latest, relevantAttempts: attempts } = progress;
  const finding = latest?.evaluation.findings[0];
  const applied =
    !!latest &&
    state.submissions.some((s) => s.revisionOf === latest.id && !s.isDemo);
  const steps = [
    {
      icon: PenLine,
      title: "Viết theo cách của bạn",
      time: "40 phút",
      text: "Chọn một đề, xác định lập trường và hoàn thành bài Task 2. Không cần chờ đến khi cảm thấy hoàn hảo.",
      reason: "Cần một bài viết thật để tìm ra điều đáng luyện.",
      href: state.draft ? "/workspace" : "/library",
      cta: state.draft ? "Tiếp tục bản nháp" : "Chọn đề để viết",
      done: personal.length > 0,
    },
    {
      icon: MessageSquareText,
      title: "Đọc dẫn chứng, chọn một điểm",
      time: "3–5 phút",
      text: "Đọc lại câu được trích trong bài. Diễn đạt vấn đề bằng lời của bạn, rồi chọn một điều muốn sửa trước.",
      reason: latest?.isDemo
        ? "Bạn đang khám phá phản hồi mẫu. Viết bài riêng để bắt đầu chu kỳ cá nhân."
        : "Kiểm tra cơ bản chưa đánh giá ngữ nghĩa; dùng dẫn chứng để tự rà soát.",
      href: latest ? `/reports/${latest.id}` : "/reports",
      cta: "Mở phản hồi gần nhất",
      done: progress.read,
    },
    {
      icon: Dumbbell,
      title: "Luyện một kỹ năng cụ thể",
      time: "Khoảng 5 phút",
      text: "Làm bài luyện ngắn gắn với dẫn chứng. Tự đọc lại theo checklist trước khi hoàn thành.",
      reason: finding
        ? `Gắn trực tiếp với: “${finding.title}”.`
        : "Một hoạt động nhỏ giúp chuyển nhận xét thành việc có thể làm ngay.",
      href:
        latest && finding
          ? `/practice?submission=${latest.id}&finding=${finding.id}`
          : "/reports",
      cta: attempts.length ? "Xem lại bài luyện" : "Bắt đầu luyện",
      done: attempts.length > 0,
    },
    {
      icon: Sprout,
      title: "Tự sửa, rồi thử trên một đề mới",
      time: "10–40 phút",
      text: "Áp dụng kỹ năng vào bản sửa. Sau đó viết một đoạn hoặc bài ở đề khác, không nhìn ví dụ để kiểm tra khả năng vận dụng.",
      reason:
        "Sửa được khi có hướng dẫn chưa đủ để kết luận bạn đã tự làm được ở bài mới.",
      href:
        latest && !applied
          ? `/workspace?prompt=${latest.promptId}&revision=${latest.id}`
          : "/library",
      cta: applied ? "Chọn một đề mới" : "Mở bản tự sửa",
      done: progress.transferred,
    },
  ];
  return (
    <div className="container page-body">
      <PageIntro
        eyebrow="ÍT HƠN, NHƯNG CÓ CHỦ ĐÍCH"
        title="Chỉ cần rõ bước tiếp theo."
        description="Một chu kỳ nhỏ nối bài viết, phản hồi, bài luyện và lần áp dụng mới. Bạn chủ động chọn nhịp học."
      />
      <div className="plan-layout">
        <section className="plan-steps">
          {steps.map((step, i) => (
            <article
              className={`plan-step panel ${step.done ? "done" : ""}`}
              key={step.title}
            >
              <div className="plan-number">
                {step.done ? <Check size={21} /> : `0${i + 1}`}
              </div>
              <div className="plan-step-content">
                <div className="flex flex-wrap items-center gap-3 mb-3">
                  <span className="eyebrow">BƯỚC {i + 1}</span>
                  <span className="text-xs muted flex items-center gap-1">
                    <Clock3 size={12} />
                    {step.time}
                  </span>
                  {step.done && <Badge tone="green">Đã có hoạt động</Badge>}
                </div>
                <h2>{step.title}</h2>
                <p className="muted mt-3">{step.text}</p>
                <p className="step-reason">
                  <Info size={14} />
                  {step.reason}
                </p>
                <Link href={step.href} className="text-link">
                  {step.cta}
                  <ArrowRight size={15} />
                </Link>
              </div>
              <step.icon
                className="plan-step-icon"
                size={23}
                strokeWidth={1.5}
              />
            </article>
          ))}
        </section>
        <aside className="plan-aside">
          <div className="plan-goal">
            <span className="eyebrow">ĐÍCH ĐẾN CỦA BẠN</span>
            <div className="plan-band">
              {state.profile.targetBand.toFixed(1)}
              <span>Band mục tiêu</span>
            </div>
            <p>
              Mục tiêu định hướng việc học. Chất lượng từng bài và khả năng tự
              áp dụng mới là điều cần quan sát.
            </p>
          </div>
          <div className="panel p-6 mt-5">
            <p className="eyebrow">TRỌNG TÂM GỢI Ý</p>
            <h3 className="mt-3">
              {finding
                ? criteria[finding.criterion].short
                : "Bắt đầu từ một bài viết"}
            </h3>
            <p className="muted mt-3 text-sm">
              {finding?.action ?? "Hãy viết một bài để có điểm bắt đầu cụ thể."}
            </p>
            <div className="notice mt-5">
              <Info size={17} />
              <p>
                Lộ trình dựa trên bài gần nhất và hoạt động đã lưu. Chưa có mô
                hình tự động xác định mức thành thạo.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
