"use client";
import { useState } from "react";
import { criterionIds, type Submission } from "@/domain/models";
import { Badge } from "./ui";

const colors = ["#006c49", "#a77c36", "#718bb4", "#a88eba"];
export function ProgressChart({
  submissions,
  target,
}: {
  submissions: Submission[];
  target: number;
}) {
  const [view, setView] = useState("overall");
  const data = [...submissions]
    .filter(
      (s) =>
        s.evaluation.overall !== null &&
        (view !== "timed" || s.mode === "exam"),
    )
    .reverse();
  const x = (i: number) =>
    data.length <= 1 ? 370 : 55 + (i * 625) / (data.length - 1);
  const y = (score: number) => 232 - ((score - 4) / 5) * 205;
  return (
    <>
      <div className="chart-toolbar">
        <Badge tone="neutral">
          {data.length} bài mẫu · Không phải tiến bộ của bạn
        </Badge>
        <div className="segmented" aria-label="Chọn biểu đồ">
          {[
            ["overall", "Tổng quan"],
            ["criteria", "Tiêu chí"],
            ["timed", "Thi thử"],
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
      <div className="chart-wrap">
        <svg
          viewBox="0 0 720 280"
          role="img"
          aria-label={`Biểu đồ minh họa ${data.length} bài mẫu. Mục tiêu ${target}. ${data.map((s, i) => `Bài mẫu ${i + 1}: ${s.evaluation.overall}`).join(". ")}`}
        >
          <defs>
            <linearGradient id="chart-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#1bac82" stopOpacity=".18" />
              <stop offset="100%" stopColor="#1bac82" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[4, 5, 6, 7, 8, 9].map((v) => (
            <g key={v}>
              <line
                x1="55"
                x2="690"
                y1={y(v)}
                y2={y(v)}
                stroke="#e7e9ef"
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
            Mục tiêu {target.toFixed(1)}
          </text>
          {data.length > 0 && view !== "criteria" && (
            <path
              d={`M ${x(0)} ${y(4)} ${data.map((s, i) => `L ${x(i)} ${y(s.evaluation.overall!)}`).join(" ")} L ${x(data.length - 1)} ${y(4)} Z`}
              fill="url(#chart-fill)"
            />
          )}
          {(view === "criteria" ? criterionIds : ["overall" as const]).map(
            (key, ki) => (
              <g key={key}>
                <polyline
                  points={data
                    .map(
                      (s, i) =>
                        `${x(i)},${y(key === "overall" ? s.evaluation.overall! : s.evaluation.scores[key]!)}`,
                    )
                    .join(" ")}
                  fill="none"
                  stroke={colors[ki]}
                  strokeWidth="3"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
                {data.map((s, i) => (
                  <circle
                    key={s.id}
                    cx={x(i)}
                    cy={y(
                      key === "overall"
                        ? s.evaluation.overall!
                        : s.evaluation.scores[key]!,
                    )}
                    r="4.5"
                    fill="white"
                    stroke={colors[ki]}
                    strokeWidth="2.5"
                  >
                    <title>
                      {key}:{" "}
                      {key === "overall"
                        ? s.evaluation.overall
                        : s.evaluation.scores[key]}
                    </title>
                  </circle>
                ))}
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
              Bài mẫu {i + 1}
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
