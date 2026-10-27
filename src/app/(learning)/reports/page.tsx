"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Search,
  Files,
  FileCheck2,
  Dumbbell,
} from "lucide-react";
import { useLearning } from "@/components/learning-provider";
import { PageIntro, EmptyState } from "@/components/ui";
import { SubmissionCard } from "@/components/submission-card";
import { getPrompt } from "@/data/prompts";

export default function Reports() {
  const { state } = useLearning();
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const personal = state.submissions.filter((s) => !s.isDemo);
  const submissions = state.submissions.filter(
    (s) =>
      (filter === "all" ||
        (filter === "personal" && !s.isDemo) ||
        (filter === "sample" && s.isDemo)) &&
      `${getPrompt(s.promptId)?.title} ${getPrompt(s.promptId)?.text}`
        .toLocaleLowerCase("vi")
        .includes(search.toLocaleLowerCase("vi")),
  );
  return (
    <div className="container page-body">
      <PageIntro
        eyebrow="HIỂU BÀI VIẾT, BIẾT BƯỚC TIẾP THEO"
        title="Mỗi bài viết đều có điều để học."
        description="Đọc lại bằng chứng, hiểu một vấn đề và chọn điều bạn sẽ luyện tiếp."
      >
        <Link href="/library" className="btn btn-primary">
          Viết bài mới <ArrowUpRight size={16} />
        </Link>
      </PageIntro>
      <div className="stats-row">
        {[
          {
            icon: Files,
            value: personal.length,
            label: "Bài tự viết",
            detail: "Tách riêng dữ liệu mẫu",
          },
          {
            icon: Dumbbell,
            value: state.attempts.length,
            label: "Bài luyện đã hoàn thành",
            detail: "Có tự rà soát theo checklist",
          },
          {
            icon: FileCheck2,
            value: personal.filter((s) => !!s.revisionOf).length,
            label: "Phiên bản tự sửa",
            detail: "Bản nộp gốc được giữ nguyên",
          },
        ].map((stat) => (
          <div key={stat.label} className="panel stat-card">
            <span className="stat-icon">
              <stat.icon size={21} />
            </span>
            <div>
              <span className="muted text-sm">{stat.label}</span>
              <strong>{stat.value}</strong>
              <span className="text-xs muted">{stat.detail}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="reports-toolbar">
        <div className="segmented">
          {[
            ["all", "Tất cả"],
            ["personal", `Bài của tôi (${personal.length})`],
            ["sample", "Báo cáo mẫu"],
          ].map(([id, label]) => (
            <button
              key={id}
              className={filter === id ? "selected" : ""}
              aria-pressed={filter === id}
              onClick={() => setFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="search-field">
          <Search size={17} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm bài viết…"
            aria-label="Tìm bài viết"
          />
        </div>
      </div>
      <div className="submission-list">
        {submissions.map((s) => (
          <SubmissionCard submission={s} key={s.id} />
        ))}
      </div>
      {!submissions.length && (
        <div className="panel">
          <EmptyState
            title={
              search
                ? "Chưa tìm thấy bài viết"
                : "Hành trình bắt đầu từ bài đầu tiên"
            }
            description={
              search
                ? "Thử tìm bằng một từ khóa khác."
                : "Chọn một đề, viết theo nhịp của bạn và quay lại đây để nhìn rõ bước tiếp theo."
            }
            href="/library"
            label="Chọn đề để viết"
          />
        </div>
      )}
      <p className="page-fineprint">
        Báo cáo mẫu dùng điểm minh họa để giới thiệu trải nghiệm. Bài của bạn
        nhận kiểm tra cơ bản; chưa có band khi chưa được AI hoặc người chấm đánh
        giá.
      </p>
    </div>
  );
}
