# BandCraft — IELTS Writing Coach

Ứng dụng tự học IELTS Writing Task 2.
Người học chọn đề, viết bài, đọc phản hồi cơ bản, luyện điểm yếu và tự sửa bài.

Đăng ký bằng tên hiển thị, email, mật khẩu và đồng ý chính sách dữ liệu;
đăng nhập bằng email/mật khẩu hoặc Google. Tài khoản, hồ sơ, đề, phiên viết, bản nháp, bài nộp, báo cáo, bài luyện và lộ trình lưu trong PostgreSQL, mở được trên mọi thiết bị.
Trình duyệt chỉ giữ tạm bản nháp đang gửi dở.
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

Mistral có thể chạy trên GPU của máy này và được worker chấm bài gọi qua HTTP. Đây là chế độ thử nghiệm: checkpoint đã kiểm tra có thể nhận xét sai và không phát hiện bài lệch đề. Chưa có hiệu chuẩn với giám khảo.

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

Kiểm tra AI sẵn sàng tại `http://127.0.0.1:8001/health`. Dịch vụ chỉ nghe trên loopback, không mở ra Internet, xử lý một bài mỗi lần và có thể mất vài phút.

## Chấm bài (worker)

Nộp bài tạo một lượt chấm `queued` trong bảng `assessment_runs`. Website không tự chấm: **worker** lấy bài đang chờ, chấm và ghi điểm, nhận xét vào database.

```powershell
npm.cmd run worker              # cần LLM_BASE_URL và dịch vụ AI đang chạy (npm run ai:serve)
npm.cmd run worker -- --once    # chấm hết bài đang chờ rồi thoát
npm.cmd run worker -- --basic   # không cần AI: chỉ kiểm tra cơ bản, KHÔNG có band
```

Worker dùng `DATABASE_URL` trong `.env.local`, nên chạy trên máy có AI là đủ: web ở máy khác dùng chung database sẽ thấy báo cáo. Cẩn thận với `--basic` trên database dùng chung: nó chấm mọi bài đang chờ và bài đã chấm không được chấm lại.

- Chưa có worker: bài nằm trong hàng chờ, học viên đóng trang vẫn không mất.
- AI chưa bật: worker chờ, không đánh lỗi bài.
- Lỗi tạm thời (mất kết nối, quá 5 phút) được thử lại tối đa 3 lần, cách nhau tăng dần. Kết quả sai định dạng hoặc trích dẫn không có trong bài thì đánh `failed`; học viên bấm **Chấm lại** (mỗi bài tối đa 3 lượt).
- Chấm xong, worker tạo 2–4 gợi ý bài luyện gắn với nhận xét và cập nhật mức theo dõi kỹ năng. Báo cáo chưa có gợi ý được tạo bù khi học viên mở trang.
- Lượt `running` quá 10 phút (worker bị tắt giữa chừng) được đưa về hàng chờ.
- Bài nộp từ trước chưa có lượt chấm được worker tự xếp hàng.

Báo cáo AI lấy band tổng, điểm và lý do của bốn tiêu chí, cùng đề xuất cải thiện từ phản hồi gốc của Mistral. Qwen dịch các mục nhận xét và không nhận đề hoặc bài viết để chấm lại. Website đối chiếu trích dẫn của Mistral với bài trước khi tô sáng và giữ nguyên câu viết lại do Mistral đề xuất. Mục chưa dịch được vẫn hiển thị nhận xét gốc.

Bốn tiêu chí được hiển thị cùng lúc với số từ, số đoạn, từ nối được nhận diện, từ nội dung viết giống nhau ít nhất ba lần và số chỗ ngữ pháp cần kiểm tra. Harper chạy offline trong tiến trình worker để phát hiện một số lỗi ngữ pháp, chính tả và lặp từ, không tham gia tính band. Các góp ý có vị trí được tô màu và hiện cách sửa ngay dưới đoạn.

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

`MAIL_FROM` chỉ cần tên hiển thị (ví dụ `BandCraft Admin`), ứng dụng tự ghép với địa chỉ `SMTP_USER`; cũng nhận dạng đầy đủ `Tên <địa-chỉ>`.

## Cấu trúc

```text
src/
├── app/                         # Next.js routes, pages và layout
│   └── api/                     # API: hồ sơ, phiên viết, bài nộp, đánh giá nhận xét
├── auth/                        # Better Auth server/client/config
├── components/                  # UI và React adapter cho learning state
├── domain/
│   ├── models.ts                # Types, schemas và các hàm mô hình hiện có
│   └── practice.ts, roadmap.ts   # Quy tắc chọn bài luyện, kiểu lộ trình
├── services/
│   ├── evaluator.ts             # Evaluator interface + basic implementation
│   └── local-evaluator.ts       # Gọi AI local, kiểm tra kết quả
├── server/
│   ├── grading/                 # Chọn dịch vụ chấm, chuyển kết quả thành dòng dữ liệu
│   └── repositories/            # SQL
└── data/                        # Đề, bài luyện và dữ liệu mẫu
worker/index.ts                  # Vòng lặp chấm bài
database/                        # schema.sql, seed.sql
compose.yaml                     # PostgreSQL local
```

## UI theo đặc tả dự án

- Hồ sơ có email chỉ đọc, tên, band 4.0–9.0, ngày thi, ngôn ngữ Việt/Anh và tùy chọn ẩn danh tính trên thanh điều hướng.
- Phòng viết tự lưu bản nháp lên máy chủ mỗi 10 giây, đồng hồ tính ở máy chủ, hỏi tiếp tục bài đang viết và mở xác nhận khi hết giờ. Mỗi học viên có tối đa một phiên đang viết. Mất mạng thì giữ tạm trên trình duyệt; hai thiết bị cùng sửa thì báo xung đột, không ghi đè.
- Báo cáo lưu trong tài khoản, xem được trên thiết bị khác. Hữu ích, Không hữu ích và báo lỗi chấm lưu vào `feedback_ratings`; quản trị viên xem và xử lý báo lỗi ở `/admin`. Xóa bài sẽ xóa cả bản nháp, báo cáo và đánh giá.
- Bài luyện lưu nháp vào tài khoản khi đang gõ; hoàn thành cần ít nhất 15 từ và đủ ba mục tự rà soát, không chấm tự động. Bỏ qua thì đề xuất bài khác cùng tiêu chí nếu còn.
- Lộ trình lưu theo tuần (thứ Hai, giờ Việt Nam), mỗi hoạt động có lý do và trạng thái; đổi band mục tiêu thì nhắc cập nhật. Lịch sử có lọc ngày/chủ đề và phân trang; biểu đồ ưu tiên bài cá nhân đã có điểm, dữ liệu mẫu luôn có nhãn riêng.
- Xóa hồ sơ trong Cài đặt: nhập lại mật khẩu (tài khoản Google phải vừa đăng nhập); xóa mọi dữ liệu cá nhân, nhật ký chỉ giữ mã đã xóa. Tài khoản quản trị không tự xóa.
- Bài luyện có ba mức Nền tảng / Phát triển / Nâng cao, mỗi mức có trọng tâm, ví dụ và bài chuyển giao riêng (`src/data/lessons.ts`). Mức được chọn theo thứ tự: `level` do evaluator gắn cho từng nhận xét → điểm tiêu chí của bài → một band dưới mục tiêu khi chưa có đánh giá (`src/domain/practice.ts`).
- Khách chưa đăng nhập thấy trang giới thiệu `/welcome`. Hai vai trò tách hẳn: học viên không vào được `/admin`, quản trị viên mở trang học viên thì được chuyển về `/admin`.
- API phân quyền theo đường dẫn: `/api/admin/...` chỉ quản trị viên, `/api/me/...` mọi tài khoản cho hồ sơ của chính mình, còn lại chỉ học viên (`withLearner`). `tests/api-guards.test.ts` kiểm tra mọi route.
- Giao diện có tiếng Việt và tiếng Anh. Chữ trên giao diện dùng `t("…", "…")`; thông báo lỗi API và câu do hệ thống lưu bằng tiếng Việt được dịch ở `src/domain/system-text.ts` (thêm thông báo mới thì thêm bản dịch, test sẽ nhắc). Đề, bài luyện, tên kỹ năng, báo cáo mẫu và nhận xét AI là nội dung, hiển thị đúng như đã lưu.
- Sáng/tối: nút gạt trên thanh điều hướng, nhớ theo trình duyệt. Màu trong CSS viết bằng `light-dark(sáng, tối)`; nền đậm dùng `--forest-solid`, `--green-solid`.
- **Xuất dữ liệu** mở `/export`: bấm **Lưu thành PDF** rồi chọn máy in PDF của trình duyệt; vẫn tải được JSON.
- Mỗi màn quản trị có địa chỉ riêng: `/admin`, `/admin/review`, `/admin/exercises`, `/admin/rubrics`, `/admin/users`, `/admin/reports`.
- `/admin` (chỉ tài khoản `role = 'admin'`) quản lý đề, bài luyện, duyệt nội dung, rubric, khóa/mở khóa người dùng và xem báo lỗi chấm. Sửa nội dung đã duyệt tạo bản mới chờ duyệt; mọi thao tác ghi `audit_logs`. Quản trị viên không xem bài viết của học viên, chỉ đoạn trích của nhận xét bị báo lỗi. Cấu hình rubric được lưu và gắn vào lượt chấm, nhưng mô hình AI chưa đọc cấu hình này.

Chưa có dịch vụ AI cloud. Local AI là bản thử trên máy cá nhân, xử lý một bài mỗi lần. Báo cáo mẫu chỉ để xem thử, không lưu gì. Tên đề, bài luyện và nội dung phản hồi được giữ nguyên ngôn ngữ biên soạn; các điều khiển chính có Việt/Anh. Không gán điểm band, độ tin cậy hay mức thành thạo giả cho kết quả kiểm tra cơ bản.

Chạy kiểm tra bằng `npm test`, `npm run typecheck` và `npm run build`. Các test nằm trong `tests/`; không cần gọi AI thật để chạy chúng.
