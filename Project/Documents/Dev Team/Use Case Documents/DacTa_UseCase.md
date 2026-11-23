# Đặc tả Use Case – AI IELTS Writing Coach

**Phạm vi:** IELTS Writing Task 2, bản không có giáo viên. Mẫu trình bày theo `Mẫu — UC Specification.docx`.  
**Nguồn:** `description.pdf` (mục 5–7, 12, 16), `CONG_VIEC_TEAM_DEV.md`. Sơ đồ: `UseCase_AI_IELTS_Writing_Coach.drawio`.  
**Lưu ý:** mẫu gốc có cột "BRD Ref"; dự án này không có BRD nên thay bằng cột "Nguồn". "Thực hiện" ghi vai Dev (D1/D2), điền tên thật khi chốt phân vai.

## I. Use Case Diagram

*(Chèn hình xuất từ `UseCase_AI_IELTS_Writing_Coach.drawio`.)*

**Actor**

| Actor | Vai trò |
| --- | --- |
| Người dùng | Actor tổng quát; Học viên và Quản trị viên kế thừa. Dùng cho đăng nhập, đăng xuất. |
| Học viên | Người học Task 2: chọn đề, viết, nộp, xem báo cáo, làm bài luyện, xem tiến bộ. |
| Quản trị viên | Quản lý ngân hàng đề, bài luyện, rubric, người dùng và báo lỗi chấm. Không xem nội dung bài viết của học viên. |
| Hệ thống | Gồm dịch vụ chấm AI (Team AI) và bộ định thời (hết giờ, tự lưu). Không vẽ thành actor riêng. |

**Danh sách 21 use case**

| Mã | Use case | Actor | Ưu tiên | Thực hiện |
| --- | --- | --- | --- | --- |
| UC-GEN-01 | Đăng nhập | Người dùng (Học viên, Quản trị viên) | High | D2 |
| UC-GEN-02 | Đăng xuất | Người dùng (Học viên, Quản trị viên) | Medium | D2 |
| UC-LRN-01 | Đăng ký tài khoản | Học viên | High | D2 |
| UC-LRN-02 | Quản lý hồ sơ và mục tiêu band | Học viên | Medium | D2 |
| UC-LRN-03 | Chọn đề và bắt đầu phiên viết | Học viên | High | D2 |
| UC-LRN-04 | Viết bài | Học viên | High | D2 |
| UC-LRN-05 | Khôi phục bản nháp | Học viên | High | D2 |
| UC-LRN-06 | Nộp bài | Học viên | High | D2 |
| UC-LRN-07 | Chấm bài và tạo báo cáo | Hệ thống (gồm dịch vụ chấm AI của Team AI) | High | D2 |
| UC-LRN-08 | Xem báo cáo kết quả | Học viên | High | D2 |
| UC-LRN-09 | Phản hồi nhận xét | Học viên | Medium | D2 |
| UC-LRN-10 | Làm bài luyện | Học viên | High | D1 |
| UC-LRN-11 | Xem lộ trình tuần | Học viên | Medium | D1 |
| UC-LRN-12 | Xem dashboard lịch sử và tiến bộ | Học viên | Medium | D1 |
| UC-LRN-13 | Xóa bài viết hoặc hồ sơ | Học viên | Medium | D1 |
| UC-ADM-01 | Quản lý ngân hàng đề | Quản trị viên | High | D1 |
| UC-ADM-02 | Duyệt đề và bài luyện, kiểm tra nguồn và giấy phép | Quản trị viên | High | D1 |
| UC-ADM-03 | Quản lý ngân hàng bài luyện | Quản trị viên | High | D1 |
| UC-ADM-04 | Quản lý phiên bản rubric | Quản trị viên | Medium | D1 |
| UC-ADM-05 | Quản lý người dùng | Quản trị viên | Medium | D1 |
| UC-ADM-06 | Xem báo lỗi chấm | Quản trị viên | Medium | D1 |

**Quan hệ giữa các use case**

- Học viên và Quản trị viên kế thừa Người dùng (UC-GEN-01, UC-GEN-02).
- UC-LRN-01 «extend» UC-GEN-01: từ trang đăng nhập người dùng chưa có tài khoản (hoặc tài khoản Google chưa đăng ký) thì mở rộng sang đăng ký.
- UC-LRN-06 «include» UC-LRN-07: nộp bài kích hoạt chấm.
- UC-LRN-09 «extend» UC-LRN-08 và UC-LRN-10 «extend» UC-LRN-08: từ báo cáo có thể phản hồi nhận xét hoặc mở bài luyện.
- UC-LRN-05 «extend» UC-LRN-04: khôi phục bản nháp khi tải lại hoặc mất kết nối.
- UC-ADM-02 «extend» UC-ADM-01 và UC-ADM-02 «extend» UC-ADM-03: duyệt đề và duyệt bài luyện.


## II. Nhóm GEN - Chức năng chung

### 1. UC-GEN-01: Đăng nhập

| Trường | Giá trị |
| --- | --- |
| UC ID | UC-GEN-01 |
| Tên UC | Đăng nhập |
| Actor | Người dùng (Học viên, Quản trị viên) |
| Mức độ ưu tiên | High |
| Nguồn | description.pdf mục 5–7 |
| Thực hiện | D2 |

**Mô tả ngắn**

Người dùng đăng nhập bằng email và mật khẩu, hoặc bằng tài khoản Google (OAuth 2.0 / OpenID Connect). Sau khi xác thực, hệ thống tạo phiên đăng nhập theo vai trò (learner hoặc admin) và chuyển tới màn hình phù hợp với vai trò.

**Điều kiện tiên quyết**

- Người dùng chưa đăng nhập
- Tài khoản tồn tại với trạng thái active

**Luồng chính**

1. Người dùng mở trang đăng nhập
2. Người dùng nhập email và mật khẩu (hoặc chọn 'Đăng nhập bằng Google', xem AF-03)
3. Hệ thống kiểm tra định dạng đầu vào, tìm tài khoản theo email (không phân biệt hoa thường)
4. Hệ thống so khớp mật khẩu với password_hash đã băm
5. Hệ thống tạo phiên đăng nhập (access token có hạn, làm mới được) và ghi audit_logs
6. Hệ thống chuyển học viên tới trang chủ học viên, quản trị viên tới trang quản trị

**Luồng thay thế / Ngoại lệ**

- AF-01: Sai email hoặc mật khẩu: hiển thị thông báo chung 'Email hoặc mật khẩu không đúng', không nói trường nào sai
- AF-02: Tài khoản bị vô hiệu hóa bởi quản trị viên hoặc đã yêu cầu xóa: báo 'Tài khoản không thể đăng nhập', hướng dẫn liên hệ hỗ trợ (tài khoản đã xóa xử lý như không tồn tại)
- AF-03: Đăng nhập bằng Google: người dùng chọn 'Đăng nhập bằng Google' → chuyển tới trang đồng ý của Google (authorization code flow, tham số state) → hệ thống đổi mã lấy ID token, kiểm tra chữ ký, thời hạn, email_verified → tìm tài khoản theo google_sub → tạo phiên như bước 5–6. Nếu người dùng từ chối, state không khớp hoặc Google báo lỗi: quay về trang đăng nhập với thông báo 'Đăng nhập bằng Google không thành công'
- AF-04: Chưa có tài khoản (người dùng chọn 'Đăng ký', hoặc Google chưa có tài khoản tương ứng): chuyển sang UC-LRN-01 (use case mở rộng, extend); không tạo tài khoản ngầm

**Điều kiện kết thúc**

- Phiên đăng nhập được tạo
- Sự kiện đăng nhập được ghi vào audit_logs

**Quy tắc nghiệp vụ**

- Mật khẩu chỉ lưu dạng băm có muối (bcrypt hoặc argon2), không lưu mật khẩu gốc
- Đăng nhập Google dùng authorization code flow phía máy chủ; client secret chỉ nằm ở biến môi trường; chỉ chấp nhận ID token có email_verified = true; không lưu token của Google, chỉ lưu google_sub
- Tài khoản được nhận diện chủ yếu theo google_sub, không chỉ dựa vào email
- Thông báo lỗi không tiết lộ email có tồn tại hay không
- Giới hạn tần suất đăng nhập theo email và theo địa chỉ IP (mục 3.2 file công việc)
- Quyền truy cập theo hai vai trò learner và admin; học viên chỉ thấy dữ liệu của chính mình

**Liên quan**

UC-GEN-02 (Đăng xuất), UC-LRN-01 (Đăng ký tài khoản, extend UC này: UC-LRN-01 mở rộng UC-GEN-01)

### 2. UC-GEN-02: Đăng xuất

| Trường | Giá trị |
| --- | --- |
| UC ID | UC-GEN-02 |
| Tên UC | Đăng xuất |
| Actor | Người dùng (Học viên, Quản trị viên) |
| Mức độ ưu tiên | Medium |
| Nguồn | description.pdf mục 5–7 |
| Thực hiện | D2 |

**Mô tả ngắn**

Người dùng kết thúc phiên đăng nhập hiện tại; hệ thống thu hồi token và đưa người dùng về trang đăng nhập.

**Điều kiện tiên quyết**

- Người dùng đang đăng nhập

**Luồng chính**

1. Người dùng chọn 'Đăng xuất'
2. Hệ thống thu hồi refresh token của phiên hiện tại
3. Hệ thống xóa cookie hoặc token lưu ở trình duyệt
4. Hệ thống ghi sự kiện đăng xuất vào audit_logs
5. Hệ thống chuyển người dùng về trang đăng nhập

**Luồng thay thế / Ngoại lệ**

- AF-01: Token đã hết hạn: vẫn xóa dữ liệu phiên ở trình duyệt và chuyển về trang đăng nhập
- AF-02: Mất kết nối khi gọi máy chủ: xóa trạng thái đăng nhập tại trình duyệt, báo nhẹ 'Phiên trên máy chủ sẽ tự hết hạn'
- AF-03: Đang viết bài (phiên viết active): hiện cảnh báo 'Bài đang viết đã được tự lưu, bạn có thể tiếp tục sau' rồi mới đăng xuất

**Điều kiện kết thúc**

- Phiên hiện tại không còn hiệu lực
- Người dùng ở trạng thái chưa đăng nhập

**Quy tắc nghiệp vụ**

- Chỉ thu hồi phiên của thiết bị hiện tại, không ảnh hưởng thiết bị khác
- Đăng xuất không xóa bản nháp; bản nháp đã tự lưu vẫn khôi phục được ở lần đăng nhập sau (UC-LRN-05)
- Đồng hồ phiên viết chạy theo ends_at ở máy chủ, đăng xuất không làm dừng đồng hồ

**Liên quan**

UC-GEN-01 (Đăng nhập), UC-LRN-05 (Khôi phục bản nháp)


## III. Nhóm LRN - Chức năng Học viên

### 1. UC-LRN-01: Đăng ký tài khoản

| Trường | Giá trị |
| --- | --- |
| UC ID | UC-LRN-01 |
| Tên UC | Đăng ký tài khoản |
| Actor | Học viên |
| Mức độ ưu tiên | High |
| Nguồn | description.pdf mục 5–7 |
| Thực hiện | D2 |

**Mô tả ngắn**

Người học tạo tài khoản học viên bằng email và mật khẩu, kèm tên hiển thị, hoặc bằng tài khoản Google. Sau khi đăng ký thành công, hệ thống đưa người học tới bước thiết lập hồ sơ (UC-LRN-02). Là use case mở rộng (extend) của UC-GEN-01: bắt đầu từ trang đăng nhập khi người dùng chọn Đăng ký, hoặc khi đăng nhập bằng Google mà tài khoản chưa tồn tại.

**Điều kiện tiên quyết**

- Người học chưa đăng nhập
- Email chưa được dùng cho tài khoản khác

**Luồng chính**

1. Người học mở trang đăng ký (từ lối Đăng ký trên trang đăng nhập)
2. Người học nhập email, mật khẩu, tên hiển thị và đồng ý với chính sách dữ liệu
3. Hệ thống kiểm tra định dạng email, độ mạnh mật khẩu, tên hiển thị không rỗng
4. Hệ thống kiểm tra email chưa tồn tại (so sánh dạng chữ thường)
5. Hệ thống tạo tài khoản role = learner, status = active, lưu mật khẩu đã băm
6. Hệ thống đăng nhập luôn cho người học và chuyển tới màn hình hồ sơ ban đầu (UC-LRN-02)

**Luồng thay thế / Ngoại lệ**

- AF-01: Email đã tồn tại: báo 'Email đã được sử dụng', gợi ý đăng nhập hoặc đặt lại mật khẩu
- AF-02: Dữ liệu không hợp lệ (email sai định dạng, mật khẩu ngắn hơn ngưỡng cấu hình mặc định 8 ký tự, chưa đồng ý chính sách dữ liệu): báo lỗi tại trường, giữ lại các trường đã nhập
- AF-03: Đăng ký bằng Google: người học chọn 'Đăng ký bằng Google' và đồng ý chính sách dữ liệu → chuyển tới Google xác thực (authorization code flow, như UC-GEN-01 AF-03) → nhận ID token hợp lệ với email_verified = true → tạo tài khoản role = learner, status = active, lưu google_sub, email, tên hiển thị lấy từ Google (không đặt mật khẩu) → đăng nhập luôn và chuyển tới UC-LRN-02. Nếu người học từ chối cấp quyền hoặc Google báo lỗi: quay lại trang đăng ký, không tạo tài khoản
- AF-04: Email của Google trùng tài khoản email/mật khẩu đã có: không tự gộp; yêu cầu nhập mật khẩu của tài khoản đó để xác nhận rồi mới liên kết google_sub (nhập sai thì không liên kết)
- AF-05: google_sub đã liên kết với một tài khoản: không tạo trùng, đăng nhập vào tài khoản đó

**Điều kiện kết thúc**

- Tài khoản mới tồn tại trong bảng users
- Người học đã đăng nhập
- Sự kiện tạo tài khoản được ghi vào audit_logs

**Quy tắc nghiệp vụ**

- Email lưu dạng chữ thường và là duy nhất
- Mật khẩu chỉ lưu dạng băm có muối; tài khoản tạo bằng Google có thể chưa có mật khẩu (password_hash rỗng) và có thể đặt mật khẩu sau trong UC-LRN-02
- Mỗi google_sub gắn với tối đa một tài khoản; không tự động gộp tài khoản chỉ dựa trên email trùng
- Đăng ký bằng Google chỉ lấy email, tên hiển thị và google_sub; không đọc thêm dữ liệu khác của Google
- Chính sách dữ liệu nêu rõ: bài viết được kiểm soát truy cập, xóa được, không dùng để huấn luyện mô hình, và liệt kê dữ liệu gửi tới nhà cung cấp AI (description mục 12)
- MVP không xác thực email bằng liên kết kích hoạt khi đăng ký bằng mật khẩu; đăng ký bằng Google được Google xác thực email (quyết định của Dev)
- Chỉ tạo được tài khoản role = learner; tài khoản admin do hệ thống khởi tạo sẵn
- Giới hạn tần suất đăng ký theo địa chỉ IP; vượt giới hạn thì báo 'Vui lòng thử lại sau'

**Liên quan**

UC-GEN-01 (Đăng nhập, UC được mở rộng), UC-LRN-02 (Quản lý hồ sơ và mục tiêu band)

### 2. UC-LRN-02: Quản lý hồ sơ và mục tiêu band

| Trường | Giá trị |
| --- | --- |
| UC ID | UC-LRN-02 |
| Tên UC | Quản lý hồ sơ và mục tiêu band |
| Actor | Học viên |
| Mức độ ưu tiên | Medium |
| Nguồn | description.pdf mục 5–7 |
| Thực hiện | D2 |

**Mô tả ngắn**

Học viên xem và chỉnh sửa tên hiển thị, band mục tiêu, ngôn ngữ giao diện (vi/en) và tùy chọn riêng tư. Mục tiêu band giúp hệ thống cá nhân hóa gợi ý bài luyện và lộ trình.

**Điều kiện tiên quyết**

- Học viên đã đăng nhập

**Luồng chính**

1. Học viên mở trang hồ sơ
2. Hệ thống hiển thị thông tin hiện tại: email (chỉ đọc), tên hiển thị, band mục tiêu, ngôn ngữ giao diện, tùy chọn riêng tư
3. Học viên chỉnh sửa các trường cho phép và chọn 'Lưu'
4. Hệ thống kiểm tra dữ liệu hợp lệ (band mục tiêu trong khoảng 4.0–9.0, bước 0.5; tên hiển thị không rỗng)
5. Hệ thống lưu thay đổi và ghi audit_logs
6. Hệ thống hiển thị thông báo lưu thành công và cập nhật giao diện theo ngôn ngữ mới nếu có đổi

**Luồng thay thế / Ngoại lệ**

- AF-01: Band mục tiêu ngoài khoảng cho phép: hiển thị lỗi, không lưu
- AF-02: Tên hiển thị rỗng hoặc quá dài: hiển thị lỗi tại trường
- AF-03: Học viên đổi mật khẩu: nhập mật khẩu hiện tại và mật khẩu mới đủ mạnh; sai mật khẩu hiện tại thì từ chối. Tài khoản đăng ký bằng Google chưa có mật khẩu thì chỉ cần nhập mật khẩu mới để đặt lần đầu (sau khi vừa xác thực lại bằng Google)
- AF-04: Mất kết nối hoặc lỗi máy chủ khi lưu: giữ nguyên dữ liệu đã nhập trên biểu mẫu và cho phép thử lại

**Điều kiện kết thúc**

- Hồ sơ được cập nhật trong bảng users
- Gợi ý bài luyện và lộ trình dùng band mục tiêu mới từ lần tạo kế tiếp

**Quy tắc nghiệp vụ**

- Email là định danh, không cho đổi trong MVP
- Band mục tiêu chỉ là thông tin cá nhân hóa, không phải cam kết kết quả thi
- Học viên chỉ sửa được hồ sơ của chính mình
- Đổi mật khẩu thu hồi các phiên đăng nhập khác của tài khoản

**Liên quan**

UC-LRN-01 (Đăng ký), UC-LRN-11 (Xem lộ trình tuần), UC-LRN-13 (Xóa bài viết hoặc hồ sơ)

### 3. UC-LRN-03: Chọn đề và bắt đầu phiên viết

| Trường | Giá trị |
| --- | --- |
| UC ID | UC-LRN-03 |
| Tên UC | Chọn đề và bắt đầu phiên viết |
| Actor | Học viên |
| Mức độ ưu tiên | High |
| Nguồn | description.pdf mục 5–7 |
| Thực hiện | D2 |

**Mô tả ngắn**

Học viên chọn bộ lọc (chủ đề, dạng câu hỏi, độ khó, chế độ luyện tập hoặc thi thử), hệ thống chọn ngẫu nhiên một đề Task 2 đã duyệt có trọng số, loại các đề đã xuất hiện gần đây, ghi lịch sử đề rồi tạo phiên viết có đồng hồ. Đây là nơi duy nhất mô tả logic chọn đề.

**Điều kiện tiên quyết**

- Học viên đã đăng nhập
- Ngân hàng đề có ít nhất một đề với review_status = approved và license_status hợp lệ

**Luồng chính**

1. Học viên mở màn hình chọn đề, chọn bộ lọc (chủ đề, dạng câu hỏi, độ khó) và chế độ (practice hoặc mock)
2. Hệ thống lấy tập đề thỏa bộ lọc, chỉ gồm đề đã duyệt (review_status = approved, task_type = task2)
3. Hệ thống loại các đề học viên đã gặp trong N lần gần nhất theo prompt_history (N cấu hình được)
4. Hệ thống chọn ngẫu nhiên một đề từ tập còn lại, theo trọng số weight của từng đề
5. Hệ thống ghi một dòng prompt_history (user_id, prompt_id, shown_at)
6. Hệ thống hiển thị đề và thời gian mặc định 40 phút để học viên xác nhận
7. Học viên chọn 'Bắt đầu viết'; hệ thống tạo writing_sessions (prompt_version, mode, duration_sec, started_at, ends_at, status = active) và chuyển sang UC-LRN-04

**Luồng thay thế / Ngoại lệ**

- AF-01: Bộ lọc không có đề nào: thông báo, gợi ý nới bộ lọc; không tạo phiên
- AF-02: Tất cả đề thỏa bộ lọc đều nằm trong danh sách gần đây: nới dần, lấy đề cũ nhất trong nhóm gần đây, và báo rõ cho học viên
- AF-03: Học viên bấm 'Đề khác' trước khi bắt đầu: chọn lại theo bước 2–5; số lần đổi đề có thể bị giới hạn theo cấu hình
- AF-04: Học viên đang có một phiên viết còn active: hỏi 'Tiếp tục phiên đang viết' (chuyển UC-LRN-05) hoặc 'Bỏ phiên cũ và tạo phiên mới' (phiên cũ chuyển abandoned)
- AF-05: Lỗi máy chủ khi tạo phiên: không tạo phiên, giữ nguyên đề, cho phép thử lại

**Điều kiện kết thúc**

- Có một writing_sessions ở trạng thái active với ends_at tính ở máy chủ
- prompt_history có thêm bản ghi cho đề đã hiển thị

**Quy tắc nghiệp vụ**

- Chỉ chọn đề đã duyệt; đề nháp hoặc bị từ chối không bao giờ hiển thị cho học viên
- Chọn ngẫu nhiên có trọng số, tránh lặp đề gần đây, lưu lịch sử đề
- Phiên lưu prompt_version để báo cáo về sau đúng nội dung đề đã làm
- Đồng hồ mặc định 40 phút; thời điểm kết thúc ends_at do máy chủ quyết định
- Chế độ mock không gọi dịch vụ sửa ngữ pháp hay gợi ý trong khi viết
- Chỉ Task 2; Task 1 nằm ngoài phạm vi MVP

**Liên quan**

UC-LRN-04 (Viết bài), UC-LRN-05 (Khôi phục bản nháp), UC-ADM-01 (Quản lý ngân hàng đề), UC-ADM-02 (Duyệt đề và bài luyện)

### 4. UC-LRN-04: Viết bài

| Trường | Giá trị |
| --- | --- |
| UC ID | UC-LRN-04 |
| Tên UC | Viết bài |
| Actor | Học viên |
| Mức độ ưu tiên | High |
| Nguồn | description.pdf mục 5–7 |
| Thực hiện | D2 |

**Mô tả ngắn**

Học viên viết bài Task 2 trong trình soạn thảo có đồng hồ đếm ngược, đếm từ và tự lưu bản nháp định kỳ. Đây là nơi duy nhất mô tả việc tự động chốt bài khi hết giờ.

**Điều kiện tiên quyết**

- Có writing_sessions ở trạng thái active của chính học viên
- Đã đến thời điểm bắt đầu và chưa quá ends_at

**Luồng chính**

1. Hệ thống hiển thị đề, trình soạn thảo, đồng hồ đếm ngược tính từ ends_at do máy chủ và bộ đếm từ
2. Học viên gõ bài; bộ đếm từ cập nhật theo thời gian thực
3. Hệ thống tự lưu bản nháp định kỳ (mặc định 10 giây khi có thay đổi), mỗi lần tăng version_no và lưu word_count
4. Hệ thống hiển thị trạng thái 'Đã lưu lúc hh:mm:ss' sau mỗi lần lưu thành công
5. Học viên có thể tạm dừng và tiếp tục nếu chế độ cho phép; mốc ends_at được điều chỉnh theo thời gian tạm dừng ở máy chủ
6. Khi học viên bấm 'Nộp bài' hoặc đồng hồ về 0, hệ thống chuyển sang UC-LRN-06 kèm nội dung bản nháp mới nhất

**Luồng thay thế / Ngoại lệ**

- AF-01: Mất kết nối khi tự lưu: hiển thị 'Chưa lưu được', giữ bản nháp tạm ở trình duyệt, thử lại khi có mạng; khi tải lại thì khôi phục theo UC-LRN-05
- AF-02: Hai thiết bị cùng sửa một phiên: máy chủ nhận bản có version_no cao hơn, thiết bị còn lại nhận cảnh báo xung đột và tải bản mới nhất, không ghi đè mất nội dung
- AF-03: Hết giờ khi đang viết: máy chủ đóng phiên, chốt bản nháp mới nhất, đặt status = expired, khóa trình soạn thảo và đưa học viên tới màn hình xác nhận nộp của UC-LRN-06
- AF-04: Dán văn bản lớn bất thường: vẫn cho phép, hiển thị đúng số từ; không chặn thao tác
- AF-05: Học viên rời trang giữa chừng: hiện cảnh báo, lưu nháp lần cuối; phiên vẫn chạy theo ends_at

**Điều kiện kết thúc**

- Bản nháp mới nhất được lưu với version_no tăng dần
- Phiên chuyển sang bước nộp (UC-LRN-06) hoặc vẫn active nếu học viên chưa nộp

**Quy tắc nghiệp vụ**

- Đồng hồ phía server: ends_at là nguồn sự thật, không tin đồng hồ trình duyệt
- Tự lưu không làm mất bài; lỗi lưu không được xóa nội dung đang có trên màn hình
- Chế độ mock tắt mọi gợi ý, kiểm tra ngữ pháp hay dịch trong khi viết
- Khi hết giờ mặc định tự chốt nội dung hiện có và đưa học viên tới bước xác nhận nộp
- Chỉ chủ phiên mới đọc và ghi được bản nháp

**Liên quan**

UC-LRN-03 (Chọn đề), UC-LRN-05 (Khôi phục bản nháp, mở rộng), UC-LRN-06 (Nộp bài)

### 5. UC-LRN-05: Khôi phục bản nháp

| Trường | Giá trị |
| --- | --- |
| UC ID | UC-LRN-05 |
| Tên UC | Khôi phục bản nháp |
| Actor | Học viên |
| Mức độ ưu tiên | High |
| Nguồn | description.pdf mục 5–7 |
| Thực hiện | D2 |

**Mô tả ngắn**

Khi học viên tải lại trang, mất kết nối hoặc đăng nhập lại ở thiết bị khác, hệ thống đưa về phiên viết còn hiệu lực cùng bản nháp mới nhất. Là phần mở rộng (extend) của UC-LRN-04.

**Điều kiện tiên quyết**

- Học viên đã đăng nhập
- Tồn tại phiên viết status = active hoặc paused của học viên và chưa quá ends_at

**Luồng chính**

1. Học viên mở lại ứng dụng hoặc tải lại trang trong lúc có phiên đang viết
2. Hệ thống phát hiện phiên viết còn hiệu lực của học viên
3. Hệ thống hỏi 'Tiếp tục bài đang viết?' và hiển thị đề, thời gian còn lại tính từ ends_at
4. Học viên chọn 'Tiếp tục'
5. Hệ thống tải bản nháp có version_no cao nhất và đưa vào trình soạn thảo
6. Học viên tiếp tục viết, quay về luồng của UC-LRN-04

**Luồng thay thế / Ngoại lệ**

- AF-01: Phiên đã quá ends_at khi học viên quay lại: hệ thống chốt bản nháp mới nhất, đặt status = expired và chuyển tới màn hình xác nhận nộp của UC-LRN-06
- AF-02: Học viên chọn 'Bỏ phiên': phiên chuyển abandoned, bản nháp vẫn được giữ theo chính sách lưu trữ, học viên có thể chọn đề mới (UC-LRN-03)
- AF-03: Không có bản nháp nào (chưa gõ gì): mở trình soạn thảo trống với thời gian còn lại đúng
- AF-04: Có nhiều phiên active do lỗi dữ liệu: chỉ khôi phục phiên có started_at mới nhất, các phiên còn lại chuyển abandoned

**Điều kiện kết thúc**

- Học viên trở lại trình soạn thảo với nội dung bản nháp mới nhất
- Không mất chữ nào đã được tự lưu

**Quy tắc nghiệp vụ**

- Thời gian còn lại luôn tính theo ends_at ở máy chủ
- Bản nháp cũ không bị ghi đè khi hai thiết bị cùng mở; bản có version_no cao nhất được ưu tiên
- Mỗi học viên tối đa một phiên active tại một thời điểm

**Liên quan**

UC-LRN-04 (Viết bài), UC-LRN-06 (Nộp bài), UC-LRN-03 (Chọn đề)

### 6. UC-LRN-06: Nộp bài

| Trường | Giá trị |
| --- | --- |
| UC ID | UC-LRN-06 |
| Tên UC | Nộp bài |
| Actor | Học viên |
| Mức độ ưu tiên | High |
| Nguồn | description.pdf mục 5–7 |
| Thực hiện | D2 |

**Mô tả ngắn**

Học viên nộp bài (bấm nộp hoặc xác nhận sau khi hết giờ). Hệ thống kiểm tra số từ, khóa nội dung thành bản chụp bất biến, chống nộp trùng, rồi kích hoạt chấm bài (UC-LRN-07).

**Điều kiện tiên quyết**

- Có phiên viết của học viên ở trạng thái active hoặc expired chưa nộp
- Có bản nháp để nộp

**Luồng chính**

1. Học viên chọn 'Nộp bài' (hoặc xác nhận nộp sau khi hết giờ)
2. Hệ thống lấy bản nháp mới nhất và kiểm tra số từ so với ngưỡng tối thiểu cấu hình
3. Hệ thống hiển thị hộp xác nhận: số từ, thời gian đã dùng, cảnh báo nội dung sẽ bị khóa
4. Học viên xác nhận
5. Hệ thống tạo submissions (content, word_count, attempt_no, submitted_at) làm bản chụp bất biến, kèm idempotency_key; đặt phiên status = submitted
6. Hệ thống kích hoạt UC-LRN-07 (include): tạo assessment_runs trạng thái queued
7. Hệ thống chuyển học viên tới màn hình theo dõi trạng thái chấm

**Luồng thay thế / Ngoại lệ**

- AF-01: Số từ thấp hơn ngưỡng tối thiểu: cảnh báo, học viên chọn 'Quay lại viết tiếp' hoặc 'Vẫn nộp'; không mất nội dung. Nếu đã hết giờ thì chỉ còn 'Vẫn nộp' hoặc 'Bỏ bài'
- AF-02: Bấm nộp nhiều lần hoặc gửi lại yêu cầu (mất mạng rồi gửi lại): cùng idempotency_key nên chỉ có một submission và một lượt chấm; các yêu cầu sau nhận lại kết quả của lần đầu
- AF-03: Phiên đã nộp trước đó, đã bị bỏ (abandoned) hoặc không thuộc về học viên: từ chối và dẫn tới báo cáo hiện có (nếu có); muốn viết lại thì phải tạo phiên mới (attempt_no tăng, parent_submission_id trỏ về bài trước)
- AF-04: Hết giờ mà học viên không có mặt: hệ thống đã chốt nội dung ở UC-LRN-04; khi học viên quay lại thì thấy màn hình xác nhận nộp của bước 3
- AF-05: Lỗi máy chủ khi lưu bài: không đặt status = submitted, giữ bản nháp, báo thử lại

**Điều kiện kết thúc**

- Có một submissions bất biến
- Có một assessment_runs ở trạng thái queued
- Phiên viết ở trạng thái submitted

**Quy tắc nghiệp vụ**

- Sau khi nộp, nội dung khóa thành bản chụp bất biến; viết lại là một lần thử mới (attempt_no + 1)
- Nộp bài idempotent: không tạo nhiều submission hay nhiều lượt chấm cho cùng một yêu cầu
- Số từ tối thiểu cấu hình được; thấp hơn thì cảnh báo chứ không xóa nội dung
- Giới hạn tần suất nộp bài theo người dùng
- Việc tự chốt bài khi hết giờ được mô tả tại UC-LRN-04, ở đây chỉ tham chiếu

**Liên quan**

UC-LRN-04 (Viết bài), UC-LRN-07 (Chấm bài và tạo báo cáo, include), UC-LRN-08 (Xem báo cáo)

### 7. UC-LRN-07: Chấm bài và tạo báo cáo

| Trường | Giá trị |
| --- | --- |
| UC ID | UC-LRN-07 |
| Tên UC | Chấm bài và tạo báo cáo |
| Actor | Hệ thống (gồm dịch vụ chấm AI của Team AI) |
| Mức độ ưu tiên | High |
| Nguồn | description.pdf mục 5–7 |
| Thực hiện | D2 |

**Mô tả ngắn**

Sau khi nộp, hệ thống đưa bài vào hàng đợi, gọi dịch vụ chấm AI theo hợp đồng assess(), kiểm tra lại kết quả (schema và đoạn trích), lưu điểm, nhận xét có bằng chứng, rồi tạo 2–4 gợi ý bài luyện. Chạy nền, không chặn người dùng.

**Điều kiện tiên quyết**

- Có assessment_runs ở trạng thái queued tạo từ UC-LRN-06
- Có rubric_versions đang is_active
- Dịch vụ chấm AI hoặc bản mock sẵn sàng

**Luồng chính**

1. Worker lấy lượt chấm từ hàng đợi, đặt status = running và ghi started_at
2. Worker gửi nội dung bài, đề và rubric đang dùng tới dịch vụ chấm AI qua assess(submission, rubric); nội dung bài được truyền như dữ liệu cần chấm, không phải chỉ dẫn
3. Dịch vụ AI trả kết quả JSON: band tổng ước lượng, điểm 4 tiêu chí (TR, CC, LR, GRA), nhận xét kèm đoạn trích và vị trí, độ tin cậy, giới hạn diễn giải
4. Hệ thống kiểm tra kết quả theo JSON schema và kiểm tra mỗi đoạn trích có nằm thật trong bài tại vị trí đã nêu
5. Hệ thống lưu criterion_scores, feedback_items (xếp priority_rank), raw_result_json, rubric_version_id, model, prompt_version; đặt status = succeeded và finished_at
6. Hệ thống gọi recommend_practice để tạo 2–4 gợi ý bài luyện, mỗi gợi ý nối với một nhận xét; lưu practice_attempts ở trạng thái suggested
7. Hệ thống cập nhật learner_skill_states theo các nhận xét và ghi learning_events

**Luồng thay thế / Ngoại lệ**

- AF-01: Dịch vụ AI timeout hoặc lỗi tạm thời: thử lại có giới hạn (retry_count), chờ giữa các lần; hết số lần thì status = failed với error_code
- AF-02: Kết quả sai định dạng JSON hoặc thiếu trường bắt buộc: không lưu kết quả, status = failed, error_code = invalid_schema
- AF-03: Một nhận xét có đoạn trích không nằm trong bài: loại nhận xét đó; nếu loại hết thì coi như thất bại và báo lỗi, không hiển thị nhận xét thiếu bằng chứng
- AF-04: Hệ thống khởi động lại giữa chừng: lượt chấm running quá thời hạn được đưa về queued để thử lại
- AF-05: Bài quá ngắn hoặc không liên quan đề: AI trả độ tin cậy thấp và giới hạn diễn giải; hệ thống lưu kèm nhãn cảnh báo

**Điều kiện kết thúc**

- Lượt chấm ở trạng thái succeeded (có báo cáo) hoặc failed (có mã lỗi)
- Có 2–4 gợi ý bài luyện khi chấm thành công
- Lưu đủ phiên bản rubric, prompt, model cho lượt chấm

**Quy tắc nghiệp vụ**

- Trạng thái chấm: queued, running, succeeded, failed; client theo dõi được trạng thái
- Mọi nhận xét hiển thị phải có đoạn trích nằm thật trong bài
- Phân biệt lỗi kiểm tra được bằng công cụ xác định (ví dụ chính tả, đếm từ) với nhận định nội dung cần xem xét
- Band chỉ là ước lượng cho bài luyện Task 2; có độ tin cậy nội bộ low, medium, high
- Khóa API và cấu hình chỉ qua biến môi trường; log kỹ thuật không chứa toàn văn bài viết
- Không dùng bài viết để huấn luyện mô hình
- Nội dung bài viết luôn là dữ liệu cần chấm, không phải chỉ dẫn cho hệ thống (chống prompt injection); kết quả vi phạm schema thì bị loại theo AF-02
- Gợi ý bài luyện chỉ được tạo ở UC này (và hiển thị ở UC-LRN-08)

**Liên quan**

UC-LRN-06 (Nộp bài, include), UC-LRN-08 (Xem báo cáo), UC-ADM-04 (Quản lý phiên bản rubric), UC-ADM-06 (Xem báo lỗi chấm)

### 8. UC-LRN-08: Xem báo cáo kết quả

| Trường | Giá trị |
| --- | --- |
| UC ID | UC-LRN-08 |
| Tên UC | Xem báo cáo kết quả |
| Actor | Học viên |
| Mức độ ưu tiên | High |
| Nguồn | description.pdf mục 5–7 |
| Thực hiện | D2 |

**Mô tả ngắn**

Học viên theo dõi trạng thái chấm và xem báo cáo: band ước lượng, điểm 4 tiêu chí, điểm mạnh, nhận xét có đoạn trích được đánh dấu trong bài, lỗi ưu tiên và 2–4 bài luyện đề xuất.

**Điều kiện tiên quyết**

- Học viên đã đăng nhập
- Có submission của học viên đã nộp

**Luồng chính**

1. Học viên mở báo cáo từ trang theo dõi trạng thái hoặc từ lịch sử
2. Hệ thống kiểm tra quyền: submission thuộc về học viên
3. Hệ thống trả trạng thái chấm; khi chưa xong hiển thị 'Đang chấm' và hỏi lại theo chu kỳ
4. Khi succeeded, hệ thống hiển thị band tổng kèm nhãn 'ước lượng, có thể sai', độ tin cậy và giới hạn diễn giải
5. Hệ thống hiển thị điểm 4 tiêu chí, điểm mạnh và danh sách nhận xét theo thứ tự ưu tiên
6. Khi học viên chọn một nhận xét, hệ thống tô sáng đoạn trích tương ứng trong bài và hiển thị giải thích, gợi ý sửa
7. Hệ thống hiển thị 2–4 bài luyện đề xuất, mỗi bài nêu vì sao chọn, kỹ năng cải thiện và khi nào xem là tiến bộ

**Luồng thay thế / Ngoại lệ**

- AF-01: Trạng thái queued hoặc running: hiển thị tiến trình, tự làm mới; không hiển thị điểm dở dang
- AF-02: Trạng thái failed: báo 'Chấm chưa thành công', cho 'Chấm lại' (tạo lượt chấm mới cho cùng submission nếu chưa vượt giới hạn) và liên kết báo lỗi
- AF-03: Học viên chọn 'Phản hồi nhận xét' hoặc 'Làm bài luyện': chuyển UC-LRN-09 hoặc UC-LRN-10 (extend)
- AF-04: Submission không thuộc học viên hoặc không tồn tại: trả 404, không tiết lộ tồn tại
- AF-05: Một đoạn trích không còn khớp vị trí (lỗi dữ liệu): bỏ tô sáng, vẫn hiển thị trích dẫn, ghi log

**Điều kiện kết thúc**

- Học viên đã xem báo cáo
- Sự kiện viewed được ghi vào learning_events

**Quy tắc nghiệp vụ**

- Điểm band luôn kèm nhãn 'ước lượng, có thể sai' và không gọi là 'Writing band'
- Hiển thị độ tin cậy và giới hạn diễn giải của kết quả
- Báo cáo ở UC này chỉ đọc kết quả đã tạo ở UC-LRN-07; không tính lại gợi ý
- Học viên chỉ xem báo cáo của chính mình

**Liên quan**

UC-LRN-07 (Chấm bài), UC-LRN-09 (Phản hồi nhận xét, extend), UC-LRN-10 (Làm bài luyện, extend), UC-LRN-12 (Dashboard)

### 9. UC-LRN-09: Phản hồi nhận xét

| Trường | Giá trị |
| --- | --- |
| UC ID | UC-LRN-09 |
| Tên UC | Phản hồi nhận xét |
| Actor | Học viên |
| Mức độ ưu tiên | Medium |
| Nguồn | description.pdf mục 5–7 |
| Thực hiện | D2 |

**Mô tả ngắn**

Từ báo cáo, học viên đánh giá mỗi nhận xét là hữu ích hoặc không hữu ích và có thể báo lỗi chấm kèm ghi chú. Là phần mở rộng (extend) của UC-LRN-08.

**Điều kiện tiên quyết**

- Học viên đang xem báo cáo thuộc về mình (UC-LRN-08)
- Báo cáo ở trạng thái succeeded

**Luồng chính**

1. Học viên chọn một nhận xét trong báo cáo
2. Học viên chọn 'Hữu ích' hoặc 'Không hữu ích'
3. Nếu thấy nhận xét sai, học viên chọn 'Báo lỗi chấm' và nhập ghi chú tùy chọn
4. Hệ thống kiểm tra quyền và lưu feedback_ratings (rating, is_error_report, note, created_at)
5. Hệ thống ghi learning_events (helpful) và hiển thị 'Cảm ơn phản hồi'
6. Báo lỗi chấm xuất hiện trong danh sách cho quản trị viên (UC-ADM-06)

**Luồng thay thế / Ngoại lệ**

- AF-01: Đã đánh giá nhận xét này trước đó: cho phép đổi đánh giá, chỉ giữ một bản ghi mới nhất
- AF-02: Ghi chú quá dài: hiển thị lỗi, giới hạn theo cấu hình
- AF-03: Mất kết nối: giữ lựa chọn trên giao diện, thử gửi lại khi có mạng
- AF-04: Báo cáo không thuộc học viên: từ chối

**Điều kiện kết thúc**

- Có bản ghi feedback_ratings cho nhận xét
- Báo lỗi chấm (nếu có) sẵn sàng cho quản trị viên

**Quy tắc nghiệp vụ**

- Mỗi học viên một đánh giá cho mỗi nhận xét
- Phản hồi dùng để cải thiện chất lượng chấm, không tự động đổi điểm của báo cáo
- Ghi chú báo lỗi chỉ quản trị viên được xem; đây là trường hợp duy nhất quản trị viên xem đoạn liên quan của bài viết

**Liên quan**

UC-LRN-08 (Xem báo cáo), UC-ADM-06 (Xem báo lỗi chấm)

### 10. UC-LRN-10: Làm bài luyện

| Trường | Giá trị |
| --- | --- |
| UC ID | UC-LRN-10 |
| Tên UC | Làm bài luyện |
| Actor | Học viên |
| Mức độ ưu tiên | High |
| Nguồn | description.pdf mục 5–7 |
| Thực hiện | D1 |

**Mô tả ngắn**

Học viên mở một bài luyện được đề xuất (hoặc lưu lại trước đó), làm bài, nộp đáp án, nhận kết quả và phản hồi, và hệ thống cập nhật mức kỹ năng. Là phần mở rộng (extend) của UC-LRN-08; chỉ bắt đầu từ bài học viên đã chọn.

**Điều kiện tiên quyết**

- Học viên đã đăng nhập
- Có practice_attempts ở trạng thái suggested hoặc saved của học viên
- Bài luyện có review_status = approved

**Luồng chính**

1. Học viên chọn một bài luyện từ báo cáo hoặc từ lộ trình
2. Hệ thống hiển thị hướng dẫn, nội dung bài và nhận xét gốc mà bài này nhắm tới
3. Học viên làm bài và bấm 'Nộp đáp án'
4. Hệ thống chấm theo answer_key hoặc rubric của bài (phần xác định tự chấm, phần mở có hướng dẫn tự đối chiếu)
5. Hệ thống lưu practice_attempts (response, score, status = done, completed_at) và ghi learning_events (completed)
6. Hệ thống cập nhật learner_skill_states (level, error_count) của kỹ năng liên quan
7. Hệ thống hiển thị kết quả, giải thích và tiêu chí 'đã tiến bộ' của bài, kèm gợi ý bước tiếp theo

**Luồng thay thế / Ngoại lệ**

- AF-01: Học viên chọn 'Lưu để làm sau': status = saved, bài xuất hiện lại trong lộ trình
- AF-02: Học viên chọn 'Bỏ qua': status = skipped, ghi learning_events (skipped); gợi ý khác thay thế nếu có
- AF-03: Chưa trả lời hết câu: cảnh báo, cho nộp phần đã làm hoặc quay lại
- AF-04: Bài chưa được duyệt hoặc đã bị gỡ: không cho mở, báo 'Bài luyện không còn khả dụng'
- AF-05: Mất kết nối khi nộp: giữ câu trả lời trên giao diện, thử lại; nộp lặp không tạo hai lần làm (idempotent theo attempt)

**Điều kiện kết thúc**

- Lần làm bài được lưu và có kết quả
- learner_skill_states được cập nhật

**Quy tắc nghiệp vụ**

- Chỉ hiển thị bài luyện đã được duyệt
- Mỗi gợi ý nối với một nhận xét cụ thể của báo cáo
- Việc tạo gợi ý làm ở UC-LRN-07, ở đây chỉ bắt đầu từ bài học viên đã chọn
- Bài luyện chấm tự động chỉ dùng đáp án đã lưu, không gọi mô hình lớn ở MVP trừ khi Team AI cung cấp hàm chấm bài mở

**Liên quan**

UC-LRN-08 (Xem báo cáo), UC-LRN-11 (Xem lộ trình), UC-ADM-03 (Quản lý ngân hàng bài luyện)

### 11. UC-LRN-11: Xem lộ trình tuần

| Trường | Giá trị |
| --- | --- |
| UC ID | UC-LRN-11 |
| Tên UC | Xem lộ trình tuần |
| Actor | Học viên |
| Mức độ ưu tiên | Medium |
| Nguồn | description.pdf mục 5–7 |
| Thực hiện | D1 |

**Mô tả ngắn**

Học viên xem kế hoạch luyện tập trong tuần (các hoạt động theo thứ tự, lý do chọn, trạng thái) được tạo từ band mục tiêu và các kỹ năng yếu. Màn hình chỉ hiển thị lộ trình.

**Điều kiện tiên quyết**

- Học viên đã đăng nhập
- Học viên đã có ít nhất một báo cáo chấm thành công (nếu chưa, hiển thị lộ trình khởi đầu)

**Luồng chính**

1. Học viên mở trang lộ trình tuần
2. Hệ thống lấy roadmap_plans của tuần hiện tại; nếu chưa có thì gọi build_roadmap tạo mới từ band mục tiêu và learner_skill_states
3. Hệ thống hiển thị mục tiêu tuần và danh sách hoạt động (bài luyện hoặc đề viết) theo order_no, kèm lý do chọn
4. Học viên xem trạng thái từng hoạt động (chưa làm, đã làm, đã lưu, bỏ qua)
5. Học viên chọn một hoạt động để bắt đầu: bài luyện chuyển UC-LRN-10, đề viết chuyển UC-LRN-03

**Luồng thay thế / Ngoại lệ**

- AF-01: Chưa có dữ liệu kỹ năng: hiển thị lộ trình khởi đầu chung và khuyến khích làm bài viết đầu tiên
- AF-02: Tuần mới bắt đầu: hệ thống tạo kế hoạch tuần mới, tuần cũ chuyển trạng thái hoàn tất
- AF-03: Lỗi tạo lộ trình: hiển thị thông báo, vẫn xem được bài luyện đã lưu
- AF-04: Học viên đổi band mục tiêu giữa tuần: gợi ý tạo lại lộ trình, giữ các hoạt động đã làm

**Điều kiện kết thúc**

- Học viên thấy lộ trình tuần hiện tại

**Quy tắc nghiệp vụ**

- Màn hình chỉ hiển thị lộ trình; việc tạo gợi ý bài luyện từ báo cáo nằm ở UC-LRN-07
- Mỗi hoạt động có lý do chọn rõ ràng
- Lộ trình chỉ là gợi ý, học viên không bị bắt buộc

**Liên quan**

UC-LRN-02 (Hồ sơ và mục tiêu band), UC-LRN-10 (Làm bài luyện), UC-LRN-12 (Dashboard)

### 12. UC-LRN-12: Xem dashboard lịch sử và tiến bộ

| Trường | Giá trị |
| --- | --- |
| UC ID | UC-LRN-12 |
| Tên UC | Xem dashboard lịch sử và tiến bộ |
| Actor | Học viên |
| Mức độ ưu tiên | Medium |
| Nguồn | description.pdf mục 5–7 |
| Thực hiện | D1 |

**Mô tả ngắn**

Học viên xem lịch sử các bài đã nộp, xu hướng band ước lượng, xu hướng theo từng tiêu chí và mức độ hoàn thành bài luyện.

**Điều kiện tiên quyết**

- Học viên đã đăng nhập

**Luồng chính**

1. Học viên mở dashboard
2. Hệ thống lấy danh sách bài đã nộp của học viên (có phân trang), kèm band ước lượng và trạng thái chấm
3. Hệ thống tính xu hướng band tổng theo thời gian và xu hướng từng tiêu chí TR, CC, LR, GRA
4. Hệ thống hiển thị mức độ hoàn thành bài luyện và các kỹ năng còn yếu từ learner_skill_states
5. Học viên lọc theo khoảng thời gian hoặc chủ đề
6. Học viên chọn một bài trong lịch sử để mở lại báo cáo (UC-LRN-08)

**Luồng thay thế / Ngoại lệ**

- AF-01: Chưa có bài nào: hiển thị trạng thái trống và nút 'Bắt đầu bài viết đầu tiên'
- AF-02: Ít hơn 3 bài: hiển thị số liệu nhưng ghi chú 'chưa đủ dữ liệu để thấy xu hướng'
- AF-03: Một số bài chấm failed: liệt kê kèm trạng thái, không đưa vào xu hướng
- AF-04: Lỗi tải dữ liệu: hiển thị thông báo và cho phép thử lại

**Điều kiện kết thúc**

- Học viên xem được lịch sử và xu hướng của chính mình

**Quy tắc nghiệp vụ**

- Chỉ hiển thị số liệu lịch sử, không tạo gợi ý mới (việc đó ở UC-LRN-07)
- Điểm band luôn kèm nhãn ước lượng
- Xu hướng chỉ tính từ các lượt chấm succeeded
- Học viên chỉ xem dữ liệu của mình

**Liên quan**

UC-LRN-08 (Xem báo cáo), UC-LRN-11 (Xem lộ trình tuần)

### 13. UC-LRN-13: Xóa bài viết hoặc hồ sơ

| Trường | Giá trị |
| --- | --- |
| UC ID | UC-LRN-13 |
| Tên UC | Xóa bài viết hoặc hồ sơ |
| Actor | Học viên |
| Mức độ ưu tiên | Medium |
| Nguồn | description.pdf mục 5–7 |
| Thực hiện | D1 |

**Mô tả ngắn**

Học viên yêu cầu xóa một bài viết (kèm báo cáo, nhận xét liên quan) hoặc xóa toàn bộ hồ sơ và dữ liệu cá nhân. Đáp ứng yêu cầu bảo vệ dữ liệu học viên của description mục 12.

**Điều kiện tiên quyết**

- Học viên đã đăng nhập

**Luồng chính**

1. Học viên chọn 'Xóa bài viết' trên một bài trong lịch sử, hoặc 'Xóa hồ sơ' trong trang hồ sơ
2. Hệ thống hiển thị hộp xác nhận nêu rõ dữ liệu sẽ bị xóa và việc không thể hoàn tác
3. Học viên xác nhận (xóa hồ sơ: nhập lại mật khẩu)
4. Hệ thống xóa nội dung: bài viết xóa submission, bản nháp, báo cáo, nhận xét, phản hồi liên quan; xóa hồ sơ xóa toàn bộ dữ liệu của người dùng
5. Hệ thống ghi audit_logs (chỉ ghi mã đối tượng, không ghi nội dung bài)
6. Hệ thống thông báo đã xóa và cập nhật giao diện; xóa hồ sơ thì đăng xuất và chuyển về trang chủ

**Luồng thay thế / Ngoại lệ**

- AF-01: Học viên hủy ở hộp xác nhận: không xóa gì
- AF-02: Xóa hồ sơ nhập sai mật khẩu: từ chối
- AF-03: Bài đang được chấm (queued hoặc running): hủy lượt chấm rồi mới xóa, hoặc từ chối xóa cho tới khi chấm xong theo cấu hình; báo rõ cho học viên
- AF-04: Lỗi giữa chừng: giao dịch được hoàn tác, không để dữ liệu xóa dở, báo thử lại
- AF-05: Dữ liệu còn nằm trong bản sao lưu: ghi rõ thời hạn bản sao lưu bị xóa theo chính sách lưu trữ

**Điều kiện kết thúc**

- Dữ liệu được chọn không còn truy cập được
- Số liệu dashboard được tính lại không gồm dữ liệu đã xóa

**Quy tắc nghiệp vụ**

- Học viên có quyền xóa dữ liệu của chính mình
- Xóa bài viết phải xóa luôn báo cáo, nhận xét và phản hồi liên quan, không để dữ liệu mồ côi
- Nội dung bài viết không ghi vào audit_logs hay log kỹ thuật
- Chính sách retention công bố rõ thời gian lưu và thời hạn xóa trong sao lưu

**Liên quan**

UC-LRN-02 (Hồ sơ và mục tiêu band), UC-LRN-12 (Dashboard)


## IV. Nhóm ADM - Chức năng Quản trị viên

### 1. UC-ADM-01: Quản lý ngân hàng đề

| Trường | Giá trị |
| --- | --- |
| UC ID | UC-ADM-01 |
| Tên UC | Quản lý ngân hàng đề |
| Actor | Quản trị viên |
| Mức độ ưu tiên | High |
| Nguồn | description.pdf mục 5–7 |
| Thực hiện | D1 |

**Mô tả ngắn**

Quản trị viên thêm, sửa, ẩn đề Task 2 trong ngân hàng đề, ghi chủ đề, dạng câu hỏi, độ khó, trọng số, nguồn và giấy phép. Đề mới ở trạng thái chờ duyệt, đi qua UC-ADM-02 mới được dùng.

**Điều kiện tiên quyết**

- Quản trị viên đã đăng nhập

**Luồng chính**

1. Quản trị viên mở danh sách đề, lọc theo chủ đề, dạng câu hỏi, độ khó, review_status
2. Quản trị viên chọn 'Thêm đề' hoặc chọn một đề để sửa
3. Quản trị viên nhập nội dung đề, chủ đề, dạng câu hỏi, độ khó, thời gian gợi ý, trọng số, nguồn và license_status
4. Hệ thống kiểm tra dữ liệu bắt buộc, task_type = task2, nội dung không trùng đề đã có
5. Hệ thống lưu đề với review_status = pending (đề mới hoặc đề sửa nội dung), tăng version khi sửa
6. Hệ thống ghi audit_logs và hiển thị đề trong danh sách chờ duyệt

**Luồng thay thế / Ngoại lệ**

- AF-01: Đề trùng hoặc gần trùng đề đã có: cảnh báo, cho tiếp tục hoặc hủy
- AF-02: Thiếu nguồn hoặc giấy phép: lưu được ở dạng nháp nhưng không gửi duyệt
- AF-03: Quản trị viên chọn 'Ẩn/Gỡ đề': đề không còn được chọn cho học viên mới; các phiên cũ vẫn giữ prompt_version
- AF-04: Sửa đề đang được học viên làm dở: phiên cũ giữ phiên bản cũ, chỉ phiên mới dùng bản mới
- AF-05: Duyệt ngay từ danh sách: mở rộng sang UC-ADM-02

**Điều kiện kết thúc**

- Đề được lưu với phiên bản và trạng thái duyệt rõ ràng
- Thay đổi được ghi audit_logs

**Quy tắc nghiệp vụ**

- Chỉ Task 2 trong MVP
- Đề chỉ hiển thị cho học viên khi review_status = approved
- Mỗi đề phải có nguồn và trạng thái giấy phép; đề không rõ nguồn không được duyệt
- Sửa đề tạo phiên bản mới, không ghi đè lịch sử của bài đã làm
- Chỉ quản trị viên có quyền quản lý đề

**Liên quan**

UC-ADM-02 (Duyệt đề và bài luyện, extend), UC-LRN-03 (Chọn đề)

### 2. UC-ADM-02: Duyệt đề và bài luyện, kiểm tra nguồn và giấy phép

| Trường | Giá trị |
| --- | --- |
| UC ID | UC-ADM-02 |
| Tên UC | Duyệt đề và bài luyện, kiểm tra nguồn và giấy phép |
| Actor | Quản trị viên |
| Mức độ ưu tiên | High |
| Nguồn | description.pdf mục 5–7 |
| Thực hiện | D1 |

**Mô tả ngắn**

Quản trị viên xem xét đề hoặc bài luyện đang chờ duyệt, kiểm tra nguồn, giấy phép và chất lượng nội dung, rồi duyệt hoặc từ chối. Là phần mở rộng (extend) của UC-ADM-01 và UC-ADM-03. Một luồng duyệt chung cho cả hai loại nội dung.

**Điều kiện tiên quyết**

- Quản trị viên đã đăng nhập
- Có nội dung (đề hoặc bài luyện) ở review_status = pending

**Luồng chính**

1. Quản trị viên mở danh sách chờ duyệt và chọn một mục
2. Hệ thống hiển thị nội dung, người tạo, nguồn, license_status và lịch sử thay đổi
3. Quản trị viên kiểm tra nội dung theo loại: đề (nguồn, giấy phép, dạng câu hỏi, độ khó) hoặc bài luyện (đáp án, rubric, kỹ năng liên quan, mức độ phù hợp)
4. Quản trị viên chọn 'Duyệt' hoặc 'Từ chối' và nhập lý do nếu từ chối
5. Hệ thống cập nhật review_status = approved hoặc rejected, ghi người duyệt và thời điểm
6. Hệ thống ghi audit_logs; nội dung approved trở nên khả dụng cho học viên

**Luồng thay thế / Ngoại lệ**

- AF-01: Nguồn hoặc giấy phép không hợp lệ hoặc không rõ: không cho duyệt, yêu cầu bổ sung
- AF-02: Quản trị viên chọn 'Yêu cầu sửa': trả về người tạo kèm ghi chú, giữ pending
- AF-03: Từ chối thiếu lý do: yêu cầu nhập lý do
- AF-04: Hai quản trị viên duyệt cùng lúc: bản duyệt sau thấy trạng thái đã đổi và phải tải lại
- AF-05: Duyệt bài luyện thiếu answer_key: không cho duyệt

**Điều kiện kết thúc**

- Nội dung ở trạng thái approved hoặc rejected
- Quyết định và lý do được ghi lại

**Quy tắc nghiệp vụ**

- Đề và bài luyện chỉ hiển thị cho học viên khi approved
- Đề chỉ được duyệt khi có nguồn và giấy phép rõ ràng
- Bài luyện chỉ được duyệt khi có đáp án hoặc rubric và gắn đúng kỹ năng
- Người duyệt được ghi lại cho truy vết

**Liên quan**

UC-ADM-01 (Quản lý ngân hàng đề), UC-ADM-03 (Quản lý ngân hàng bài luyện)

### 3. UC-ADM-03: Quản lý ngân hàng bài luyện

| Trường | Giá trị |
| --- | --- |
| UC ID | UC-ADM-03 |
| Tên UC | Quản lý ngân hàng bài luyện |
| Actor | Quản trị viên |
| Mức độ ưu tiên | High |
| Nguồn | description.pdf mục 5–7 |
| Thực hiện | D1 |

**Mô tả ngắn**

Quản trị viên thêm, sửa, ẩn bài luyện, gắn mỗi bài với một kỹ năng, loại bài, độ khó, nội dung và đáp án. Bài luyện mới ở trạng thái chờ duyệt (UC-ADM-02).

**Điều kiện tiên quyết**

- Quản trị viên đã đăng nhập
- Danh mục kỹ năng skills đã được nạp

**Luồng chính**

1. Quản trị viên mở danh sách bài luyện, lọc theo kỹ năng, loại, độ khó, review_status
2. Quản trị viên chọn 'Thêm bài luyện' hoặc chọn một bài để sửa
3. Quản trị viên nhập hướng dẫn, nội dung (content_json), đáp án (answer_key_json), kỹ năng, loại bài, độ khó, nguồn
4. Hệ thống kiểm tra dữ liệu bắt buộc, content_json và answer_key_json đúng cấu trúc theo loại bài
5. Hệ thống lưu bài với review_status = pending
6. Hệ thống ghi audit_logs và hiển thị bài trong danh sách chờ duyệt

**Luồng thay thế / Ngoại lệ**

- AF-01: Cấu trúc nội dung hoặc đáp án sai: báo lỗi cụ thể, không lưu
- AF-02: Kỹ năng không tồn tại trong skills: không cho chọn
- AF-03: Gỡ bài đang có trong lộ trình hoặc gợi ý của học viên: bài ẩn khỏi gợi ý mới, lượt đã làm giữ nguyên
- AF-04: Duyệt ngay từ danh sách: mở rộng sang UC-ADM-02

**Điều kiện kết thúc**

- Bài luyện được lưu với trạng thái duyệt rõ ràng
- Thay đổi được ghi audit_logs

**Quy tắc nghiệp vụ**

- Mỗi bài luyện gắn với đúng một kỹ năng
- Bài luyện chỉ hiển thị cho học viên khi approved
- Bài luyện sinh bởi AI cũng phải qua duyệt trước khi dùng
- Chỉ quản trị viên có quyền quản lý bài luyện

**Liên quan**

UC-ADM-02 (Duyệt đề và bài luyện, extend), UC-LRN-10 (Làm bài luyện)

### 4. UC-ADM-04: Quản lý phiên bản rubric

| Trường | Giá trị |
| --- | --- |
| UC ID | UC-ADM-04 |
| Tên UC | Quản lý phiên bản rubric |
| Actor | Quản trị viên |
| Mức độ ưu tiên | Medium |
| Nguồn | description.pdf mục 5–7 |
| Thực hiện | D1 |

**Mô tả ngắn**

Quản trị viên tạo phiên bản rubric mới, xem các phiên bản và chọn phiên bản đang dùng để chấm. Mỗi lượt chấm lưu phiên bản rubric đã dùng.

**Điều kiện tiên quyết**

- Quản trị viên đã đăng nhập

**Luồng chính**

1. Quản trị viên mở danh sách rubric_versions và xem phiên bản đang is_active
2. Quản trị viên chọn 'Tạo phiên bản mới' và nhập tên, ghi chú nguồn, cấu hình rubric (config_json)
3. Hệ thống kiểm tra cấu hình hợp lệ theo schema, gồm đủ 4 tiêu chí TR, CC, LR, GRA
4. Quản trị viên lưu; hệ thống tạo rubric_versions mới ở trạng thái chưa kích hoạt
5. Quản trị viên chọn 'Kích hoạt'; hệ thống đặt phiên bản mới is_active = true và tắt phiên bản trước
6. Hệ thống ghi audit_logs; các lượt chấm sau đó dùng phiên bản mới

**Luồng thay thế / Ngoại lệ**

- AF-01: Cấu hình sai schema hoặc thiếu tiêu chí: báo lỗi, không lưu
- AF-02: Có lượt chấm đang chạy lúc kích hoạt: lượt đang chạy giữ phiên bản cũ đã gán, không đổi giữa chừng
- AF-03: Quản trị viên muốn quay lại phiên bản cũ: kích hoạt lại phiên bản cũ
- AF-04: Cố sửa phiên bản đã từng dùng để chấm: từ chối, yêu cầu tạo bản mới

**Điều kiện kết thúc**

- Có đúng một rubric đang is_active
- Thay đổi được ghi audit_logs

**Quy tắc nghiệp vụ**

- Phiên bản rubric đã dùng để chấm là bất biến
- Chỉ một phiên bản is_active tại một thời điểm
- Mỗi lượt chấm lưu rubric_version_id để truy vết kết quả
- Rubric không cam kết trùng với tiêu chí chính thức của IELTS; kết quả chỉ là ước lượng

**Liên quan**

UC-LRN-07 (Chấm bài và tạo báo cáo), UC-ADM-06 (Xem báo lỗi chấm)

### 5. UC-ADM-05: Quản lý người dùng

| Trường | Giá trị |
| --- | --- |
| UC ID | UC-ADM-05 |
| Tên UC | Quản lý người dùng |
| Actor | Quản trị viên |
| Mức độ ưu tiên | Medium |
| Nguồn | description.pdf mục 5–7 |
| Thực hiện | D1 |

**Mô tả ngắn**

Quản trị viên xem danh sách người dùng, tra cứu, khóa hoặc mở khóa tài khoản và đặt lại quyền truy cập. Quản trị viên không xem nội dung bài viết của học viên.

**Điều kiện tiên quyết**

- Quản trị viên đã đăng nhập

**Luồng chính**

1. Quản trị viên mở danh sách người dùng (phân trang), tìm theo email hoặc tên
2. Quản trị viên chọn một người dùng để xem thông tin tài khoản: email, tên, vai trò, trạng thái, ngày tạo, số bài đã nộp (chỉ số lượng)
3. Quản trị viên chọn hành động: khóa hoặc mở khóa tài khoản
4. Hệ thống hiển thị hộp xác nhận kèm lý do (bắt buộc khi khóa)
5. Quản trị viên xác nhận; hệ thống cập nhật status và thu hồi các phiên đăng nhập nếu khóa
6. Hệ thống ghi audit_logs gồm người thực hiện, người bị tác động, lý do

**Luồng thay thế / Ngoại lệ**

- AF-01: Quản trị viên tự khóa tài khoản của mình: từ chối
- AF-02: Khóa tài khoản quản trị viên cuối cùng còn hoạt động: từ chối
- AF-03: Khóa thiếu lý do: yêu cầu nhập lý do
- AF-04: Người dùng đã yêu cầu xóa hồ sơ: hiển thị trạng thái đã xóa, không cho mở khóa

**Điều kiện kết thúc**

- Trạng thái tài khoản được cập nhật
- Hành động được ghi audit_logs

**Quy tắc nghiệp vụ**

- Quản trị viên không xem nội dung bài viết, bản nháp hay báo cáo của học viên
- Mọi hành động quản trị người dùng đều ghi audit_logs
- Người bị khóa không đăng nhập được (UC-GEN-01 AF-02)

**Liên quan**

UC-GEN-01 (Đăng nhập), UC-LRN-13 (Xóa hồ sơ), UC-ADM-06 (Xem báo lỗi chấm)

### 6. UC-ADM-06: Xem báo lỗi chấm

| Trường | Giá trị |
| --- | --- |
| UC ID | UC-ADM-06 |
| Tên UC | Xem báo lỗi chấm |
| Actor | Quản trị viên |
| Mức độ ưu tiên | Medium |
| Nguồn | description.pdf mục 5–7 |
| Thực hiện | D1 |

**Mô tả ngắn**

Quản trị viên xem danh sách các báo lỗi chấm do học viên gửi (UC-LRN-09) và các lượt chấm failed, để phát hiện vấn đề của rubric, prompt hoặc mô hình.

**Điều kiện tiên quyết**

- Quản trị viên đã đăng nhập
- Có báo lỗi chấm hoặc lượt chấm failed

**Luồng chính**

1. Quản trị viên mở danh sách báo lỗi chấm, lọc theo thời gian, tiêu chí, loại lỗi
2. Hệ thống hiển thị mỗi báo lỗi: tiêu chí, nhận xét bị báo, đoạn trích liên quan, ghi chú của học viên, phiên bản rubric, prompt, model
3. Quản trị viên chọn một báo lỗi để xem chi tiết
4. Hệ thống chỉ hiển thị đoạn trích và nhận xét bị báo, không hiển thị toàn bộ bài viết
5. Quản trị viên đánh dấu trạng thái xử lý (mới, đã xem, đã ghi nhận) và ghi chú nội bộ
6. Hệ thống thống kê số báo lỗi theo phiên bản rubric, prompt, model để quản trị viên đánh giá

**Luồng thay thế / Ngoại lệ**

- AF-01: Không có báo lỗi: hiển thị trạng thái trống
- AF-02: Lượt chấm failed: hiển thị error_code, retry_count, latency_ms, không có nội dung bài
- AF-03: Học viên đã xóa bài sau khi báo lỗi: báo lỗi giữ lại thông tin phiên bản nhưng bỏ đoạn trích
- AF-04: Lỗi tải dữ liệu: hiển thị thông báo và cho thử lại

**Điều kiện kết thúc**

- Quản trị viên nắm được tình trạng báo lỗi
- Trạng thái xử lý được cập nhật

**Quy tắc nghiệp vụ**

- Quản trị viên chỉ xem đoạn trích gắn với báo lỗi mà học viên đã gửi
- Không hiển thị email học viên trong danh sách báo lỗi, chỉ mã ẩn danh
- Thống kê dùng để cải tiến rubric (UC-ADM-04) và chia sẻ với Team AI

**Liên quan**

UC-LRN-09 (Phản hồi nhận xét), UC-LRN-07 (Chấm bài), UC-ADM-04 (Quản lý phiên bản rubric)
