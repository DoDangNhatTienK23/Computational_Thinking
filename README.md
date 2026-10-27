# BandCraft — IELTS Writing Coach

Ứng dụng tự học IELTS Writing Task 2.
Người học chọn đề, viết bài, đọc phản hồi cơ bản, luyện điểm yếu và tự sửa bài.

Đăng ký bằng username/email/password, đăng nhập bằng username/password hoặc
Google. Tài khoản và session lưu trong PostgreSQL; dữ liệu học tập được lưu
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
