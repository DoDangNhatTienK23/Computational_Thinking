"use client";
import { useState } from "react";
import { criterionIds, type Submission } from "@/domain/models";
import { Badge } from "./ui";
import { useLocale } from "./locale";

const colors = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)"];
export function ProgressChart({
  submissions,
  target,
}: {
  submissions: Submission[];
  target: number;
}) {
  const { t, language } = useLocale();
  const [view, setView] = useState("overall");
  const personal = submissions.filter((s) => !s.isDemo && s.evaluation.overall !== null);
  const isSample = personal.length === 0;
  const source = isSample ? submissions.filter((s) => s.isDemo) : personal;
  const data = [...source]
    .filter(
      (s) =>
        s.evaluation.overall !== null &&
        (view !== "timed" || s.mode === "exam"),
    )
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const x = (i: number) =>
    data.length <= 1 ? 370 : 55 + (i * 625) / (data.length - 1);
  const y = (score: number) => 232 - (score / 9) * 205;
  return (
    <>
      <div className="chart-toolbar">
        <Badge tone="neutral">
          {data.length} {isSample ? t("bài mẫu · Không phải tiến bộ của bạn", "sample essays · Not your progress") : t("bài của bạn · Band ước lượng, có thể sai", "your essays · Estimated bands, may be wrong")}
        </Badge>
        <div className="segmented" aria-label={t("Chọn biểu đồ", "Choose chart")}>
          {[
            ["overall", t("Tổng quan", "Overall")],
            ["criteria", t("Tiêu chí", "Criteria")],
            ["timed", t("Thi thử", "Timed")],
          ].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setView(key)}
              aria-pressed={view === key}
              className={view === key ? "selected" : ""}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {data.length < 3 && <p className="muted text-sm mb-3" role="status">{data.length === 0 ? t("Chưa có bài được chấm trong chế độ này.", "No scored essays in this mode yet.") : t("Chưa đủ dữ liệu để thấy xu hướng (cần ít nhất 3 bài).", "Not enough data to see a trend (at least 3 essays needed).")}</p>}
      <div className="chart-wrap">
        <svg
          viewBox="0 0 720 280"
          role="img"
          aria-label={`${isSample ? t("Biểu đồ mẫu", "Sample chart") : t("Lịch sử điểm ước lượng của bạn", "Your estimated score history")}. ${t("Mục tiêu", "Target")} ${target}. ${data.map((s) => `${new Date(s.createdAt).toLocaleDateString(language === "vi" ? "vi-VN" : "en-GB")}: ${s.evaluation.overall}`).join(". ")}`}
        >
          <defs>
            <linearGradient id="chart-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#1bac82" stopOpacity=".18" />
              <stop offset="100%" stopColor="#1bac82" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0, 3, 5, 7, 9].map((v) => (
            <g key={v}>
              <line
                x1="55"
                x2="690"
                y1={y(v)}
                y2={y(v)}
                style={{ stroke: "var(--border)" }}
                strokeDasharray="3 5"
              />
              <text x="18" y={y(v) + 4} className="chart-axis">
                {v.toFixed(1)}
              </text>
            </g>
          ))}
          <line
            x1="55"
            x2="690"
            y1={y(target)}
            y2={y(target)}
            stroke="#2b9d7c"
            strokeDasharray="6 5"
          />
          <text
            x="690"
            y={y(target) - 9}
            textAnchor="end"
            className="chart-target"
          >
            {t("Mục tiêu", "Target")} {target.toFixed(1)}
          </text>
          {data.length > 0 && view !== "criteria" && (
            <path
              d={`M ${x(0)} ${y(0)} ${data.map((s, i) => `L ${x(i)} ${y(s.evaluation.overall!)}`).join(" ")} L ${x(data.length - 1)} ${y(0)} Z`}
              fill="url(#chart-fill)"
            />
          )}
          {(view === "criteria" ? criterionIds : ["overall" as const]).map(
            (key, ki) => (
              <g key={key}>
                <polyline
                  points={data
                    .flatMap((s, i) => {
                      const score = key === "overall" ? s.evaluation.overall : s.evaluation.scores[key];
                      return score === null ? [] : [`${x(i)},${y(score)}`];
                    })
                    .join(" ")}
                  fill="none"
                  style={{ stroke: colors[ki] }}
                  strokeWidth="3"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                {data.map((s, i) => {
                  const score = key === "overall" ? s.evaluation.overall : s.evaluation.scores[key];
                  return score === null ? null : (
                  <circle
                    key={s.id}
                    cx={x(i)}
                    cy={y(score)}
                    r="4.5"
                    style={{ fill: "var(--paper)", stroke: colors[ki] }}
                    strokeWidth="2.5"
                  >
                    <title>
                      {key}:{" "}
                      {key === "overall"
                        ? s.evaluation.overall
                        : s.evaluation.scores[key]}
                    </title>
                  </circle>
                ); })}
              </g>
            ),
          )}
          {data.map((s, i) => (
            <text
              key={s.id}
              x={x(i)}
              y="263"
              textAnchor="middle"
              className="chart-axis"
            >
              {isSample ? `${t("Mẫu", "Sample")} ${i + 1}` : new Date(s.createdAt).toLocaleDateString(language === "vi" ? "vi-VN" : "en-GB", { day: "2-digit", month: "2-digit" })}
            </text>
          ))}
        </svg>
      </div>
      {view === "criteria" && (
        <div className="flex justify-center gap-5 text-xs mb-2">
          {criterionIds.map((id, i) => (
            <span key={id} className="flex items-center gap-1.5">
              <span className="legend-dot" style={{ background: colors[i] }} />
              {id}
            </span>
          ))}
        </div>
      )}
    </>
  );
}
