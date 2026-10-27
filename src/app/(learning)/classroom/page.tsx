import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  LockKeyhole,
  Users,
  FileCheck2,
  SlidersHorizontal,
  Eye,
  Check,
  BookOpen,
} from "lucide-react";
import { Badge, PageIntro } from "@/components/ui";

export const metadata = { title: "Không gian giáo viên · Bản xem trước" };
export default function ClassroomPage() {
  return (
    <div className="container page-body">
      <Link href="/" className="back-link">
        <ArrowLeft size={15} /> Về không gian tự học
      </Link>
      <PageIntro
        eyebrow="HAI BỐI CẢNH, CHUNG MỘT CHU KỲ HỌC"
        title="Đồng hành cùng cách dạy của bạn."
        description="Bản xem trước định hướng dành cho giáo viên. Không gian lớp học được tách riêng khỏi bài tự học cá nhân."
      >
        <Badge tone="amber">Xem trước · Chưa vận hành lớp thật</Badge>
      </PageIntro>
      <div className="classroom-hero">
        <div>
          <Badge tone="green">
            <Users size={12} /> LỚP HỌC MINH HỌA
          </Badge>
          <h2>
            Academic Writing
            <br />
            <span>Argument Development</span>
          </h2>
          <p>
            Mục tiêu bài tập: phát triển một luận điểm với lý do và ví dụ có
            liên quan. Giáo viên quyết định hướng dẫn, tiêu chí hoàn thành và
            bước luyện tiếp theo.
          </p>
          <span className="classroom-status">
            <LockKeyhole size={14} />
            Chưa có phân quyền giáo viên hoặc học viên trong lớp thật
          </span>
        </div>
        <div className="classroom-assignment">
          <p className="eyebrow">BÀI TẬP GIÁO VIÊN GIAO · MINH HỌA</p>
          <h3>One idea, fully developed.</h3>
          <p className="essay-font" lang="en">
            Explain one reason why a community might benefit from a public
            library. Support your idea with a relevant example.
          </p>
          <div className="flex flex-wrap gap-2 mt-4">
            <Badge>120–150 từ · mục tiêu bài tập</Badge>
            <Badge tone="green">Tiêu chí lớp học</Badge>
          </div>
          <p className="source-note mt-4">
            Bài tập phát triển ý, không phải bài thi Task 2 hoàn chỉnh. Không
            gán band IELTS cho kết quả bài tập này.
          </p>
        </div>
      </div>
      <div className="teacher-feature-grid">
        {[
          {
            icon: BookOpen,
            title: "Nội dung do giáo viên chọn",
            text: "Giữ nguồn giáo trình và quyền sử dụng. Nội dung riêng của lớp không tự xuất hiện trong thư viện cá nhân.",
          },
          {
            icon: SlidersHorizontal,
            title: "Hướng dẫn phản hồi riêng",
            text: "Mục tiêu và tiêu chí bài tập được tách khỏi rubric IELTS; không trộn hai loại điểm trên cùng biểu đồ.",
          },
          {
            icon: FileCheck2,
            title: "Giáo viên giữ quyền duyệt",
            text: "Bản nháp AI, phản hồi cần xem lại và nhận xét giáo viên đã duyệt có trạng thái riêng.",
          },
        ].map((item) => (
          <section key={item.title} className="panel teacher-feature">
            <item.icon size={25} strokeWidth={1.5} />
            <h3>{item.title}</h3>
            <p>{item.text}</p>
            <span className="text-xs muted">
              Phạm vi dự kiến · Chưa tích hợp
            </span>
          </section>
        ))}
      </div>
      <div className="panel permissions-panel">
        <div>
          <Eye size={25} />
          <h2>
            Rõ ai quyết định.
            <br />
            Rõ ai được xem.
          </h2>
          <p className="muted mt-3">
            Khi có database và xác thực, mỗi bài sẽ gắn một bối cảnh riêng.
          </p>
        </div>
        <div className="permissions-table-wrap">
          <table className="permissions-table">
            <thead>
              <tr>
                <th>Nội dung</th>
                <th>Tự học cá nhân</th>
                <th>Trong lớp học</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th>Lộ trình & bài tập</th>
                <td>Người học chọn</td>
                <td>Giáo viên giao</td>
              </tr>
              <tr>
                <th>Điều chỉnh kế hoạch</th>
                <td>Người học quyết định</td>
                <td>Giáo viên duyệt</td>
              </tr>
              <tr>
                <th>Quyền xem bài viết</th>
                <td>Cá nhân; chia sẻ có chủ đích</td>
                <td>Theo vai trò trong lớp</td>
              </tr>
              <tr>
                <th>Phản hồi AI</th>
                <td>Hỗ trợ tự rà soát</td>
                <td>Giáo viên kiểm tra & duyệt</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <div className="classroom-bottom">
        <span>
          <Check size={16} /> POC hiện kiểm chứng hành trình tự học của sinh
          viên.
        </span>
        <Link href="/" className="text-link">
          Khám phá luồng đang hoạt động <ArrowRight size={15} />
        </Link>
      </div>
    </div>
  );
}
