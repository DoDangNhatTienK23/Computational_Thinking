# BandCraft — IELTS Writing Coach

Ứng dụng tự học IELTS Writing Task 2.
Người học chọn đề, viết bài, đọc phản hồi cơ bản, luyện điểm yếu và tự sửa bài.

Đây là POC: dữ liệu được lưu trong trình duyệt, chưa có tài khoản hoặc đồng bộ
database. Kiểm tra tự động không chấm band; các điểm band có sẵn là dữ liệu mẫu.

## Chạy local

Yêu cầu Node.js >= 20.9 và npm.

```sh
npm install
npm run dev
```

Mở http://127.0.0.1:3000. Không cần API key hay biến môi trường.
Trên Windows PowerShell, dùng `npm.cmd` nếu execution policy chặn `npm.ps1`.

## Cấu trúc

```text
src/
├── app/                         # Next.js routes, pages và layout
│   └── api/evaluations/route.ts  # Validate request, gọi evaluator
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
```
