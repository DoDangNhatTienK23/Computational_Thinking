"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  ArrowRight,
  Check,
  BookOpen,
  Lightbulb,
} from "lucide-react";
import { criteria, criterionIds } from "@/domain/models";
import { PageIntro, Badge } from "./ui";
import { useLocale } from "./locale";

const questions = {
  TR: [
    ["Tôi đã trả lời tất cả phần hỏi trong đề chưa?", "Have I answered every part of the question?"],
    ["Người đọc có nhận ra lập trường của tôi xuyên suốt bài?", "Can a reader see my position throughout the essay?"],
    ["Mỗi ý chính đã có giải thích hoặc dẫn chứng liên quan?", "Does each main idea have an explanation or evidence?"],
  ],
  CC: [
    ["Các đoạn có trọng tâm và trình tự rõ ràng?", "Does each paragraph have a clear focus and order?"],
    ["Ý sau có xây dựng tiếp hoặc đối chiếu rõ với ý trước?", "Does each idea clearly build on or contrast with the previous one?"],
    ["Đại từ và từ tham chiếu có đối tượng dễ nhận ra?", "Is it easy to tell what each pronoun or reference points to?"],
  ],
  LR: [
    ["Từ tôi chọn có diễn đạt đúng nghĩa trong ngữ cảnh?", "Do my words express the right meaning in context?"],
    ["Tôi có thể nói cụ thể hơn mà không dùng từ khó hơn?", "Can I be more specific without using harder words?"],
    ["Tôi đã rà chính tả, dạng từ và cách kết hợp từ?", "Have I checked spelling, word forms and collocations?"],
  ],
  GRA: [
    ["Mỗi câu có chủ ngữ, động từ và ranh giới mệnh đề rõ?", "Does each sentence have a subject, a verb and clear clause boundaries?"],
    ["Cấu trúc câu có phù hợp với mối quan hệ giữa các ý?", "Do my sentence structures fit the relationship between ideas?"],
    ["Tôi đã rà dấu câu và các lỗi ngữ pháp lặp lại?", "Have I checked punctuation and repeated grammar mistakes?"],
  ],
};
export function RubricGuide() {
  const { t } = useLocale();
  return (
    <div className="container page-body">
      <PageIntro
        eyebrow={t("HỌC CÁCH ĐỌC LẠI BÀI VIẾT", "LEARN TO REVIEW YOUR WRITING")}
        title={t("Rubric không phải một bí ẩn.", "The rubric is no mystery.")}
        description={t("Bốn tiêu chí tạo ra bốn góc nhìn. Dùng chúng để hiểu bài của mình, thay vì biến việc viết thành một danh sách mẹo.", "Four criteria give four perspectives. Use them to understand your essay, not to turn writing into a list of tricks.")}
      />
      <div className="guide-banner">
        <BookOpen size={28} strokeWidth={1.5} />
        <div>
          <h2>{t("Task 2 dùng Task Response (TR)", "Task 2 uses Task Response (TR)")}</h2>
          <p>
            {t(
              "Task Achievement (TA) được dùng cho Task 1. Trong BandCraft, các phản hồi Task 2 được tổ chức theo TR, CC, LR và GRA.",
              "Task Achievement (TA) applies to Task 1. In BandCraft, Task 2 feedback is organised by TR, CC, LR and GRA.",
            )}
          </p>
        </div>
        <a
          href="https://ielts.org/take-a-test/preparation-resources/writing-test-resources"
          target="_blank"
          rel="noreferrer"
          className="btn btn-secondary"
        >
          {t("Nguồn IELTS", "IELTS source")} <ArrowUpRight size={15} />
        </a>
      </div>
      <div className="guide-grid">
        {criterionIds.map((id) => (
          <section className="panel guide-card" key={id}>
            <span className="criterion-code">{id}</span>
            <h2>{criteria[id].name}</h2>
            <span className="muted text-sm">{t(criteria[id].short, criteria[id].name)}</span>
            <p className="guide-description">{t(criteria[id].description, criteria[id].descriptionEn)}</p>
            <div className="guide-questions">
              <p className="eyebrow">{t("BA CÂU HỎI ĐỂ TỰ ĐỌC LẠI", "THREE QUESTIONS FOR SELF-REVIEW")}</p>
              {questions[id].map(([vi, en]) => (
                <p key={vi}>
                  <Check size={15} />
                  {t(vi, en)}
                </p>
              ))}
            </div>
            <Link
              href={`/writing/history/demo-03?criterion=${id}`}
              className="text-link"
            >
              {t("Xem trong một báo cáo mẫu", "See it in a sample report")} <ArrowRight size={14} />
            </Link>
          </section>
        ))}
      </div>
      <div className="guide-bottom">
        <Lightbulb size={24} />
        <div>
          <h3>{t("Viết rõ hơn trước khi viết “học thuật” hơn.", "Write clearly before writing “academically”.")}</h3>
          <p>
            {t(
              "Không có một từ khó, số lượng từ nối hoặc tỷ lệ câu phức nào tự bảo đảm một mức band. Hướng dẫn trên là diễn giải phục vụ tự học, không thay thế bảng mô tả chính thức.",
              "No difficult word, number of linkers or share of complex sentences guarantees a band. This guide is an explanation for self-study and does not replace the official descriptors.",
            )}
          </p>
          <a
            href="https://ielts.org/cdn/ielts-guides/ielts-writing-band-descriptors.pdf"
            target="_blank"
            rel="noreferrer"
            className="text-link mt-4"
          >
            {t("Đọc bảng mô tả band của IELTS", "Read the IELTS band descriptors")} <ArrowUpRight size={14} />
          </a>
        </div>
        <Badge>{t("Tham chiếu · v1.0", "Reference · v1.0")}</Badge>
      </div>
    </div>
  );
}
