# BandCraft — IELTS Writing Coach

Ứng dụng tự học IELTS Writing Task 2.
Người học chọn đề, viết bài, đọc phản hồi cơ bản, luyện điểm yếu và tự sửa bài.

Đăng ký bằng tên hiển thị, email, mật khẩu và đồng ý chính sách dữ liệu;
đăng nhập bằng email/mật khẩu hoặc Google. Tài khoản, hồ sơ, đề, phiên viết, bản nháp và bài nộp lưu trong PostgreSQL.
Báo cáo, bài luyện và lộ trình còn lưu riêng theo user id trên trình duyệt, chưa đồng bộ giữa các thiết bị.
Mặc định, bộ kiểm tra cơ bản không chấm band. Khi bật Local AI, Mistral 7B đưa ra điểm, lý do và hướng cải thiện trong cùng lượt chấm. Qwen chỉ dịch phần nhận xét sang tiếng Việt. Kết quả thử nghiệm chưa được hiệu chuẩn với giám khảo.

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


## Local AI

Mistral có thể chạy trên GPU của máy này và được Next.js gọi qua HTTP. Đây là chế độ thử nghiệm: checkpoint đã kiểm tra có thể nhận xét sai và không phát hiện bài lệch đề. Chưa có hiệu chuẩn với giám khảo.

Thêm vào `.env.local` ở thư mục gốc (không dùng tiền tố `NEXT_PUBLIC_`):

```dotenv
LLM_BASE_URL=http://127.0.0.1:8001
LLM_API_TOKEN=YOUR_RANDOM_TOKEN_AT_LEAST_32_CHARACTERS
```

Tạo token ngẫu nhiên, giữ riêng trong `.env.local`:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Chạy hai terminal và giữ chúng mở:

```powershell
# Terminal 1: nạp hai mô hình lên GPU. Chờ thông báo Application startup complete.
npm.cmd run ai:serve

# Terminal 2: khởi động lại website sau khi đổi .env.local.
npm.cmd run dev
```

Kiểm tra AI sẵn sàng tại `http://127.0.0.1:8001/health`, rồi nộp bài trên website. Bài viết đi từ trình duyệt đến `/api/evaluations`, sau đó đến AI local bằng khóa phía máy chủ. Dịch vụ chỉ nghe trên loopback, không mở ra Internet, xử lý một bài mỗi lần và có thể mất vài phút. Website chờ tối đa khoảng 5 phút; lỗi kết nối hoặc kết quả AI không hợp lệ giữ lại bản nháp để thử lại, không tạo điểm thay thế.

Khi xác nhận nộp, đồng hồ dừng, bài được khóa trong cơ sở dữ liệu và một bản giữ trên trình duyệt để chờ chấm. Trang chờ tự mở báo cáo khi chấm xong. Nếu lỗi, thử chấm lại từ trang chờ với cùng bài đã nộp.

Báo cáo AI lấy band tổng, điểm và lý do của bốn tiêu chí, cùng đề xuất cải thiện từ phản hồi gốc của Mistral. Qwen dịch các mục nhận xét và không nhận đề hoặc bài viết để chấm lại. Website đối chiếu trích dẫn của Mistral với bài trước khi tô sáng và giữ nguyên câu viết lại do Mistral đề xuất. Mục chưa dịch được vẫn hiển thị nhận xét gốc. Để quay lại kiểm tra cơ bản, xóa giá trị `LLM_BASE_URL` rồi khởi động lại website.

Bốn tiêu chí được hiển thị cùng lúc với số từ, số đoạn, từ nối được nhận diện, từ nội dung viết giống nhau ít nhất ba lần và số chỗ ngữ pháp cần kiểm tra. Harper chạy offline trong tiến trình website để phát hiện một số lỗi ngữ pháp, chính tả và lặp từ, không tham gia tính band. Các góp ý có vị trí được tô màu và hiện cách sửa ngay dưới đoạn. Báo cáo đã lưu hiển thị lại các góp ý hiện có; nộp lại bài để bổ sung kết quả kiểm tra câu.

Bản thử này dùng lại runtime `tmp/mistral-pilot/.venv` và các trọng số đã tải trong `tmp/mistral-pilot/hub`. Cần giữ hai thư mục này. Máy khác phải chuẩn bị runtime và đúng các snapshot được ghi trong `scripts/local_ai_server.py`; đây chưa phải gói triển khai độc lập. Runtime hiện có Python 3.14, PyTorch 2.11/CUDA 12.8, Transformers 5.16.1, PEFT 0.22.0, bitsandbytes 0.50.2, FastAPI 0.136.3, Uvicorn 0.52.4 và python-dotenv 1.2.3.

Nếu thiếu thư mục `tmp/mistral-pilot/qwen-feedback`, tải checkpoint Qwen dùng để dịch nhận xét một lần trước khi chạy dịch vụ:

```powershell
& .\tmp\mistral-pilot\.venv\Scripts\python.exe -c "from huggingface_hub import snapshot_download; snapshot_download('unsloth/Qwen3-4B-Instruct-2507-bnb-4bit', local_dir='tmp/mistral-pilot/qwen-feedback', allow_patterns=['*.json', '*.jinja', '*.safetensors', '*.txt'])"
```

Kiểm tra adapter website bằng `npm.cmd test`, parser và ranh giới API Python bằng `npm.cmd run ai:test`.

## Google OAuth

Điền cả `GOOGLE_CLIENT_ID` và `GOOGLE_CLIENT_SECRET` trong `.env.local`, dùng OAuth client loại Web application. Trong Google Cloud, Authorized redirect URI phải khớp chính xác với `BETTER_AUTH_URL` cộng `/api/auth/callback/google`. Ví dụ với `BETTER_AUTH_URL=http://localhost:3000`, nhập `http://localhost:3000/api/auth/callback/google`. Google yêu cầu khớp cả giao thức, host, cổng và đường dẫn ([hướng dẫn Google](https://developers.google.com/identity/protocols/oauth2/web-server)). Khởi động lại `npm run dev` sau khi đổi biến môi trường.

Nút **Đăng nhập bằng Google** chỉ vào tài khoản đã có; tài khoản Google chưa đăng ký được chuyển sang trang đăng ký. Nút **Đăng ký bằng Google** yêu cầu đồng ý chính sách trước khi tạo tài khoản. Tài khoản mới vào thiết lập hồ sơ; tài khoản đã đăng ký tiếp tục đến trang yêu cầu. Trang auth tự chuyển về origin trong `BETTER_AUTH_URL`, tránh trộn `localhost` và `127.0.0.1`.

Email đã đăng ký mật khẩu cần đăng nhập bằng mật khẩu, mở Cài đặt rồi chọn **Liên kết tài khoản Google**. Chỉ Google có cùng email được liên kết; trạng thái **Google đã liên kết** được đọc từ API tài khoản. Ứng dụng không tự gộp tài khoản. Hủy cấp quyền, hết hạn phiên hoặc chưa liên kết có thông báo riêng; lỗi OAuth không hiển thị token hay secret.

Các test callback dùng danh tính Google giả lập ở ranh giới nhà cung cấp, chạy thật state/cookie/session và logic Better Auth. Đăng nhập bằng tài khoản Google thật vẫn cần kiểm tra với cấu hình Google Cloud và xác nhận của người dùng.

## Quên mật khẩu

Trang đăng nhập có liên kết **Quên mật khẩu?**. Email chứa liên kết dùng một lần, hiệu lực 1 giờ; đổi mật khẩu xong thì mọi phiên đăng nhập bị đăng xuất. Cấu hình gửi thư bằng `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` (xem `.env.example`). Chưa cấu hình: `npm run dev` in liên kết ra terminal, còn `npm start` ẩn chức năng này.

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
- Phòng viết tự lưu bản nháp lên máy chủ mỗi 10 giây, đồng hồ tính ở máy chủ, hỏi tiếp tục bài đang viết và mở xác nhận khi hết giờ. Mỗi học viên có tối đa một phiên đang viết. Mất mạng thì giữ tạm trên trình duyệt; hai thiết bị cùng sửa thì báo xung đột, không ghi đè.
- Báo cáo tách Hữu ích, Không hữu ích và ghi chú báo lỗi; bài luyện có Lưu để làm sau và Bỏ qua. Những phản hồi này chỉ được lưu trên trình duyệt, chưa gửi quản trị viên.
- Lộ trình lưu kế hoạch theo tuần, có trạng thái hoạt động và cập nhật khi đổi mục tiêu. Lịch sử có lọc ngày/chủ đề và phân trang; biểu đồ ưu tiên bài cá nhân đã có điểm, dữ liệu mẫu luôn có nhãn riêng.
- Bài luyện có ba mức Nền tảng / Phát triển / Nâng cao, mỗi mức có trọng tâm, ví dụ và bài chuyển giao riêng (`src/data/lessons.ts`). Mức được chọn theo thứ tự: `level` do evaluator gắn cho từng nhận xét → điểm tiêu chí của bài → một band dưới mục tiêu khi chưa có đánh giá (`src/domain/level.ts`). Màn luyện tập ghi rõ mức lấy từ nguồn nào.
- `/prototype/admin` gồm sáu màn quản trị với dữ liệu giả lập: ngân hàng đề, duyệt nội dung, bài luyện, rubric, người dùng và báo lỗi. Mọi thay đổi trong màn này chỉ ở bộ nhớ trang và mất khi tải lại; không truy cập tài khoản hoặc bài viết thật.

Chưa có dịch vụ AI cloud hoặc hàng đợi nền, đồng bộ báo cáo và bài luyện giữa các thiết bị, API quản trị thật hoặc xóa tài khoản thật. Local AI là bản thử trên máy cá nhân, xử lý một bài mỗi lần. Tên đề, bài luyện và nội dung phản hồi được giữ nguyên ngôn ngữ biên soạn; các điều khiển chính có Việt/Anh. Không gán điểm band, độ tin cậy hay mức thành thạo giả cho kết quả kiểm tra cơ bản.

Chạy kiểm tra bằng `npm test`, `npm run typecheck` và `npm run build`. Các test nằm trong `tests/`; không cần gọi AI thật để chạy chúng.
