"use client";

import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { getListeningFullTest } from "@/data/listening";
import { useLocale } from "./locale";
import { Badge, EmptyState } from "./ui";
import { useListeningData, useListeningUser } from "./use-listening-data";

function duration(seconds: number): string {
  if (!seconds) return "—";
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

export function ListeningHistory() {
  const { language, t } = useLocale();
  const { attempts, cloudSynced, loaded } = useListeningData(useListeningUser());
  return (
    <div className="container page-body">
      <h1 className="s4-test-title">{t("Lịch sử bài nghe", "Listening history")}</h1>
      <p className="muted mt-2">
        {cloudSynced
          ? t("Đã đồng bộ với tài khoản.", "Synced to your account.")
          : t("Đang hiển thị kết quả lưu trên trình duyệt này.", "Showing results saved in this browser.")}
      </p>
      {attempts.length === 0 ? (
        <div className="panel mt-5">
          {loaded ? (
            <EmptyState
              title={t("Chưa có kết quả nào", "No results yet")}
              description={t("Làm một bài nghe để xem kết quả ở đây.", "Finish a listening test to see it here.")}
              href="/listening/prompts"
              label={t("Chọn đề", "Choose a test")}
            />
          ) : <p className="muted p-6">{t("Đang tải…", "Loading…")}</p>}
        </div>
      ) : (
        <div className="panel p-6 mt-5">
          <div className="s4-history-table-wrap">
            <table className="s4-history-table">
              <thead>
                <tr>
                  <th>{t("Ngày làm", "Date")}</th>
                  <th>{t("Đề", "Test")}</th>
                  <th>{t("Chế độ", "Mode")}</th>
                  <th>{t("Kết quả", "Score")}</th>
                  <th>{t("Thời gian", "Time")}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {attempts.map((attempt) => {
                  const test = getListeningFullTest(attempt.testId);
                  const full = attempt.isFullTest !== false && attempt.totalQuestions === 40;
                  const parts = attempt.partScores.map((p) => p.part).join(",");
                  return (
                    <tr key={attempt.id}>
                      <td>
                        {new Date(attempt.completedAt).toLocaleString(language === "en" ? "en-GB" : "vi-VN", {
                          day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit",
                        })}
                      </td>
                      <td>{test ? (language === "en" ? test.titleEn : test.title) : attempt.testId}</td>
                      <td>
                        <Badge tone={full ? "green" : "neutral"}>{full ? "Full Test" : t("Luyện tập", "Practice")}</Badge>{" "}
                        <span className="text-xs muted">{attempt.partScores.map((p) => `P${p.part}`).join(", ")}</span>
                      </td>
                      <td>
                        <strong>{attempt.totalCorrect}/{attempt.totalQuestions}</strong>{" "}
                        <span className="muted text-xs">({attempt.accuracyPct}%)</span>
                        {full && attempt.estimatedBand > 0 && (
                          <Badge tone="green" className="ml-2">Band {attempt.estimatedBand.toFixed(1)}</Badge>
                        )}
                      </td>
                      <td className="muted">{duration(attempt.elapsedSeconds ?? 0)}</td>
                      <td>
                        {test && (
                          <Link href={`/listening/test?test=${attempt.testId}&mode=${attempt.mode}&parts=${parts}&fresh=1`} className="text-link text-xs">
                            <RotateCcw size={13} /> {t("Làm lại", "Retake")}
                          </Link>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
