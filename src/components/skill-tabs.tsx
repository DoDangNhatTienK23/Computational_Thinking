"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale } from "./locale";
import { skills, type SkillId } from "@/domain/skills";

interface Tab { href: string; vi: string; en: string; /** Các tiền tố địa chỉ cũng thuộc mục này. */ also?: string[] }

const tabs: Record<SkillId, Tab[]> = {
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
};

/** Thanh mục con của một kỹ năng. Hai kỹ năng dùng cùng thứ tự: Tổng quan, Đề, làm bài, Lịch sử, rồi phần riêng. */
export function SkillTabs({ skill }: { skill: SkillId }) {
  const pathname = usePathname();
  const { t } = useLocale();
  const list = tabs[skill];
  const active = (tab: Tab) => {
    const prefixes = [tab.href, ...(tab.also ?? [])];
    // Mục gốc của kỹ năng chỉ sáng khi đúng địa chỉ đó, các mục khác sáng cả với trang con.
    return tab.href === skills[skill].route ? pathname === tab.href : prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
  };
  return (
    <nav className="skill-tabs" aria-label={t(`Mục ${skills[skill].name}`, `${skills[skill].en} sections`)}>
      <div className="container skill-tabs-inner">
        <strong className="skill-tabs-name">{t(skills[skill].name, skills[skill].en)}</strong>
        {list.map((tab) => (
          <Link key={tab.href} href={tab.href} className={active(tab) ? "active" : ""} aria-current={active(tab) ? "page" : undefined}>
            {t(tab.vi, tab.en)}
          </Link>
        ))}
      </div>
    </nav>
  );
}
