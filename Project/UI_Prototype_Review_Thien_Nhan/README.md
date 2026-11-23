# Kiểm tra UI Prototype BandCraft của Thiện Nhân

Ngày kiểm tra: 23/11/2026. Task số 1, người được giao: Nhân Trần Hoài Thiện. Người theo dõi: Tiến Đỗ Đăng Nhật. Hạn nộp: 21:00 ngày 25/11/2026.

**Kết quả:** đã đối chiếu tài liệu với hai nhánh GitHub, lập bảng bao phủ 21 use case và chụp 19 ảnh giao diện đang có. Luồng tự học có thể minh họa từ chọn đề đến làm bài luyện. Phần chấm AI, lộ trình tuần và sáu màn hình quản trị còn thiếu so với đặc tả. Đăng nhập và đăng ký đã có ở `dev`, chưa có ở `main`.

Đây là kiểm tra prototype, không phải xác nhận hệ thống đã đáp ứng toàn bộ nghiệp vụ. Mục “Có một phần” bao gồm trường hợp giao diện đã có nhưng dữ liệu hoặc xử lý phía sau còn là bản POC.

## 1 Phạm vi và nguồn đối chiếu

| Nguồn | Phần sử dụng |
| --- | --- |
| Task Tracker (`../[TDTT][Nhóm 3] Task Tracker.xlsx`) | Sheet Task Tracker, dòng 4: đọc tài liệu, kiểm tra GitHub, chụp UI đã có, ghi UI còn thiếu |
| Đặc tả Use Case (`../Documents/Dev Team/Use Case Documents/DacTa_UseCase.md`) | Nguồn chính cho 21 use case GEN, LRN, ADM và các trạng thái ngoại lệ |
| Ghi chú Activity Diagram (`../Documents/Dev Team/Use Case Documents/Activity_Diagram_Note.md`) | Luồng viết, khôi phục nháp, nộp, báo cáo và quản trị |
| Sơ đồ Use Case (`../Documents/Dev Team/Use Case Documents/UseCase_AI_IELTS_Writing_Coach.png`) | Tài liệu sơ đồ đi kèm đặc tả |
| Concept (`../Documents/02_Concept_AI_IELTS_Writing_Coach.pdf`) | Trang 1–2: tách tự học và lớp học, tách POC với sản phẩm dự kiến |
| ICP (`../Documents/01_ICP_AI_IELTS_Writing_Coach.pdf`) và Pain Points (`../Documents/03_Pain_Points_AI_IELTS_Writing_Coach.pdf`) | POC ưu tiên sinh viên, chu kỳ phản hồi → luyện → áp dụng lại |
| Nội dung thuyết trình (`../Nội dung thuyết trình.docx`) | Mục 3.4–3.5: 11 use case POC, ngoại lệ và non-goals |
| Meeting notes (`../Meeting notes.docx`) và Outline thuyết trình (`../OUTLINE_THUYET_TRINH_LAN_1.md`) | Yêu cầu Việt–Anh, lưu nháp, demo phòng viết và highlight dẫn chứng |

Repo: [DoDangNhatTienK23/Computational_Thinking](https://github.com/DoDangNhatTienK23/Computational_Thinking). Đã chạy `git fetch origin` và đối chiếu `git ls-remote --heads origin` ngày kiểm tra.

| Nhánh | Commit đã kiểm tra | Phạm vi |
| --- | --- | --- |
| main | `6d31d6ace3aaf83f74d9f12efadf4f221edb99d9` | Chạy và chụp luồng tự học, hồ sơ local, phòng viết, báo cáo, bài luyện |
| dev | `108416fc274b0f0ff677fc209eefc16e430acaec` | Kiểm tra phần bổ sung tài khoản, phiên đăng nhập và lưu dữ liệu theo user trên trình duyệt |
| Vibe-code-for-presentation | `3b5796f1417a06f1c4cf0470065f89fc2c3227cc` | Chỉ có initial commit, không có prototype mới hơn hai nhánh trên |

Các tài liệu trong `Project` đang là file local chưa được Git theo dõi tại thời điểm bắt đầu. Những nguồn gốc được đặc tả nhắc tới như `description.pdf` và `CONG_VIEC_TEAM_DEV.md` không có trong bộ file hiện tại.

## 2 Giao diện hiện có

Mở [album ảnh](index.html) để xem 19 màn hình hoặc xem ảnh gốc trong [screenshots](screenshots/). Mỗi ảnh được ghi URL, nhánh và thời điểm chụp trong [verification.json](verification.json). Ảnh desktop dùng viewport 1440 × 1000. Trang dài chụp toàn trang, hộp thoại chụp viewport. Dữ liệu kiểm thử chỉ được tạo trong hồ sơ trình duyệt tạm. Biểu tượng công cụ Next.js dành cho lập trình viên được ẩn trong ảnh, không sửa giao diện ứng dụng.

| Mã ảnh | Giao diện và điểm thể hiện | Nhánh | Ảnh |
| --- | --- | --- | --- |
| 01 | Tổng quan: mục tiêu, số bài, 4 tiêu chí, biểu đồ mẫu, vòng học | main | [Xem](screenshots/01-dashboard.png) |
| 02 | Thư viện: 9 đề, tìm kiếm, lọc chủ đề/dạng đề, lưu đề, chọn ngẫu nhiên | main | [Xem](screenshots/02-library.png) |
| 03 | Phòng viết khi chưa có nháp, nút mở thư viện | main | [Xem](screenshots/03-workspace-empty.png) |
| 04 | Lịch sử: tất cả, bài của tôi, báo cáo mẫu, ô tìm kiếm | main | [Xem](screenshots/04-reports.png) |
| 05 | Báo cáo mẫu: 4 tiêu chí, trích dẫn tô vàng, giải thích và bài luyện | main | [Xem](screenshots/05-report-demo.png) |
| 06 | Bài luyện: nhận xét gốc, hướng dẫn, ô trả lời, checklist tự rà soát | main | [Xem](screenshots/06-practice.png) |
| 07 | Lộ trình chu kỳ 4 bước và band mục tiêu | main | [Xem](screenshots/07-plan.png) |
| 08 | Hướng dẫn rubric TR, CC, LR, GRA | main | [Xem](screenshots/08-guide.png) |
| 09 | Không gian giáo viên, ghi rõ chỉ là bản xem trước | main | [Xem](screenshots/09-classroom-preview.png) |
| 10 | Hồ sơ, band mục tiêu, ngày thi, xuất/nhập dữ liệu, đặt lại demo | main | [Xem](screenshots/10-settings.png) |
| 11 | Hộp chọn tự luyện hoặc thi thử, chọn thời lượng | main | [Xem](screenshots/11-start-writing.png) |
| 12 | Trình viết: đề, timer, số từ, số đoạn, trạng thái lưu | main | [Xem](screenshots/12-workspace.png) |
| 13 | Xác nhận nộp: số từ, thời gian, cảnh báo dưới 250 từ | main | [Xem](screenshots/13-submit-confirmation.png) |
| 14 | Báo cáo bài tự viết: nhãn chưa chấm band, kiểm tra cơ bản | main | [Xem](screenshots/14-report-basic.png) |
| 15 | Chọn Cần xem lại: thông báo chỉ ghi nhận trên thiết bị | main | [Xem](screenshots/15-feedback-vote.png) |
| 16 | Xác nhận xóa bài và thông báo dữ liệu liên quan | main | [Xem](screenshots/16-delete-confirmation.png) |
| 17 | Hoàn thành bài luyện: câu trả lời, thử tình huống mới, tự sửa bài | main | [Xem](screenshots/17-practice-complete.png) |
| 18 | Đăng nhập: username, mật khẩu, Google chưa được cấu hình | dev | [Xem](screenshots/18-dev-sign-in.png) |
| 19 | Đăng ký: username, email, mật khẩu, liên kết về đăng nhập | dev | [Xem](screenshots/19-dev-sign-up.png) |

Hai form `dev` được chụp khi đã chạy PostgreSQL 17 và migration auth trong môi trường kiểm thử riêng. Chỉ kiểm tra form hiển thị, không tạo tài khoản hay đăng nhập Google thật.

## 3 Đối chiếu 21 use case

“Có một phần” chỉ xác nhận đã có giao diện hoặc một phần luồng trong code. “Chưa có” là chưa thấy route/component tương ứng trong nhánh được kiểm tra. Cột cuối ghi phần UI cần bổ sung theo đặc tả, đồng thời nêu phụ thuộc xử lý khi cần.

| Use case | Chức năng | main | dev | Phần còn thiếu so với đặc tả |
| --- | --- | --- | --- | --- |
| UC-GEN-01 | Đăng nhập | Chưa có | Có một phần | Dev dùng username/password, đặc tả yêu cầu email/password. Chưa có UI chuyển theo vai trò admin, trạng thái tài khoản bị khóa. Google có nút và nhánh xử lý nhưng cần cấu hình OAuth |
| UC-GEN-02 | Đăng xuất | Chưa có | Có một phần | Dev có nút đăng xuất và lỗi kết nối. Chưa có cảnh báo phiên đang viết theo nội dung đặc tả khi bản nháp đã lưu bình thường |
| UC-LRN-01 | Đăng ký | Chưa có | Có một phần | Dev có username, email, mật khẩu; thiếu tên hiển thị riêng, đồng ý chính sách dữ liệu và bước thiết lập hồ sơ sau đăng ký |
| UC-LRN-02 | Hồ sơ và band mục tiêu | Có một phần | Có một phần | Thiếu chuyển Việt–Anh, tùy chọn riêng tư, đặt mật khẩu sau Google. Main chưa hiện email, dev có hiện email. Band hiện bắt đầu từ 5.0, đặc tả từ 4.0 |
| UC-LRN-03 | Chọn đề và bắt đầu viết | Có một phần | Có một phần | Có tìm, lọc, ngẫu nhiên và chọn chế độ. Chưa có lọc độ khó; nguồn đề tĩnh chưa có quy trình duyệt hoặc ngẫu nhiên có trọng số; thời gian và phiên chưa do server quản lý |
| UC-LRN-04 | Viết bài | Có một phần | Có một phần | Có timer, đếm từ, lưu nháp, khóa khi hết giờ. Thiếu giờ lưu cụ thể, cảnh báo xung đột thiết bị, tự chuyển xác nhận nộp khi hết giờ; hiện hiển thị cảnh báo cùng nút Luyện thêm 10 phút |
| UC-LRN-05 | Khôi phục nháp | Có một phần | Có một phần | Nháp tự khôi phục cùng trình duyệt. Thiếu hộp Tiếp tục/Bỏ phiên với thời gian còn lại và khôi phục từ thiết bị khác; chưa có phiên bản nháp ở server |
| UC-LRN-06 | Nộp bài | Có một phần | Có một phần | Có xác nhận, cảnh báo dưới 250 từ, giữ nháp khi lỗi. Thiếu màn theo dõi chấm queued/running và hành động cho bài hết giờ dưới ngưỡng 10 từ; nút nộp hiện bị vô hiệu hóa |
| UC-LRN-07 | Chấm và tạo báo cáo | Có một phần | Có một phần | Hiện gọi kiểm tra cơ bản, không gọi LLM. Thiếu UI chờ chấm nền, thử lại khi thất bại, độ tin cậy và giới hạn kết quả AI; cần dịch vụ chấm phía sau |
| UC-LRN-08 | Xem báo cáo | Có một phần | Có một phần | Có highlight, 4 tab tiêu chí, giải thích, gợi ý luyện. Điểm hiện chỉ là mẫu; thiếu độ tin cậy, điểm mạnh, xếp hạng 1–3 lỗi ưu tiên và trạng thái chấm lại |
| UC-LRN-09 | Phản hồi nhận xét | Có một phần | Có một phần | Có Hữu ích/Cần xem lại, chỉ lưu local. Thiếu Không hữu ích tách riêng, form báo lỗi có ghi chú và trạng thái chuyển quản trị viên |
| UC-LRN-10 | Làm bài luyện | Có một phần | Có một phần | Có trả lời, ví dụ, checklist, hoàn thành. Thiếu Lưu để làm sau/Bỏ qua, điểm theo answer key và mức kỹ năng; hiện có 4 nhóm bài luyện, chưa có taxonomy 18 kỹ năng như outline |
| UC-LRN-11 | Lộ trình tuần | Có một phần | Có một phần | Trang hiện là chu kỳ 4 bước. Thiếu tuần hiện tại, mục tiêu tuần, danh sách hoạt động của tuần, trạng thái đã lưu/bỏ qua, xem tuần cũ và tạo lại khi đổi mục tiêu |
| UC-LRN-12 | Dashboard lịch sử và tiến bộ | Có một phần | Có một phần | Có số bài và lịch sử. Biểu đồ chỉ dùng bài mẫu; thiếu xu hướng cá nhân sau chấm, lỗi lặp theo kỹ năng, lọc ngày/chủ đề, phân trang và trạng thái bài chấm lỗi |
| UC-LRN-13 | Xóa bài hoặc hồ sơ | Có một phần | Có một phần | Có xóa một bài với xác nhận, có reset dữ liệu học tập local. Thiếu xóa tài khoản/hồ sơ thật, xác nhận mật khẩu và chính sách retention; reset demo không phải xóa tài khoản |
| UC-ADM-01 | Quản lý ngân hàng đề | Chưa có | Chưa có | Thiếu danh sách quản trị, tạo/sửa/ẩn đề, độ khó, nguồn, giấy phép và lịch sử phiên bản |
| UC-ADM-02 | Duyệt đề và bài luyện | Chưa có | Chưa có | Thiếu danh sách chờ duyệt, chi tiết nguồn/giấy phép, Duyệt/Từ chối/Yêu cầu sửa, lý do và trạng thái |
| UC-ADM-03 | Quản lý ngân hàng bài luyện | Chưa có | Chưa có | Thiếu danh sách quản trị, form nội dung/đáp án, kỹ năng, loại, độ khó và trạng thái duyệt |
| UC-ADM-04 | Quản lý rubric | Chưa có | Chưa có | Thiếu danh sách phiên bản, tạo và kích hoạt rubric, thông báo bất biến cho bản đã dùng |
| UC-ADM-05 | Quản lý người dùng | Chưa có | Chưa có | Thiếu danh sách/tìm kiếm, chi tiết tài khoản, khóa/mở khóa và xác nhận kèm lý do |
| UC-ADM-06 | Xem báo lỗi chấm | Chưa có | Chưa có | Thiếu danh sách và chi tiết báo lỗi, bộ lọc, đoạn trích được phép xem, trạng thái xử lý và thống kê |

## 4 Những UI cần bổ sung trước khi trình bày là đã đáp ứng đặc tả

### 4.1 Luồng học viên

1. **Theo dõi trạng thái chấm:** queued, running, succeeded, failed; lỗi phải có Thử lại/Chấm lại và vẫn giữ bài. Hiện chỉ có chữ Đang lưu & kiểm tra trong nút nộp. Bằng chứng: [Workspace](https://github.com/DoDangNhatTienK23/Computational_Thinking/blob/6d31d6ace3aaf83f74d9f12efadf4f221edb99d9/src/components/workspace.tsx), [Evaluator](https://github.com/DoDangNhatTienK23/Computational_Thinking/blob/6d31d6ace3aaf83f74d9f12efadf4f221edb99d9/src/services/evaluator.ts), ảnh 13–14.
2. **Hết giờ và khôi phục phiên:** tự đưa tới xác nhận nộp sau khi chốt bài; quay lại thì hỏi Tiếp tục/Bỏ phiên. Hiện khôi phục trực tiếp local, hết giờ chỉ hiện cảnh báo và cho chuyển sang tự luyện. Bằng chứng: [Workspace](https://github.com/DoDangNhatTienK23/Computational_Thinking/blob/6d31d6ace3aaf83f74d9f12efadf4f221edb99d9/src/components/workspace.tsx), [LearningProvider](https://github.com/DoDangNhatTienK23/Computational_Thinking/blob/6d31d6ace3aaf83f74d9f12efadf4f221edb99d9/src/components/learning-provider.tsx), [timer/extend](https://github.com/DoDangNhatTienK23/Computational_Thinking/blob/6d31d6ace3aaf83f74d9f12efadf4f221edb99d9/src/domain/learning.ts).
3. **Lộ trình tuần:** hiển thị tuần, mục tiêu và hoạt động đã chọn theo kỹ năng; phân biệt chưa làm, đã làm, đã lưu, bỏ qua. Bằng chứng: [Plan](https://github.com/DoDangNhatTienK23/Computational_Thinking/blob/6d31d6ace3aaf83f74d9f12efadf4f221edb99d9/src/app/plan/page.tsx), ảnh 07.
4. **Hồ sơ đầy đủ:** email, tên, band 4.0–9.0, Việt–Anh, riêng tư và xóa tài khoản. Bằng chứng: [SettingsDialog](https://github.com/DoDangNhatTienK23/Computational_Thinking/blob/6d31d6ace3aaf83f74d9f12efadf4f221edb99d9/src/components/settings-dialog.tsx), ảnh 10; dev bổ sung email nhưng chưa có các mục còn lại.
5. **Báo lỗi nhận xét:** lựa chọn không hữu ích, ghi chú và xác nhận đã gửi đến nơi tiếp nhận. Hiện màn hình nói rõ chưa có người chấm nhận yêu cầu. Bằng chứng: [ReportDetail](https://github.com/DoDangNhatTienK23/Computational_Thinking/blob/6d31d6ace3aaf83f74d9f12efadf4f221edb99d9/src/components/report-detail.tsx), ảnh 15.
6. **Lịch sử cá nhân và bài luyện:** xu hướng và lỗi lặp thật, bộ lọc ngày/chủ đề, hoạt động lưu để làm sau/bỏ qua và kết quả theo kỹ năng. Bằng chứng: [Dashboard](https://github.com/DoDangNhatTienK23/Computational_Thinking/blob/6d31d6ace3aaf83f74d9f12efadf4f221edb99d9/src/app/page.tsx), [Reports](https://github.com/DoDangNhatTienK23/Computational_Thinking/blob/6d31d6ace3aaf83f74d9f12efadf4f221edb99d9/src/app/reports/page.tsx), [PracticeSession](https://github.com/DoDangNhatTienK23/Computational_Thinking/blob/6d31d6ace3aaf83f74d9f12efadf4f221edb99d9/src/components/practice-session.tsx), ảnh 01, 04, 06, 17.
7. **Lỗi đầu vào theo POC:** lý do từ chối bài sai ngôn ngữ hoặc chứa prompt injection và phản hồi khi yêu cầu viết hộ. API hiện kiểm tra schema, độ dài, mã đề và tối thiểu 10 từ; không có các nhánh từ chối nêu trong UC09–UC10 của tài liệu thuyết trình. Đây là thiếu xử lý và phản hồi tương ứng, không yêu cầu tạo thêm trang chatbot. Bằng chứng: [Evaluation API](https://github.com/DoDangNhatTienK23/Computational_Thinking/blob/6d31d6ace3aaf83f74d9f12efadf4f221edb99d9/src/app/api/evaluations/route.ts).

### 4.2 Luồng quản trị

Cần sáu nhóm màn hình theo UC-ADM-01…06 trong bảng trên. Không dùng Thư viện đề của học viên để thay cho Quản lý ngân hàng đề. Không dùng `/classroom` để thay cho trang quản trị; trang này chỉ mô tả định hướng dành cho giáo viên, không có CRUD hoặc quy trình duyệt.

### 4.3 Phạm vi mở rộng dành cho giáo viên

Concept PDF giữ quản lý lớp, giao bài, cấu hình hướng dẫn/barem, duyệt phản hồi và theo dõi học viên trong hướng sản phẩm. Hiện `/classroom` mới là bản giới thiệu cho các chức năng đó, chưa có màn hình thao tác. Đây là khoảng trống của sản phẩm dự kiến; tài liệu thuyết trình và đặc tả hiện tại giới hạn POC ở tự học, nên không coi việc thiếu lớp học vận hành là lỗi chặn POC.

## 5 Các điểm cần thống nhất giữa tài liệu và prototype

| Vấn đề | Tài liệu | Prototype hiện tại |
| --- | --- | --- |
| Định danh đăng nhập | Email và mật khẩu | Dev dùng username và mật khẩu; email được nhập khi đăng ký |
| Band mục tiêu | Đặc tả: 4.0–9.0, bước 0.5 | UI và schema: 5.0–9.0, bước 0.5 |
| Hồ sơ sau đăng ký | Tên hiển thị, chính sách dữ liệu, chuyển thiết lập hồ sơ | Dev lấy username làm tên và chuyển theo returnTo, mặc định về trang chủ |
| Số vấn đề/bài luyện | Thuyết trình: 1–3 vấn đề ưu tiên; đặc tả: 2–4 bài luyện | Bộ kiểm tra tạo 4 nhận xét theo tiêu chí, UI mở một nhận xét cùng bài luyện tương ứng, chưa xếp hạng liên tiêu chí |
| Hết giờ | Chốt bài, khóa và chuyển xác nhận nộp | Khóa editor, hiện cảnh báo; phải bấm Nộp bài hoặc chuyển sang tự luyện |
| Bài ngắn | Thuyết trình/outline nêu từ chối bài quá ngắn; đặc tả nêu cảnh báo nhưng vẫn nộp | UI/API chặn dưới 10 từ, 10–249 từ được nộp sau cảnh báo |
| Chấm điểm | AI chấm theo rubric, có kiểm chứng và giới hạn diễn giải | Chỉ kiểm tra xác định; band của bài thật là null. Các band 6.0–7.0 sẵn có là dữ liệu mẫu |
| Dữ liệu học tập | Đặc tả có phiên server, version_no và khôi phục nhiều thiết bị | Main lưu local; dev chỉ thêm tách local theo user, chưa đồng bộ bài học qua database |
| Phạm vi giáo viên | Concept giữ trong sản phẩm dự kiến; thuyết trình loại khỏi POC | Trang giới thiệu đã có, chức năng thực tế chưa có |

## 6 Kiểm tra và giới hạn

- `npm ci`: cài phụ thuộc theo lockfile, không đổi dependency của dự án.
- `npm run typecheck`: hoàn tất, không có lỗi TypeScript.
- `npm test`: tiến trình trả 0 nhưng chạy **0 test**; không dùng kết quả này để chứng minh có bộ unit test.
- Chạy main tại `http://127.0.0.1:3100`, dev tại `http://127.0.0.1:3101` từ bản xuất commit riêng trong thư mục tạm.
- Kiểm tra bằng Edge headless qua Playwright, hồ sơ tạm: tải lại khôi phục đúng nội dung nháp; nộp 64 từ nhận báo cáo kiểm tra cơ bản; chọn Cần xem lại nhận thông báo local; hoàn thành bài luyện sau khi nhập câu trả lời và tick checklist. Không thực hiện xóa bài hay reset dữ liệu.
- Form `/sign-in` và `/sign-up` trên dev trả HTTP 200 và hiển thị đúng nội dung sau khi migration PostgreSQL kiểm thử. Tổng cộng 5 kiểm tra có assert hoàn tất, không ghi nhận lỗi JavaScript kiểu pageerror trong các luồng đã chạy. Chi tiết nằm trong verification.json.
- Không kiểm thử chất lượng chấm AI, đăng nhập Google thật, phân quyền quản trị, đồng bộ thiết bị hoặc toàn bộ responsive/mobile. Ảnh chụp và việc chạy đúng luồng POC không xác nhận các phần này.
- Next.js khi khởi động báo phiên bản cài theo lockfile có cảnh báo bảo mật. Chưa nâng cấp trong task kiểm tra UI; không triển khai bản chạy thử này lên Internet.

File Task Tracker gốc được giữ nguyên. Báo cáo và ảnh là bài nộp cho task kiểm tra; các UI còn thiếu là đầu việc phát triển tiếp, không phải phần phải cài đặt trong task này.
