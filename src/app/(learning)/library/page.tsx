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
import { prompts } from "@/data/prompts";
import { criteria, questionTypes } from "@/domain/models";
import { useLearning } from "@/components/learning-provider";
import { Badge, Button, EmptyState, PageIntro } from "@/components/ui";

export default function Library() {
  const { state, dispatch } = useLearning();
  const [search, setSearch] = useState("");
  const [topic, setTopic] = useState("all");
  const [type, setType] = useState("all");
  const [savedOnly, setSavedOnly] = useState(false);
  const filtered = useMemo(
    () =>
      prompts.filter(
        (p) =>
          (topic === "all" || p.topic === topic) &&
          (type === "all" || p.type === type) &&
          (!savedOnly || state.bookmarks.includes(p.id)) &&
          `${p.title} ${p.text} ${p.topic}`
            .toLocaleLowerCase("vi")
            .includes(search.toLocaleLowerCase("vi")),
      ),
    [search, topic, type, savedOnly, state.bookmarks],
  );
  return (
    <div className="container page-body">
      <PageIntro
        eyebrow="MỘT ĐỀ MỚI, MỘT CƠ HỘI MỚI"
        title="Bạn muốn viết về điều gì?"
        description="Chọn một chủ đề để bắt đầu. Đề được biên soạn cho bản POC, không phải đề thi chính thức."
      >
        <div className="library-count">
          <strong>{prompts.length.toString().padStart(2, "0")}</strong>
          <span>
            đề Task 2<br />
            sẵn sàng để khám phá
          </span>
        </div>
      </PageIntro>
      <div className="library-feature">
        <div>
          <Badge tone="green">ĐỀ GỢI Ý · TASK RESPONSE</Badge>
          <h2>
            AI có thể dạy học.
            <br />
            <span>Nhưng có thể thay thế giáo viên?</span>
          </h2>
          <p>
            Thử nhìn một vấn đề từ hai phía, rồi xây dựng lập trường của riêng
            bạn.
          </p>
          <Link
            href="/workspace?prompt=education-ai"
            className="btn btn-primary"
          >
            Viết về chủ đề này <ArrowRight size={16} />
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
      <div className="filter-bar">
        <div className="search-field">
          <Search size={18} />
          <input
            aria-label="Tìm kiếm đề"
            placeholder="Tìm chủ đề, từ khóa…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          aria-label="Lọc chủ đề"
          className="input filter-select"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
        >
          <option value="all">Tất cả chủ đề</option>
          {[...new Set(prompts.map((p) => p.topic))].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select
          aria-label="Lọc dạng đề"
          className="input filter-select"
          value={type}
          onChange={(e) => setType(e.target.value)}
        >
          <option value="all">Tất cả dạng đề</option>
          {questionTypes.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <button
          className={`filter-bookmark ${savedOnly ? "is-active" : ""}`}
          onClick={() => setSavedOnly((v) => !v)}
          aria-pressed={savedOnly}
        >
          <Bookmark size={16} fill={savedOnly ? "currentColor" : "none"} /> Đã
          lưu ({state.bookmarks.length})
        </button>
      </div>
      <div className="flex items-center justify-between gap-3 mb-5">
        <p className="muted text-sm">{filtered.length} đề phù hợp</p>
        <Button
          variant="ghost"
          disabled={!filtered.length}
          onClick={() => {
            const recent = new Set(
              state.submissions
                .filter((s) => !s.isDemo)
                .slice(0, 3)
                .map((s) => s.promptId),
            );
            const unused = filtered.filter((p) => !recent.has(p.id));
            const pool = unused.length ? unused : filtered;
            const prompt = pool[Math.floor(Math.random() * pool.length)];
            window.location.assign(`/workspace?prompt=${prompt.id}`);
          }}
        >
          <Shuffle size={15} /> Chọn ngẫu nhiên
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
                      ? `Bỏ lưu ${p.title}`
                      : `Lưu ${p.title}`
                  }
                  aria-pressed={state.bookmarks.includes(p.id)}
                  className={`icon-button ${state.bookmarks.includes(p.id) ? "green-text" : "muted"}`}
                  onClick={() =>
                    dispatch({ type: "bookmark/toggle", promptId: p.id })
                  }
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
                  <Clock3 size={13} /> 40 phút
                </span>
                <Link href={`/workspace?prompt=${p.id}`} className="text-link">
                  Bắt đầu viết <ArrowUpRight size={16} />
                </Link>
              </div>
              <div className="prompt-focus">
                Góc luyện gợi ý: {criteria[p.focus].short}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="panel">
          <EmptyState
            title="Chưa tìm thấy đề phù hợp"
            description="Thử một từ khóa khác hoặc nới bộ lọc để khám phá thêm."
          />
          <div className="text-center pb-8">
            <Button
              variant="secondary"
              onClick={() => {
                setSearch("");
                setTopic("all");
                setType("all");
                setSavedOnly(false);
              }}
            >
              <FilterX size={16} /> Xóa bộ lọc
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
