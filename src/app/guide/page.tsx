import Link from "next/link";
import {
  ArrowUpRight,
  ArrowRight,
  Check,
  BookOpen,
  Lightbulb,
} from "lucide-react";
import { criteria, criterionIds } from "@/domain/models";
import { PageIntro, Badge } from "@/components/ui";

export const metadata = { title: "Hiểu rubric Task 2" };
const questions = {
  TR: [
    "Tôi đã trả lời tất cả phần hỏi trong đề chưa?",
    "Người đọc có nhận ra lập trường của tôi xuyên suốt bài?",
    "Mỗi ý chính đã có giải thích hoặc dẫn chứng liên quan?",
  ],
  CC: [
    "Các đoạn có trọng tâm và trình tự rõ ràng?",
    "Ý sau có xây dựng tiếp hoặc đối chiếu rõ với ý trước?",
    "Đại từ và từ tham chiếu có đối tượng dễ nhận ra?",
  ],
  LR: [
    "Từ tôi chọn có diễn đạt đúng nghĩa trong ngữ cảnh?",
    "Tôi có thể nói cụ thể hơn mà không dùng từ khó hơn?",
    "Tôi đã rà chính tả, dạng từ và cách kết hợp từ?",
  ],
  GRA: [
    "Mỗi câu có chủ ngữ, động từ và ranh giới mệnh đề rõ?",
    "Cấu trúc câu có phù hợp với mối quan hệ giữa các ý?",
    "Tôi đã rà dấu câu và các lỗi ngữ pháp lặp lại?",
  ],
};
export default function GuidePage() {
  return (
    <div className="container page-body">
      <PageIntro
        eyebrow="HỌC CÁCH ĐỌC LẠI BÀI VIẾT"
        title="Rubric không phải một bí ẩn."
        description="Bốn tiêu chí tạo ra bốn góc nhìn. Dùng chúng để hiểu bài của mình, thay vì biến việc viết thành một danh sách mẹo."
      />
      <div className="guide-banner">
        <BookOpen size={28} strokeWidth={1.5} />
        <div>
          <h2>Task 2 dùng Task Response (TR)</h2>
          <p>
            Task Achievement (TA) được dùng cho Task 1. Trong BandCraft, các
            phản hồi Task 2 được tổ chức theo TR, CC, LR và GRA.
          </p>
        </div>
        <a
          href="https://ielts.org/take-a-test/preparation-resources/writing-test-resources"
          target="_blank"
          rel="noreferrer"
          className="btn btn-secondary"
        >
          Nguồn IELTS <ArrowUpRight size={15} />
        </a>
      </div>
      <div className="guide-grid">
        {criterionIds.map((id) => (
          <section className="panel guide-card" key={id}>
            <span className="criterion-code">{id}</span>
            <h2>{criteria[id].name}</h2>
            <span className="muted text-sm">{criteria[id].short}</span>
            <p className="guide-description">{criteria[id].description}</p>
            <div className="guide-questions">
              <p className="eyebrow">BA CÂU HỎI ĐỂ TỰ ĐỌC LẠI</p>
              {questions[id].map((q) => (
                <p key={q}>
                  <Check size={15} />
                  {q}
                </p>
              ))}
            </div>
            <Link
              href={`/reports/demo-03?criterion=${id}`}
              className="text-link"
            >
              Xem trong một báo cáo mẫu <ArrowRight size={14} />
            </Link>
          </section>
        ))}
      </div>
      <div className="guide-bottom">
        <Lightbulb size={24} />
        <div>
          <h3>Viết rõ hơn trước khi viết “học thuật” hơn.</h3>
          <p>
            Không có một từ khó, số lượng từ nối hoặc tỷ lệ câu phức nào tự bảo
            đảm một mức band. Hướng dẫn trên là diễn giải phục vụ tự học, không
            thay thế bảng mô tả chính thức.
          </p>
          <a
            href="https://ielts.org/cdn/ielts-guides/ielts-writing-band-descriptors.pdf"
            target="_blank"
            rel="noreferrer"
            className="text-link mt-4"
          >
            Đọc bảng mô tả band của IELTS <ArrowUpRight size={14} />
          </a>
        </div>
        <Badge>Tham chiếu · v1.0</Badge>
      </div>
    </div>
  );
}
