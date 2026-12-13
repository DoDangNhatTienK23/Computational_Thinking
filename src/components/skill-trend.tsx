"use client";

import { useLocale } from "./locale";
import { skills, skillIds, type SkillSummary } from "@/domain/skills";

const colors = { writing: "var(--chart-1)", speaking: "var(--chart-2)", listening: "var(--chart-3)" } as const;
const W = 720, H = 260, LEFT = 40, RIGHT = 20, TOP = 16, BOTTOM = 30;

/** Band ước lượng theo thời gian, mỗi kỹ năng một đường. Chỉ dùng bài của chính người học đã có điểm. */
export function SkillTrend({ summaries, target }: { summaries: SkillSummary[]; target: number }) {
  const { t, language } = useLocale();
  const points = summaries.flatMap((summary) => summary.series.map((point) => ({ skill: summary.skill, time: Date.parse(point.at), band: point.band })));
  if (!points.length) return <p className="muted">{t("Chưa có bài nào được chấm để vẽ biểu đồ.", "No graded work yet to draw the chart.")}</p>;
  const min = Math.min(...points.map((point) => point.time));
  const max = Math.max(...points.map((point) => point.time));
  const x = (time: number) => LEFT + (max === min ? (W - LEFT - RIGHT) / 2 : ((time - min) / (max - min)) * (W - LEFT - RIGHT));
  const y = (band: number) => TOP + (1 - band / 9) * (H - TOP - BOTTOM);
  const date = (time: number) => new Date(time).toLocaleDateString(language === "vi" ? "vi-VN" : "en-GB", { day: "numeric", month: "numeric" });
  return (
    <>
      <div className="trend-legend">
        {skillIds.map((id) => (
          <span key={id}><i style={{ background: colors[id] }} />{t(skills[id].name, skills[id].en)}</span>
        ))}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t("Band ước lượng theo thời gian của từng kỹ năng", "Estimated band over time for each skill")} style={{ width: "100%", height: "auto" }}>
        {[0, 3, 6, 9].map((band) => (
          <g key={band}>
            <line x1={LEFT} x2={W - RIGHT} y1={y(band)} y2={y(band)} stroke="currentColor" opacity="0.12" />
            <text x={LEFT - 8} y={y(band) + 4} textAnchor="end" fontSize="11" fill="currentColor" opacity="0.6">{band}</text>
          </g>
        ))}
        <line x1={LEFT} x2={W - RIGHT} y1={y(target)} y2={y(target)} stroke="currentColor" strokeDasharray="5 5" opacity="0.45" />
        <text x={W - RIGHT} y={y(target) - 5} textAnchor="end" fontSize="11" fill="currentColor" opacity="0.7">{t("Mục tiêu", "Target")} {target.toFixed(1)}</text>
        {summaries.map((summary) => {
          const own = points.filter((point) => point.skill === summary.skill).sort((a, b) => a.time - b.time);
          return (
            <g key={summary.skill} stroke={colors[summary.skill]} fill={colors[summary.skill]}>
              {own.length > 1 && <polyline fill="none" strokeWidth="2.5" points={own.map((point) => `${x(point.time)},${y(point.band)}`).join(" ")} />}
              {own.map((point) => <circle key={`${point.skill}-${point.time}`} cx={x(point.time)} cy={y(point.band)} r="4.5" stroke="none" />)}
            </g>
          );
        })}
        <text x={LEFT} y={H - 8} fontSize="11" fill="currentColor" opacity="0.6">{date(min)}</text>
        {max !== min && <text x={W - RIGHT} y={H - 8} textAnchor="end" fontSize="11" fill="currentColor" opacity="0.6">{date(max)}</text>}
      </svg>
    </>
  );
}
