import type { Language } from "./language";
import { criteria, criterionIds } from "./models";

/**
 * Bản tiếng Anh của câu do hệ thống sinh ra bằng tiếng Việt: thông báo lỗi API và lời giải thích
 * trong lộ trình lưu ở database. Câu không có trong danh sách được giữ nguyên.
 */
const exact: Record<string, string> = {
  "Nguồn yêu cầu không hợp lệ.": "The request origin is not allowed.",
  "Vui lòng đăng nhập.": "Please sign in.",
  "Tài khoản không còn hoạt động.": "This account is no longer active.",
  "Máy chủ chưa xử lý được. Hãy thử lại.": "The server could not handle this. Please try again.",
  "Chỉ quản trị viên được dùng chức năng này.": "Only administrators can use this.",
  "Chức năng này chỉ dành cho học viên.": "This feature is for learners only.",
  "Yêu cầu không hợp lệ.": "Invalid request.",
  "Trạng thái hoặc ghi chú không hợp lệ.": "Invalid status or note.",
  "Không tìm thấy báo lỗi.": "Issue report not found.",
  "Quyết định duyệt không hợp lệ.": "Invalid review decision.",
  "Nội dung này vừa được sửa hoặc duyệt. Hãy tải lại rồi xem.": "This content was just edited or reviewed. Reload and check again.",
  "Không tìm thấy bài luyện.": "Exercise not found.",
  "Không tìm thấy đề.": "Prompt not found.",
  "Đã có phiên bản trùng tên.": "A version with this name already exists.",
  "Không tìm thấy rubric.": "Rubric not found.",
  "Không tìm thấy tài khoản.": "Account not found.",
  "Không thể tự khóa tài khoản của mình.": "You cannot lock your own account.",
  "Không thể khóa quản trị viên cuối cùng còn hoạt động.": "The last active administrator cannot be locked.",
  "Tài khoản đã xóa, không mở khóa được.": "This account was deleted and cannot be unlocked.",
  "Không tìm thấy nhận xét.": "Feedback not found.",
  "Hãy đăng xuất, đăng nhập lại bằng Google rồi đặt mật khẩu trong vòng 10 phút.": "Sign out, sign in with Google again, then set a password within 10 minutes.",
  "Tài khoản đã có mật khẩu.": "This account already has a password.",
  "Mật khẩu cần từ 8 đến 128 ký tự.": "Passwords need 8 to 128 characters.",
  "Không tìm thấy hồ sơ.": "Profile not found.",
  "Hồ sơ không hợp lệ.": "Invalid profile.",
  "Tài khoản quản trị không tự xóa được.": "Administrator accounts cannot delete themselves.",
  "Hãy nhập mật khẩu để xác nhận.": "Enter your password to confirm.",
  "Mật khẩu không đúng.": "Wrong password.",
  "Hãy đăng xuất, đăng nhập lại bằng Google rồi xóa hồ sơ trong vòng 10 phút.": "Sign out, sign in with Google again, then delete the account within 10 minutes.",
  "Yêu cầu xóa hồ sơ chưa được xác nhận.": "Account deletion was not confirmed.",
  "Yêu cầu mở bài luyện không hợp lệ.": "Invalid practice request.",
  "Không tìm thấy nhận xét hoặc bài luyện.": "Feedback or exercise not found.",
  "Bài luyện không còn khả dụng.": "This practice is no longer available.",
  "Lần làm này đã hoàn thành. Chọn “Luyện lại” để làm lần mới.": "This attempt is complete. Choose “Practise again” to start a new one.",
  "Câu trả lời không hợp lệ hoặc quá dài.": "The answer is invalid or too long.",
  "Danh sách đề không hợp lệ.": "Invalid prompt list.",
  "Không còn đề phù hợp. Hãy nới bộ lọc.": "No matching prompt. Loosen the filters.",
  "Đề này không còn trong thư viện.": "This prompt is no longer in the library.",
  "Tuần không hợp lệ.": "Invalid week.",
  "Yêu cầu cập nhật lộ trình không hợp lệ.": "Invalid plan update request.",
  "Chỉ cập nhật được kế hoạch của tuần này.": "Only this week's plan can be updated.",
  "Không tìm thấy báo cáo.": "Report not found.",
  "Thông tin phiên viết không hợp lệ.": "Invalid writing session details.",
  "Bạn đang có một bài viết dở.": "You already have an unfinished essay.",
  "Bản nháp không hợp lệ hoặc quá dài.": "The draft is invalid or too long.",
  "Không tìm thấy phiên viết.": "Writing session not found.",
  "Phiên viết đã đóng, không lưu thêm được.": "This writing session is closed and cannot be saved.",
  "Bản nháp đã được sửa ở nơi khác.": "The draft was edited somewhere else.",
  "Thao tác không hợp lệ.": "Invalid action.",
  "Phiên viết này không cho phép thao tác đó.": "This writing session does not allow that.",
  "Bài của phiên này đã được nộp.": "This session's essay was already submitted.",
  "Phiên viết đã đóng, không nộp được.": "This writing session is closed and cannot be submitted.",
  "Bạn đã nộp quá nhiều bài trong một giờ. Vui lòng thử lại sau.": "Too many submissions within an hour. Please try again later.",
  "Bài nộp không hợp lệ hoặc quá dài.": "The submission is invalid or too long.",
  "Không tìm thấy bài viết.": "Essay not found.",
  "Thông tin bản ghi không hợp lệ.": "The recording details are not valid.",
  "Đề này không còn trong danh sách.": "This prompt is no longer available.",
  "Định dạng âm thanh chưa được hỗ trợ.": "This audio format is not supported.",
  "Bản ghi quá nặng. Hãy ghi ngắn hơn.": "The recording is too large. Please record a shorter one.",
  "Bản ghi trống.": "The recording is empty.",
  "Bản ghi quá ngắn. Hãy nói ít nhất vài giây.": "The recording is too short. Please speak for at least a few seconds.",
  "Bản ghi quá dài. Part 2 tối đa 2 phút.": "The recording is too long. Part 2 allows up to 2 minutes.",
  "Hiện chỉ hỗ trợ Part 2.": "Only Part 2 is supported for now.",
  "Bạn nộp quá nhiều bản ghi. Hãy thử lại sau.": "You have submitted too many recordings. Please try again later.",
  "Bạn đã lưu đủ số bản ghi. Hãy xóa bớt bản cũ.": "You have reached the recording limit. Please delete some old ones.",
  "Không tìm thấy bản ghi.": "Recording not found.",
  "Bản ghi vượt quá dung lượng cho phép.": "The recording exceeds the upload limit.",
  "Yêu cầu luyện tập không hợp lệ.": "The practice request is invalid.",
  "Chọn một đoạn có kết quả phát âm.": "Choose an excerpt with pronunciation feedback.",
  "Chỉ chấm lại được bài bị lỗi khi chấm.": "Only essays whose assessment failed can be assessed again.",
  "Hãy sửa nội dung rồi nộp thành bài mới để chấm band.": "Revise the content and submit a new essay to get a band score.",
  "Kỹ năng không tồn tại.": "That skill does not exist.",
  "Cần đánh giá hoặc báo lỗi.": "Rate the feedback or report an issue.",
  "Cần nhập lý do hoặc nội dung cần sửa.": "Enter a reason or what needs to change.",
  "Cần nguồn và giấy phép rõ ràng mới duyệt được.": "A source and a clear licence are required for approval.",
  "Nội dung bài luyện còn thiếu hoặc sai cấu trúc.": "The exercise content is missing or malformed.",
  "Bài luyện cần đáp án hoặc tiêu chí đối chiếu.": "The exercise needs an answer key or review criteria.",
  "Cần đủ bốn tiêu chí TR, CC, LR, GRA.": "All four criteria TR, CC, LR and GRA are required.",
  "Tổng trọng số phải bằng 1.": "The weights must add up to 1.",
  "Cần nhập lý do khi khóa tài khoản.": "A reason is required to lock an account.",
  "Viết một bài mới để kiểm tra việc áp dụng điều vừa luyện.": "Write a new essay to check that you can apply what you practised.",
  "Viết bài đầu tiên để nhận phản hồi và biết nên luyện gì.": "Write your first essay to get feedback and see what to practise.",
  "Hiểu bốn tiêu chí trước khi tự đọc lại bài viết.": "Understand the four criteria before reviewing your own writing.",
  "Luyện theo nhận xét gần nhất và viết thêm một bài.": "Practise the latest feedback and write one more essay.",
  "Làm quen quy trình viết, đọc phản hồi và luyện tập.": "Get used to writing, reading feedback and practising.",
  "Không tìm thấy bài nghe.": "Listening test not found.",
  "Dữ liệu nháp bài nghe không hợp lệ.": "Invalid listening draft data.",
  "Dữ liệu nộp bài nghe không hợp lệ.": "Invalid listening submission data.",
  "Cơ sở dữ liệu chưa chạy migration cho phần luyện nghe.": "The listening database migration has not been applied yet.",
};

const englishCriterion = (short: string) =>
  criterionIds.map((id) => criteria[id]).find((item) => item.short.toLowerCase() === short.toLowerCase())?.name ?? short;

const patterns: [RegExp, (...parts: string[]) => string][] = [
  [/^Đánh giá không hợp lệ\. Ghi chú tối đa (\d+) ký tự\.$/, (max) => `Invalid rating. Notes can be at most ${max} characters.`],
  [/^Cần ít nhất (\d+) từ và đánh dấu đủ ba mục rà soát\.$/, (min) => `Write at least ${min} words and tick all three checks.`],
  [/^Bài cần ít nhất (\d+) từ\.$/, (min) => `The essay needs at least ${min} words.`],
  [/^Bài này đã chấm đủ (\d+) lượt\.$/, (max) => `This essay has used all ${max} assessment runs.`],
  [/^Nội dung gần trùng với: (.*)\.$/s, (titles) => `Very similar to: ${titles}.`],
  [/^Dữ liệu đề không hợp lệ(?: \(kiểm tra mục (.*)\))?\.$/, (field) => `Invalid prompt data${field ? ` (check the field ${field})` : ""}.`],
  [/^Dữ liệu bài luyện không hợp lệ(?: \(kiểm tra mục (.*)\))?\.$/, (field) => `Invalid exercise data${field ? ` (check the field ${field})` : ""}.`],
  [/^Cấu hình rubric không hợp lệ \(mục (.*)\)\.$/, (field) => `Invalid rubric configuration (field ${field}).`],
  [/^Luyện theo nhận xét (.+?): (.*)$/s, (short, title) => `Practise the ${englishCriterion(short)} feedback: ${systemText(title, "en")}`],
  [/^Kỹ năng “(.+)” được nhắc (\d+) lần trong nhận xét bài viết\.$/, (name, count) => `The skill “${name}” came up ${count} times in your essay feedback.`],
  [/^Cải thiện (.+) và áp dụng vào một bài viết mới\.$/, (short) => `Improve ${englishCriterion(short)} and apply it in a new essay.`],
  [/^Rà lại tiêu chí (\w+)$/, (id) => `Review criterion ${id}`],
];

export function systemText(text: string, language: Language): string {
  if (language !== "en") return text;
  if (Object.hasOwn(exact, text)) return exact[text];
  for (const [pattern, build] of patterns) {
    const found = text.match(pattern);
    if (found) return build(...found.slice(1));
  }
  return text;
}
