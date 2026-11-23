# Activity Diagram – Ghi chú

## 1. Ký hiệu đang dùng trong sơ đồ

| Ký hiệu                 | Ý nghĩa                                                                    |
| ------------------------- | ---------------------------------------------------------------------------- |
| Chấm đen                | Nút bắt đầu (mỗi sơ đồ đúng một)                                  |
| Chấm đen có vòng      | Nút kết thúc (mỗi sơ đồ đúng một)                                  |
| Hình bo tròn            | Một hoạt động                                                            |
| Hình thoi có chữ       | Quyết định; nhánh ghi Đúng/Sai hoặc tên lựa chọn                   |
| Hình thoi không chữ    | Nút gộp: nhiều luồng dồn lại, hoặc gom các nhánh báo lỗi          |
| Thanh đen ngang          | Fork (tách việc chạy song song) và join (chờ mọi nhánh xong)          |
| Ô vàng ngoài làn bơi | "Thực hiện UC-xxx": chuyển sang use case khác                            |
| Làn bơi                 | Chia theo vai trò (Học viên, Quản trị viên, Người dùng, Hệ thống) |

Các sơ đồ dùng fork/join ở những chỗ có hai việc độc lập: ghi lịch sử đề song song với hiển thị đề (LRN-03), tạo lượt chấm song song với chuyển màn hình (LRN-06), gợi ý bài luyện song song với cập nhật kỹ năng (LRN-07), lưu lần làm song song với cập nhật kỹ năng (LRN-10), ghi log song song với tính lại dashboard (LRN-13).

## 2. Quy ước vẽ

1. **Một nút bắt đầu, một nút kết thúc** mỗi sơ đồ.
2. **Báo lỗi gom vào một hình thoi:** các ô báo lỗi cùng chỉ vào một hình thoi gộp, từ đó một mũi tên rẽ vòng lại ô nhập.
3. **Chuyển sang UC khác** (include, extend hoặc UC kế tiếp): mũi tên đi ra ngoài làn bơi, trỏ vào ô vàng "Thực hiện UC-xxx" đặt ngoài các làn bơi (không có làn riêng); không vẽ lại luồng của UC đó.
4. **Mỗi mũi tên có điểm đi ra và đi vào riêng.** Hình thoi gộp nào có nhiều mũi tên đổ vào thì được làm rộng ra để đủ chỗ.
5. **Không dùng chung đoạn** giữa hai mũi tên; hạn chế cắt nhau.
6. **Tối đa 5 luồng thay thế/ngoại lệ** mỗi UC (cái nào quan trọng hoặc dễ gặp nhất).

## 3. Danh sách sơ đồ đã vẽ (14)

| Trang     | Use case                               | Làn bơi                      | Ghi chú                                                                 |
| --------- | -------------------------------------- | ------------------------------ | ------------------------------------------------------------------------ |
| AD-GEN-01 | Đăng nhập                           | Người dùng, Hệ thống      | Email và Google; chưa có tài khoản thì sang LRN-01 |
| AD-LRN-01 | Đăng ký tài khoản                 | Học viên, Hệ thống         | Email và Google; liên kết khi email trùng; xong thì sang LRN-02     |
| AD-LRN-03 | Chọn đề và bắt đầu phiên viết | Học viên, Hệ thống         | Có fork/join; sang LRN-04 hoặc LRN-05                                  |
| AD-LRN-04 | Viết bài                             | Học viên, Hệ thống         | Lỗi lưu, xung đột hai thiết bị; sang LRN-05, LRN-06 |
| AD-LRN-05 | Khôi phục bản nháp                 | Học viên, Hệ thống         | Sang LRN-03, LRN-04, LRN-06                                              |
| AD-LRN-06 | Nộp bài                              | Học viên, Hệ thống         | Chống nộp trùng; có fork/join; sang LRN-04, LRN-07 (include), LRN-08 |
| AD-LRN-07 | Chấm bài và tạo báo cáo          | Hệ thống, Dịch vụ chấm AI | Thử lại, kiểm tra schema, kiểm tra đoạn trích; có fork/join |
| AD-LRN-08 | Xem báo cáo kết quả                | Học viên, Hệ thống         | Sang LRN-09, LRN-10 (extend) |
| AD-LRN-10 | Làm bài luyện                       | Học viên, Hệ thống         | Có fork/join |
| AD-LRN-13 | Xóa bài viết hoặc hồ sơ          | Học viên, Hệ thống         | Có fork/join |
| AD-ADM-01 | Quản lý ngân hàng đề             | Quản trị viên, Hệ thống   | Sang ADM-02 (extend)                                                     |
| AD-ADM-02 | Duyệt đề và bài luyện            | Quản trị viên, Hệ thống   | Duyệt, từ chối, yêu cầu sửa                                        |
| AD-ADM-04 | Quản lý phiên bản rubric           | Quản trị viên, Hệ thống   | Tạo, kích hoạt, từ chối sửa bản đã dùng                        |
| AD-ADM-05 | Quản lý người dùng                | Quản trị viên, Hệ thống   | Khóa, mở khóa                                                         |

Trang AD-LRN-07 có hai làn "Hệ thống" và "Dịch vụ chấm AI (Team AI)". Làn thứ hai chỉ là thành phần của hệ thống, không phải actor riêng như đã chốt ở sơ đồ use case.

## 4. Use case chưa vẽ

| UC                                          | Lý do                                                               |
| ------------------------------------------- | -------------------------------------------------------------------- |
| UC-GEN-02 Đăng xuất                      | 5 bước tuyến tính, gần như không rẽ nhánh                   |
| UC-LRN-02 Hồ sơ và mục tiêu band       | Chủ yếu xem và sửa thông tin, ít logic                         |
| UC-LRN-09 Phản hồi nhận xét             | Rất nhỏ; đã có ô "Thực hiện UC-LRN-09" trong sơ đồ LRN-08 |
| UC-LRN-11 Xem lộ trình tuần              | Chỉ hiển thị                                                      |
| UC-LRN-12 Xem dashboard                     | Chỉ hiển thị                                                      |
| UC-ADM-03 Quản lý ngân hàng bài luyện | Cùng mẫu với ADM-01                                               |
| UC-ADM-06 Xem báo lỗi chấm               | Luồng tuyến tính, chỉ xem                                        |
