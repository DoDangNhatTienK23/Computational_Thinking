"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale } from "./locale";
import { skills, type SkillId } from "@/domain/skills";

interface Tab { href: string; vi: string; en: string; /** Các tiền tố địa chỉ cũng thuộc mục này. */ also?: string[] }

/** Listening có thanh mục riêng nhưng chưa nằm trong các phần tổng hợp dùng `skills`. */
type TabGroup = SkillId | "listening";

const tabs: Record<TabGroup, Tab[]> = {
  writing: [
    { href: "/writing", vi: "Tổng quan", en: "Overview" },
    { href: "/writing/prompts", vi: "Đề", en: "Prompts" },
    { href: "/writing/write", vi: "Viết", en: "Write", also: ["/writing/grading"] },
    { href: "/writing/history", vi: "Lịch sử", en: "History" },
    { href: "/writing/practice", vi: "Luyện tập", en: "Practice" },
    { href: "/writing/guide", vi: "Hướng dẫn tiêu chí", en: "Criteria guide" },
  ],
  speaking: [
    { href: "/speaking", vi: "Tổng quan", en: "Overview" },
    { href: "/speaking/prompts", vi: "Đề", en: "Prompts" },
    { href: "/speaking/record", vi: "Nói", en: "Speak" },
    { href: "/speaking/history", vi: "Lịch sử", en: "History" },
    { href: "/speaking/guide", vi: "Hướng dẫn tiêu chí", en: "Criteria guide" },
  ],
  listening: [
    { href: "/listening", vi: "Tổng quan", en: "Overview" },
    { href: "/listening/prompts", vi: "Đề", en: "Tests" },
    { href: "/listening/test", vi: "Nghe", en: "Listen" },
    { href: "/listening/history", vi: "Lịch sử", en: "History" },
    { href: "/listening/guide", vi: "Hướng dẫn chấm điểm", en: "Scoring guide" },
  ],
};

const listeningGroup = { route: "/listening", name: "Nghe", en: "Listening" };

/** Thanh mục con của một kỹ năng. Các kỹ năng dùng cùng thứ tự: Tổng quan, Đề, làm bài, Lịch sử, rồi phần riêng. */
export function SkillTabs({ skill }: { skill: TabGroup }) {
  const pathname = usePathname();
  const { t } = useLocale();
  const list = tabs[skill];
  const info = skill === "listening" ? listeningGroup : skills[skill];
  const active = (tab: Tab) => {
    const prefixes = [tab.href, ...(tab.also ?? [])];
    // Mục gốc của kỹ năng chỉ sáng khi đúng địa chỉ đó, các mục khác sáng cả với trang con.
    return tab.href === info.route ? pathname === tab.href : prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
  };
  return (
    <nav className="skill-tabs" aria-label={t(`Mục ${info.name}`, `${info.en} sections`)}>
      <div className="container skill-tabs-inner">
        <strong className="skill-tabs-name">{t(info.name, info.en)}</strong>
        {list.map((tab) => (
          <Link key={tab.href} href={tab.href} className={active(tab) ? "active" : ""} aria-current={active(tab) ? "page" : undefined}>
            {t(tab.vi, tab.en)}
          </Link>
        ))}
      </div>
    </nav>
  );
}
