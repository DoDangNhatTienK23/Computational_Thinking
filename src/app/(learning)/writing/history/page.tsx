"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Search, Files, FileCheck2, Dumbbell } from "lucide-react";
import { useLearning } from "@/components/learning-provider";
import { useLocale } from "@/components/locale";
import { PageIntro, EmptyState, Button } from "@/components/ui";
import { SubmissionCard } from "@/components/submission-card";
import { AwaitingEssays } from "@/components/grading-status";
import { useCatalog } from "@/components/catalog-provider";

export default function Reports() {
  const { submissions: all, attempts } = useLearning();
  const { getPrompt } = useCatalog();
  const { t } = useLocale();
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [topic, setTopic] = useState("");
  const [page, setPage] = useState(1);
  const personal = all.filter((s) => !s.isDemo);
  const topics = [...new Set(all.map((s) => getPrompt(s.promptId)?.topic).filter(Boolean))].sort();
  const invalidRange = !!from && !!to && from > to;
  const submissions = all.filter((s) => {
    const prompt = getPrompt(s.promptId);
    const created = new Date(s.createdAt);
    const date = `${created.getFullYear()}-${String(created.getMonth() + 1).padStart(2, "0")}-${String(created.getDate()).padStart(2, "0")}`;
    return !invalidRange &&
      (filter === "all" || (filter === "personal" && !s.isDemo) || (filter === "sample" && s.isDemo)) &&
      `${prompt?.title ?? ""} ${prompt?.text ?? ""}`.toLocaleLowerCase().includes(search.toLocaleLowerCase()) &&
      (!from || date >= from) && (!to || date <= to) && (!topic || prompt?.topic === topic);
  }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const pages = Math.max(1, Math.ceil(submissions.length / 5));
  const currentPage = Math.min(page, pages);
  const filtered = filter !== "all" || !!search || !!from || !!to || !!topic;
  function reset() {
    setFilter("all"); setSearch(""); setFrom(""); setTo(""); setTopic(""); setPage(1);
  }
  return (
    <div className="container page-body">
      <PageIntro
        eyebrow={t("HIỂU BÀI VIẾT, BIẾT BƯỚC TIẾP THEO", "UNDERSTAND YOUR WRITING, FIND YOUR NEXT STEP")}
        title={t("Mỗi bài viết đều có điều để học.", "Every essay has something to teach you.")}
        description={t("Đọc lại bằng chứng, hiểu một vấn đề và chọn điều bạn sẽ luyện tiếp.", "Read the evidence, understand one point and choose what to practise next.")}
      >
        <Link href="/writing/prompts" className="btn btn-primary">{t("Viết bài mới", "Write a new essay")} <ArrowUpRight size={16} /></Link>
      </PageIntro>
      <div className="stats-row">
        {[
          { icon: Files, value: personal.length, label: t("Bài tự viết", "Your essays"), detail: t("Tách riêng dữ liệu mẫu", "Sample data excluded") },
          { icon: Dumbbell, value: attempts.filter((a) => a.status === "done").length, label: t("Bài luyện đã hoàn thành", "Completed practice"), detail: t("Có tự rà soát theo checklist", "With checklist self-review") },
          { icon: FileCheck2, value: personal.filter((s) => !!s.revisionOf).length, label: t("Phiên bản tự sửa", "Your revisions"), detail: t("Bản nộp gốc được giữ nguyên", "Original submissions are preserved") },
        ].map((stat) => (
          <div key={stat.label} className="panel stat-card"><span className="stat-icon"><stat.icon size={21} /></span><div><span className="muted text-sm">{stat.label}</span><strong>{stat.value}</strong><span className="text-xs muted">{stat.detail}</span></div></div>
        ))}
      </div>
      <AwaitingEssays />
      <div className="reports-toolbar">
        <div className="segmented" aria-label={t("Loại bài viết", "Essay type")}>
          {[["all", t("Tất cả", "All")], ["personal", `${t("Bài của tôi", "My essays")} (${personal.length})`], ["sample", t("Báo cáo mẫu", "Sample reports")]].map(([id, label]) => (
            <button key={id} className={filter === id ? "selected" : ""} aria-pressed={filter === id} onClick={() => { setFilter(id); setPage(1); }}>{label}</button>
          ))}
        </div>
        <div className="search-field"><Search size={17} /><input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder={t("Tìm bài viết…", "Search essays…")} aria-label={t("Tìm bài viết", "Search essays")} /></div>
      </div>
      <div className="flex flex-wrap items-end gap-3 mb-6">
        <label className="field-label">{t("Từ ngày", "From date")}<input className="input" type="date" value={from} max={to || undefined} onChange={(e) => { setFrom(e.target.value); setPage(1); }} /></label>
        <label className="field-label">{t("Đến ngày", "To date")}<input className="input" type="date" value={to} min={from || undefined} onChange={(e) => { setTo(e.target.value); setPage(1); }} /></label>
        <label className="field-label">{t("Chủ đề", "Topic")}<select className="input" value={topic} onChange={(e) => { setTopic(e.target.value); setPage(1); }}><option value="">{t("Mọi chủ đề", "All topics")}</option>{topics.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
        {filtered && <Button variant="secondary" onClick={reset}>{t("Đặt lại bộ lọc", "Reset filters")}</Button>}
      </div>
      {invalidRange && <p className="inline-warning mb-4" role="alert">{t("Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.", "The end date must be on or after the start date.")}</p>}
      <p className="muted text-sm mb-4" role="status">{submissions.length} {t("bài viết phù hợp", "matching essays")}</p>
      <div className="submission-list">{submissions.slice((currentPage - 1) * 5, currentPage * 5).map((s) => <SubmissionCard submission={s} key={s.id} />)}</div>
      {!submissions.length && <div className="panel"><EmptyState
        title={filtered ? t("Không có bài viết khớp bộ lọc", "No essays match your filters") : t("Hành trình bắt đầu từ bài đầu tiên", "Your journey starts with your first essay")}
        description={filtered ? t("Đổi khoảng ngày, chủ đề hoặc đặt lại bộ lọc để xem thêm bài.", "Change the date range or topic, or reset the filters.") : t("Chọn một đề, viết theo nhịp của bạn và quay lại đây để nhìn rõ bước tiếp theo.", "Choose a prompt, write at your own pace and return to find your next step.")}
        href={filtered ? undefined : "/writing/prompts"} label={filtered ? undefined : t("Chọn đề để viết", "Choose a writing prompt")}
      /></div>}
      {pages > 1 && <nav className="flex items-center justify-center gap-4 mt-6" aria-label={t("Phân trang lịch sử", "History pagination")}>
        <Button variant="secondary" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>{t("Trước", "Previous")}</Button>
        <span>{t("Trang", "Page")} {currentPage} / {pages}</span>
        <Button variant="secondary" disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}>{t("Tiếp", "Next")}</Button>
      </nav>}
      <p className="page-fineprint">{t("Báo cáo mẫu dùng điểm minh họa. Kiểm tra cơ bản không có band; band chỉ xuất hiện khi có kết quả chấm. Điểm ước lượng có thể sai, không phải kết quả thi chính thức.", "Sample reports use illustrative scores. Basic checks have no band; scores appear only when an assessment is available. Estimates may be wrong and are not official exam results.")}</p>
    </div>
  );
}
