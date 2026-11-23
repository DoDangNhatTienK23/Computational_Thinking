# BandCraft — IELTS Writing Coach

Ứng dụng tự học IELTS Writing Task 2.
Người học chọn đề, viết bài, đọc phản hồi cơ bản, luyện điểm yếu và tự sửa bài.

Đăng ký bằng tên hiển thị, email, mật khẩu và đồng ý chính sách dữ liệu;
đăng nhập bằng email/mật khẩu hoặc Google. Tài khoản và session lưu trong PostgreSQL; dữ liệu học tập được lưu
riêng theo user id trên trình duyệt, chưa đồng bộ giữa các thiết bị.
Kiểm tra tự động không chấm band; các điểm band có sẵn là dữ liệu mẫu.

## Chạy local

Yêu cầu Node.js >= 20.19, npm và Docker Desktop đang chạy (hoặc PostgreSQL riêng).

```sh
npm ci
cp .env.example .env.local
# Điền password database và secret trong .env.local trước khi chạy tiếp.
npm run db:up
npm run db:migrate
npm run dev
```

`npm run dev` có thể chậm ở lần mở trang đầu vì phải biên dịch. Để thử bản production đã biên dịch với cấu hình `output: standalone`, dừng server dev bằng Ctrl+C rồi chạy trong PowerShell:

```powershell
npm run build
New-Item -ItemType Directory -Path .next/standalone/.next/static -Force | Out-Null
Copy-Item .next/static/* .next/standalone/.next/static -Recurse -Force
$env:HOSTNAME = '127.0.0.1'
node --env-file=.env.local .next/standalone/server.js
```

Luôn mở đúng URL trong `BETTER_AUTH_URL`. Khi sửa code, dùng lại `npm run dev`; bản production cần build lại để nhận thay đổi.

## Setup Docker (PostgreSQL local)

Project dùng `compose.yaml` để chạy PostgreSQL 17 trong container — **không cần cài PostgreSQL trực tiếp trên máy**.

### Yêu cầu

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Windows/macOS) hoặc Docker Engine (Linux) đang chạy.

### Cấu hình biến môi trường

Sao chép file mẫu và điền các giá trị còn thiếu:

```sh
cp .env.example .env.local
```

Mở `.env.local` và chỉnh các dòng sau:

| Biến | Mô tả |
|------|--------|
| `POSTGRES_PASSWORD` | Mật khẩu cho database — đặt chuỗi ngẫu nhiên dài |
| `DATABASE_URL` | Phải chứa **cùng** password vừa đặt ở trên |
| `BETTER_AUTH_SECRET` | Secret để ký session — tạo bằng lệnh dưới |
| `BETTER_AUTH_URL` | Origin chạy ứng dụng, mặc định `http://127.0.0.1:3000` |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | (Tuỳ chọn) Đăng nhập Google OAuth |

Tạo `BETTER_AUTH_SECRET`:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### Khởi động container

```sh
# Khởi động PostgreSQL ở chế độ nền
npm run db:up

# Chạy migration (tạo bảng auth)
npm run db:migrate
```

Lệnh `db:up` tương đương:

```sh
docker compose --env-file .env.local up -d database
```

Container expose PostgreSQL tại `127.0.0.1:15432` (cổng 5432 bên trong container).

### Kiểm tra trạng thái

```sh
docker compose ps
docker compose logs database
```

### Dừng / xoá container

```sh
# Dừng container (giữ nguyên dữ liệu)
docker compose down

# Dừng và xoá cả volume (mất toàn bộ dữ liệu DB)
docker compose down -v
```


## Google OAuth

Điền cả `GOOGLE_CLIENT_ID` và `GOOGLE_CLIENT_SECRET` trong `.env.local`, dùng OAuth client loại Web application. Trong Google Cloud, Authorized redirect URI phải khớp chính xác với `BETTER_AUTH_URL` cộng `/api/auth/callback/google`. Ví dụ với `BETTER_AUTH_URL=http://localhost:3000`, nhập `http://localhost:3000/api/auth/callback/google`. Google yêu cầu khớp cả giao thức, host, cổng và đường dẫn ([hướng dẫn Google](https://developers.google.com/identity/protocols/oauth2/web-server)). Khởi động lại `npm run dev` sau khi đổi biến môi trường.

Nút **Tiếp tục với Google** ở cả hai trang đăng nhập/đăng ký dùng chung một luồng. Người dùng xác nhận chính sách trước khi cho phép tạo tài khoản mới. Tài khoản mới vào thiết lập hồ sơ; tài khoản đã đăng ký tiếp tục đến trang yêu cầu. Trang auth tự chuyển về origin trong `BETTER_AUTH_URL`, tránh trộn `localhost` và `127.0.0.1`.

Email đã đăng ký mật khẩu cần đăng nhập bằng mật khẩu, mở Cài đặt rồi chọn **Liên kết tài khoản Google**. Chỉ Google có cùng email được liên kết; trạng thái **Google đã liên kết** được đọc từ API tài khoản. Ứng dụng không tự gộp tài khoản. Hủy cấp quyền, hết hạn phiên hoặc chưa liên kết có thông báo riêng; lỗi OAuth không hiển thị token hay secret.

Các test callback dùng danh tính Google giả lập ở ranh giới nhà cung cấp, chạy thật state/cookie/session và logic Better Auth. Đăng nhập bằng tài khoản Google thật vẫn cần kiểm tra với cấu hình Google Cloud và xác nhận của người dùng.

## Cấu trúc

```text
src/
├── app/                         # Next.js routes, pages và layout
│   └── api/evaluations/route.ts  # Validate request, gọi evaluator
├── auth/                        # Better Auth server/client/config
├── components/                  # UI và React adapter cho learning state
├── domain/
│   ├── models.ts                # Types, schemas và các hàm mô hình hiện có
│   └── learning.ts              # Typed actions, invariants và queries
├── services/
│   ├── learning-state.ts        # Apply action + chính sách lưu trữ
│   ├── evaluator.ts             # Evaluator interface + basic implementation
│   └── http-evaluator.ts        # Browser HTTP adapter, validate response
├── repositories/
│   └── learning-repository.ts   # Storage interface + localStorage adapter
└── data/                        # Đề, bài luyện và dữ liệu mẫu
scripts/migrate-auth.ts          # Schema migration từ config Better Auth
compose.yaml                     # PostgreSQL local
```

## UI theo đặc tả dự án

- Hồ sơ có email chỉ đọc, tên, band 4.0–9.0, ngày thi, ngôn ngữ Việt/Anh và tùy chọn ẩn danh tính trên thanh điều hướng.
- Phòng viết hỏi tiếp tục bản nháp khi mở lại, hiện giờ lưu, tự mở xác nhận khi hết giờ và cho thử lại nếu kiểm tra lỗi. Bỏ phiên hoặc mở đề mới giữ bản nháp cũ trong danh sách khôi phục. Khi hai tab cùng sửa bản nháp, tab có xung đột giữ nội dung trong bộ nhớ và yêu cầu xuất bản sao trước khi tải lại.
- Báo cáo tách Hữu ích, Không hữu ích và ghi chú báo lỗi; bài luyện có Lưu để làm sau và Bỏ qua. Những phản hồi này chỉ được lưu trên trình duyệt, chưa gửi quản trị viên.
- Lộ trình lưu kế hoạch theo tuần, có trạng thái hoạt động và cập nhật khi đổi mục tiêu. Lịch sử có lọc ngày/chủ đề và phân trang; biểu đồ ưu tiên bài cá nhân đã có điểm, dữ liệu mẫu luôn có nhãn riêng.
- Bài luyện có ba mức Nền tảng / Phát triển / Nâng cao, mỗi mức có trọng tâm, ví dụ và bài chuyển giao riêng (`src/data/lessons.ts`). Mức được chọn theo thứ tự: `level` do evaluator gắn cho từng nhận xét → điểm tiêu chí của bài → một band dưới mục tiêu khi chưa có đánh giá (`src/domain/level.ts`). Màn luyện tập ghi rõ mức lấy từ nguồn nào.
- `/prototype/admin` gồm sáu màn quản trị với dữ liệu giả lập: ngân hàng đề, duyệt nội dung, bài luyện, rubric, người dùng và báo lỗi. Mọi thay đổi trong màn này chỉ ở bộ nhớ trang và mất khi tải lại; không truy cập tài khoản hoặc bài viết thật.

Chưa có dịch vụ chấm AI/hàng đợi nền, đồng bộ nhiều thiết bị, phân quyền và API quản trị thật, xóa tài khoản thật hoặc dữ liệu phân loại độ khó cho thư viện học viên. Tên đề, bài luyện và nội dung phản hồi được giữ nguyên ngôn ngữ biên soạn; các điều khiển chính có Việt/Anh. Không gán điểm band, độ tin cậy hay mức thành thạo giả cho kết quả kiểm tra cơ bản.

Chạy kiểm tra bằng `npm test`, `npm run typecheck` và `npm run build`. Các test nằm trong `tests/`; không cần gọi AI thật để chạy chúng.
