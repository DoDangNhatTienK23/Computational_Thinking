"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Clock3, Search, Shuffle } from "lucide-react";
import { useLocale } from "./locale";
import { Badge, Button, EmptyState, PageIntro } from "./ui";
import { useSpeakingAttempts } from "./use-speaking-attempts";
import { suggestPromptCode, SPEAKING_PART2_MAX_SECONDS, type SpeakingPrompt } from "@/domain/speaking";

/** Danh sách đề Speaking, cùng kiểu với thư viện đề Writing. */
export function SpeakingPromptList({ prompts }: { prompts: SpeakingPrompt[] }) {
  const { t } = useLocale();
  const router = useRouter();
  const { attempts } = useSpeakingAttempts();
  const [search, setSearch] = useState("");
  const [topic, setTopic] = useState("all");
  const [newOnly, setNewOnly] = useState(false);
  const done = new Set(attempts.filter((item) => item.status !== "failed").map((item) => item.promptCode));
  const suggested = suggestPromptCode(prompts.map((item) => item.code), attempts);
  const filtered = prompts.filter((item) =>
    (topic === "all" || item.topic === topic) &&
    (!newOnly || !done.has(item.code)) &&
    `${item.title} ${item.text} ${item.topic}`.toLocaleLowerCase("vi").includes(search.toLocaleLowerCase("vi")));
  return (
    <div className="container page-body">
      <PageIntro
        eyebrow={t("MỘT ĐỀ MỚI, MỘT LƯỢT NÓI MỚI", "A NEW PROMPT, A NEW TURN TO SPEAK")}
        title={t("Chọn điều bạn muốn kể.", "Choose what you want to talk about.")}
        description={t("Đề Part 2 để luyện nói một mạch trong hai phút.", "Part 2 cue cards to practise a two-minute long turn.")}
      />
      <div className="filter-bar">
        <div className="search-field">
          <Search size={18} />
          <input aria-label={t("Tìm kiếm đề", "Search prompts")} placeholder={t("Tìm chủ đề, từ khóa…", "Search topics or keywords…")} value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
        <select aria-label={t("Lọc chủ đề", "Filter by topic")} className="input filter-select" value={topic} onChange={(event) => setTopic(event.target.value)}>
          <option value="all">{t("Tất cả chủ đề", "All topics")}</option>
          {[...new Set(prompts.map((item) => item.topic))].map((item) => <option key={item}>{item}</option>)}
        </select>
        <button className={`filter-bookmark ${newOnly ? "is-active" : ""}`} onClick={() => setNewOnly((value) => !value)} aria-pressed={newOnly}>
          {t("Chưa làm", "Not done yet")}
        </button>
      </div>
      <div className="flex items-center justify-between gap-3 mb-5">
        <p className="muted text-sm">{filtered.length} {t("đề phù hợp", "matching prompts")}</p>
        <Button variant="ghost" disabled={!filtered.length} onClick={() => router.push(`/speaking/record?prompt=${filtered[Math.floor(Math.random() * filtered.length)].code}`)}>
          <Shuffle size={15} /> {t("Chọn ngẫu nhiên", "Pick a random prompt")}
        </Button>
      </div>
      {filtered.length ? (
        <div className="prompt-grid">
          {filtered.map((item) => (
            <article key={item.code} className="prompt-card">
              <div className="flex items-center justify-between gap-3">
                <Badge>{item.topic}</Badge>
                {done.has(item.code) ? <Badge tone="neutral">{t("Đã làm", "Done")}</Badge> : item.code === suggested && <Badge tone="green">{t("Gợi ý cho bạn", "Suggested")}</Badge>}
              </div>
              <span className="prompt-type">Part {item.part}</span>
              <h3>{item.title}</h3>
              <p className="prompt-excerpt" lang="en">{item.text}</p>
              <p className="prompt-instruction" lang="en">You should say: {item.points.join(" · ")}</p>
              <div className="prompt-card-footer">
                <span><Clock3 size={13} /> {SPEAKING_PART2_MAX_SECONDS / 60} {t("phút", "minutes")}</span>
                <Link href={`/speaking/record?prompt=${item.code}`} className="text-link">{t("Bắt đầu nói", "Start speaking")} <ArrowUpRight size={16} /></Link>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="panel">
          <EmptyState title={t("Chưa tìm thấy đề phù hợp", "No matching prompts")} description={t("Thử một từ khóa khác hoặc bỏ bớt bộ lọc.", "Try another keyword or remove a filter.")} />
        </div>
      )}
    </div>
  );
}
