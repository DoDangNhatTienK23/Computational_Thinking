"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useLocale } from "./locale";
import { speakingPrompts } from "@/data/speaking-prompts";
import { suggestPromptCode, type SpeakingAttemptView } from "@/domain/speaking";
import { fetchSpeakingAttempts } from "@/services/speaking-api";

/**
 * Gợi ý luyện nói trong lộ trình tuần. Lộ trình lưu trên máy chủ hiện chỉ có hoạt động Writing,
 * nên phần Speaking được tính ngay trên trình duyệt từ lịch sử bản ghi, không ghi vào kế hoạch.
 */
export function SpeakingPlanCard({ week }: { week: string | null }) {
  const { t } = useLocale();
  const [attempts, setAttempts] = useState<SpeakingAttemptView[] | null>(null);
  useEffect(() => {
    let live = true;
    fetchSpeakingAttempts().then((list) => { if (live) setAttempts(list); }).catch(() => { if (live) setAttempts([]); });
    return () => { live = false; };
  }, []);
  if (!attempts) return null;
  const code = suggestPromptCode(speakingPrompts.map((item) => item.code), attempts);
  const prompt = speakingPrompts.find((item) => item.code === code);
  // week là ngày thứ Hai của tuần (YYYY-MM-DD); so theo ngày địa phương của trình duyệt.
  const thisWeek = week ? attempts.filter((item) => {
    const date = new Date(item.createdAt);
    const local = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    return local >= week;
  }).length : null;
  return (
    <div className="panel p-6 mt-5">
      <h2 className="text-lg">{t("Luyện nói tuần này", "Speaking this week")}</h2>
      {thisWeek !== null && <p className="muted mt-3">{t(`Tuần này bạn đã nộp ${thisWeek} bản ghi.`, `You have submitted ${thisWeek} recordings this week.`)}</p>}
      {prompt && <p className="mt-3">{t("Đề gợi ý", "Suggested prompt")}: <strong>{prompt.title}</strong></p>}
      <Link className="text-link mt-4" href={prompt ? `/speaking/record?prompt=${prompt.code}` : "/speaking/prompts"}>{t("Mở phòng nói", "Open the speaking room")}<ArrowRight size={14} /></Link>
    </div>
  );
}
