/** Sáu màn quản trị; mỗi màn có địa chỉ riêng. Dùng cả ở máy chủ và trình duyệt. */
export type AdminSlug = "" | "review" | "exercises" | "rubrics" | "users" | "reports";
type Pair = [vi: string, en: string];
interface Panel { slug: AdminSlug; uc: string; nav: Pair; title: Pair; description: Pair }
export const adminPanels: Panel[] = [
  { slug: "", uc: "UC-ADM-01", nav: ["Đề", "Prompts"], title: ["Ngân hàng đề", "Prompt bank"], description: ["Thêm, sửa và ẩn đề Writing Task 2.", "Add, edit and hide Writing Task 2 prompts."] },
  { slug: "review", uc: "UC-ADM-02", nav: ["Duyệt", "Review"], title: ["Duyệt nội dung", "Content review"], description: ["Duyệt đề và bài luyện trước khi học viên thấy.", "Approve prompts and exercises before learners see them."] },
  { slug: "exercises", uc: "UC-ADM-03", nav: ["Bài luyện", "Exercises"], title: ["Ngân hàng bài luyện", "Exercise bank"], description: ["Thêm, sửa và ẩn bài luyện.", "Add, edit and hide practice activities."] },
  { slug: "rubrics", uc: "UC-ADM-04", nav: ["Rubric", "Rubrics"], title: ["Phiên bản rubric", "Rubric versions"], description: ["Tạo và kích hoạt phiên bản tiêu chí chấm.", "Create and activate assessment criteria versions."] },
  { slug: "users", uc: "UC-ADM-05", nav: ["Người dùng", "Users"], title: ["Người dùng", "Users"], description: ["Tìm tài khoản, khóa và mở khóa.", "Find, lock and unlock accounts."] },
  { slug: "reports", uc: "UC-ADM-06", nav: ["Báo lỗi", "Issues"], title: ["Báo lỗi chấm", "Assessment issues"], description: ["Xem và xử lý báo lỗi của học viên.", "Review issues reported by learners."] },
];

export const adminPath = (slug: AdminSlug) => slug ? `/admin/${slug}` : "/admin";
export const findAdminPanel = (slug: string) => adminPanels.find((panel) => panel.slug === slug);
