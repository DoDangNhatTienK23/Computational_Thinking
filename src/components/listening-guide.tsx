"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { estimateListeningBand, questionCategoryMeta } from "@/domain/listening";
import { useLocale } from "./locale";

/** Bảng quy đổi lấy thẳng từ hàm chấm, nên không lệch với điểm thật trên web. */
function bandRows() {
  const rows: { band: number; from: number; to: number }[] = [];
  for (let correct = 40; correct >= 1; correct--) {
    const band = estimateListeningBand(correct, 40);
    const last = rows[rows.length - 1];
    if (last?.band === band) last.from = correct;
    else rows.push({ band, from: correct, to: correct });
  }
  return rows;
}

export function ListeningGuide() {
  const { language, t } = useLocale();
  const rules: [string, string][] = [
    ["Không phân biệt chữ hoa, chữ thường; bỏ qua dấu câu ở đầu, cuối và ký hiệu tiền tệ.", "Capitals, surrounding punctuation and currency symbols are ignored."],
    ["Điền quá số từ cho phép thì tính sai.", "Going over the word limit counts as wrong."],
    ["Sai chính tả dù một chữ cái vẫn tính sai.", "A spelling mistake, even one letter, counts as wrong."],
    ["Câu chọn nhiều đáp án được điền theo thứ tự bất kỳ, nhưng không lặp lại.", "Multiple-answer questions accept any order, without repeats."],
  ];
  return (
    <div className="container page-body">
      <h1 className="s4-test-title">{t("Cách chấm bài nghe", "How listening is scored")}</h1>
      <p className="muted mt-2">{t("Mỗi câu đúng được 1 điểm. Band chỉ tính cho Full Test 40 câu và là ước lượng.", "Each correct answer is one mark. A band is given only for the 40-question Full Test and is an estimate.")}</p>

      <section className="panel p-6 mt-5">
        <h2 className="text-lg">{t("Quy đổi số câu đúng sang band", "Correct answers to band")}</h2>
        <div className="s4-history-table-wrap mt-3">
          <table className="s4-history-table">
            <thead><tr><th>{t("Số câu đúng", "Correct answers")}</th><th>Band</th></tr></thead>
            <tbody>
              {bandRows().map((row) => (
                <tr key={row.band}>
                  <td>{row.from === row.to ? row.from : `${row.from}–${row.to}`}</td>
                  <td><strong>{row.band.toFixed(1)}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel p-6 mt-5">
        <h2 className="text-lg">{t("Quy tắc chấm câu điền từ và chọn đáp án", "Marking rules")}</h2>
        <ul className="mt-3">
          {rules.map(([vi, en]) => <li key={en} className="mt-2">{t(vi, en)}</li>)}
        </ul>
      </section>

      <section className="panel p-6 mt-5">
        <h2 className="text-lg">{t("Các dạng câu hỏi", "Question types")}</h2>
        <ul className="mt-3">
          {Object.values(questionCategoryMeta).map((meta) => (
            <li key={meta.tag} className="mt-2">{language === "en" ? meta.labelEn : meta.labelVi}</li>
          ))}
        </ul>
        <Link className="text-link mt-4" href="/listening/prompts">{t("Chọn đề để luyện", "Choose a test")} <ArrowRight size={14} /></Link>
      </section>
    </div>
  );
}
