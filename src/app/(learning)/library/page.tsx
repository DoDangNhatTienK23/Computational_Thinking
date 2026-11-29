"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Search,
  ArrowUpRight,
  Bookmark,
  Shuffle,
  Clock3,
  FilterX,
  ArrowRight,
} from "lucide-react";
import { useCatalog } from "@/components/catalog-provider";
import { criteria, questionTypes } from "@/domain/models";
import { useLearning } from "@/components/learning-provider";
import { useLocale } from "@/components/locale";
import { WritingApiError, requestRandomPrompt } from "@/services/writing-api";
import { Badge, Button, EmptyState, PageIntro } from "@/components/ui";

export default function Library() {
  const { state, toggleBookmark, syncError } = useLearning();
  const { prompts } = useCatalog();
  const { t } = useLocale();
  const [search, setSearch] = useState("");
  const [topic, setTopic] = useState("all");
  const [type, setType] = useState("all");
  const [difficulty, setDifficulty] = useState("all");
  const [savedOnly, setSavedOnly] = useState(false);
  const [picking, setPicking] = useState(false);
  const [pickError, setPickError] = useState("");
  const difficultyNames: Record<number, string> = { 1: t("Dễ", "Easy"), 2: t("Trung bình", "Medium"), 3: t("Khó", "Hard") };
  const filtered = useMemo(
    () =>
      prompts.filter(
        (p) =>
          (topic === "all" || p.topic === topic) &&
          (type === "all" || p.type === type) &&
          (difficulty === "all" || String(p.difficulty) === difficulty) &&
          (!savedOnly || state.bookmarks.includes(p.id)) &&
          `${p.title} ${p.text} ${p.topic}`
            .toLocaleLowerCase("vi")
            .includes(search.toLocaleLowerCase("vi")),
      ),
    [prompts, search, topic, type, difficulty, savedOnly, state.bookmarks],
  );
  return (
    <div className="container page-body">
      <PageIntro
        eyebrow={t("MỘT ĐỀ MỚI, MỘT CƠ HỘI MỚI", "A NEW PROMPT, A NEW OPPORTUNITY")}
        title={t("Bạn muốn viết về điều gì?", "What would you like to write about?")}
        description={t("Chọn một chủ đề để bắt đầu. Đề được biên soạn cho bản POC, không phải đề thi chính thức.", "Choose a topic to begin. These prompts were authored for the POC and are not official exam questions.")}
      >
        <div className="library-count">
          <strong>{prompts.length.toString().padStart(2, "0")}</strong>
          <span>
            {t("đề Task 2", "Task 2 prompts")}<br />
            {t("sẵn sàng để khám phá", "ready to explore")}
          </span>
        </div>
      </PageIntro>
      {prompts.some((p) => p.id === "education-ai") && (
        <div className="library-feature">
          <div>
            <Badge tone="green">{t("ĐỀ GỢI Ý · TASK RESPONSE", "FEATURED PROMPT · TASK RESPONSE")}</Badge>
            <h2>
              {t("AI có thể dạy học.", "AI can teach.")}
              <br />
              <span>{t("Nhưng có thể thay thế giáo viên?", "But can it replace teachers?")}</span>
            </h2>
            <p>
              {t("Thử nhìn một vấn đề từ hai phía, rồi xây dựng lập trường của riêng bạn.", "Explore both sides of an issue, then build your own position.")}
            </p>
            <Link
              href="/workspace?prompt=education-ai"
              className="btn btn-primary"
            >
              {t("Viết về chủ đề này", "Write about this topic")} <ArrowRight size={16} />
            </Link>
          </div>
          <div className="feature-illustration" aria-hidden="true">
            <div className="illus-sheet sheet-back" />
            <div className="illus-sheet sheet-front">
              <span className="illus-label">THE ART OF AN ARGUMENT</span>
              <span className="illus-title">
                A point.
                <br />A reason.
                <br />
                <em>A perspective.</em>
              </span>
              <div className="illus-lines">
                <i />
                <i />
                <i />
              </div>
              <span className="illus-seal">B.</span>
            </div>
            <span className="illus-spark">✦</span>
          </div>
        </div>
      )}
      <div className="filter-bar">
        <div className="search-field">
          <Search size={18} />
          <input
            aria-label={t("Tìm kiếm đề", "Search prompts")}
            placeholder={t("Tìm chủ đề, từ khóa…", "Search topics or keywords…")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          aria-label={t("Lọc chủ đề", "Filter by topic")}
          className="input filter-select"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
        >
          <option value="all">{t("Tất cả chủ đề", "All topics")}</option>
          {[...new Set(prompts.map((p) => p.topic))].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select
          aria-label={t("Lọc dạng đề", "Filter by question type")}
          className="input filter-select"
          value={type}
          onChange={(e) => setType(e.target.value)}
        >
          <option value="all">{t("Tất cả dạng đề", "All question types")}</option>
          {questionTypes.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select
          aria-label={t("Lọc độ khó", "Filter by difficulty")}
          className="input filter-select"
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value)}
        >
          <option value="all">{t("Tất cả độ khó", "All difficulty levels")}</option>
          {[1, 2, 3].map((level) => (
            <option key={level} value={level}>{difficultyNames[level]}</option>
          ))}
        </select>
        <button
          className={`filter-bookmark ${savedOnly ? "is-active" : ""}`}
          onClick={() => setSavedOnly((v) => !v)}
          aria-pressed={savedOnly}
        >
          <Bookmark size={16} fill={savedOnly ? "currentColor" : "none"} /> {t("Đã lưu", "Saved")} ({prompts.filter((p) => state.bookmarks.includes(p.id)).length})
        </button>
      </div>
      {syncError && <p className="inline-warning mb-5" role="alert">{syncError}</p>}
      {pickError && <p className="inline-warning mb-5" role="alert">{pickError}</p>}
      <div className="flex items-center justify-between gap-3 mb-5">
        <p className="muted text-sm">{filtered.length} {t("đề phù hợp", "matching prompts")}</p>
        <Button
          variant="ghost"
          disabled={!filtered.length || picking}
          onClick={async () => {
            setPicking(true);
            setPickError("");
            try {
              // Máy chủ chọn theo trọng số, tránh đề gặp gần đây và ghi lịch sử.
              const picked = await requestRandomPrompt(filtered.map((p) => p.id));
              window.location.assign(`/workspace?prompt=${picked.code}${picked.repeated ? "&repeated=1" : ""}`);
            } catch (error) {
              setPickError(error instanceof WritingApiError ? error.message : t("Chưa chọn được đề. Hãy kiểm tra kết nối và thử lại.", "Could not pick a prompt. Check your connection and try again."));
              setPicking(false);
            }
          }}
        >
          <Shuffle size={15} /> {t("Chọn ngẫu nhiên", "Pick a random prompt")}
        </Button>
      </div>
      {filtered.length ? (
        <div className="prompt-grid">
          {filtered.map((p) => (
            <article key={p.id} className="prompt-card">
              <div className="flex items-center justify-between gap-3">
                <Badge>{p.topic}</Badge>
                <button
                  aria-label={
                    state.bookmarks.includes(p.id)
                      ? `${t("Bỏ lưu", "Unsave")} ${p.title}`
                      : `${t("Lưu", "Save")} ${p.title}`
                  }
                  aria-pressed={state.bookmarks.includes(p.id)}
                  className={`icon-button ${state.bookmarks.includes(p.id) ? "green-text" : "muted"}`}
                  onClick={() => void toggleBookmark(p.id)}
                >
                  <Bookmark
                    size={18}
                    fill={
                      state.bookmarks.includes(p.id) ? "currentColor" : "none"
                    }
                  />
                </button>
              </div>
              <span className="prompt-type">{p.type}</span>
              <h3>{p.title}</h3>
              <p className="prompt-excerpt" lang="en">
                {p.text}
              </p>
              <p className="prompt-instruction" lang="en">
                {p.instruction}
              </p>
              <div className="prompt-card-footer">
                <span>
                  <Clock3 size={13} /> {p.minutes} {t("phút", "minutes")}
                  {p.difficulty ? ` · ${difficultyNames[p.difficulty]}` : ""}
                </span>
                <Link href={`/workspace?prompt=${p.id}`} className="text-link">
                  {t("Bắt đầu viết", "Start writing")} <ArrowUpRight size={16} />
                </Link>
              </div>
              <div className="prompt-focus">
                {t("Góc luyện gợi ý:", "Suggested focus:")} {t(criteria[p.focus].short, criteria[p.focus].name)}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="panel">
          <EmptyState
            title={t("Chưa tìm thấy đề phù hợp", "No matching prompts")}
            description={t("Thử một từ khóa khác hoặc nới bộ lọc để khám phá thêm.", "Try another keyword or broaden the filters.")}
          />
          <div className="text-center pb-8">
            <Button
              variant="secondary"
              onClick={() => {
                setSearch("");
                setTopic("all");
                setType("all");
                setDifficulty("all");
                setSavedOnly(false);
              }}
            >
              <FilterX size={16} /> {t("Xóa bộ lọc", "Reset filters")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
