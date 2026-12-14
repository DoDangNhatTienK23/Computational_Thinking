# BandCraft — IELTS Writing Coach

Ứng dụng tự học IELTS Writing Task 2.
Người học chọn đề, viết bài, đọc phản hồi cơ bản, luyện điểm yếu và tự sửa bài.

Đăng ký bằng tên hiển thị, email, mật khẩu và đồng ý chính sách dữ liệu;
đăng nhập bằng email/mật khẩu hoặc Google. Tài khoản, hồ sơ, đề, phiên viết, bản nháp, bài nộp, báo cáo, bài luyện và lộ trình lưu trong PostgreSQL, mở được trên mọi thiết bị.
Trình duyệt chỉ giữ tạm bản nháp đang gửi dở.
Mặc định, bộ kiểm tra cơ bản không chấm band. Khi bật Local AI, Mistral 7B đưa ra điểm, lý do và hướng cải thiện trong cùng lượt chấm. Qwen chỉ dịch phần nhận xét sang tiếng Việt. Kết quả thử nghiệm chưa được hiệu chuẩn với giám khảo.

## Chạy local

Yêu cầu Node.js >= 20.19, npm và một database PostgreSQL (Supabase, hoặc container Docker kèm theo).

```sh
npm ci
cp .env.example .env.local
# Điền DATABASE_URL, BETTER_AUTH_SECRET và BETTER_AUTH_URL trong .env.local.
npm run dev
```

Tạo `BETTER_AUTH_SECRET`:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

`npm run dev` có thể chậm ở lần mở trang đầu vì phải biên dịch. Để thử bản production đã biên dịch, dừng server dev bằng Ctrl+C rồi chạy `npm run build` và `npm start`. Luôn mở đúng URL trong `BETTER_AUTH_URL`.

### Biến môi trường

| Biến | Mô tả |
|------|--------|
| `DATABASE_URL` | Chuỗi kết nối PostgreSQL |
| `BETTER_AUTH_SECRET` | Chuỗi ngẫu nhiên từ 32 ký tự, để ký phiên đăng nhập |
| `BETTER_AUTH_URL` | Origin chạy ứng dụng, ở máy dev là `http://127.0.0.1:3000` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Tùy chọn: đăng nhập Google |
| `SMTP_*`, `MAIL_FROM` | Tùy chọn: email đặt lại mật khẩu |
| `LLM_BASE_URL`, `LLM_API_TOKEN` | Chỉ ở máy chạy worker có AI |
| `PROMPT_RECENT_COUNT` | Tùy chọn: số đề gần nhất bị loại khi chọn ngẫu nhiên |
| `PRIVACY_CONTACT_EMAIL` | Tùy chọn: email liên hệ ở trang `/privacy` |

Không commit `.env.local` và không gửi các giá trị này qua chat hay tài liệu.

## Database

Cấu trúc ở `database/schema.sql`, dữ liệu ban đầu ở `database/seed.sql`. Với database mới, chạy lần lượt hai file đó (SQL Editor của Supabase, hoặc `psql -f`).

Phần thêm sau (Speaking) nằm ở `database/migrations/`. Chạy các file đó theo số thứ tự **sau** `schema.sql` và `seed.sql`. Mỗi file chỉ thêm bảng và chạy lại nhiều lần vẫn an toàn. Với database đang dùng, chạy trên database thử trước.

> `database/reset.sql` xóa toàn bộ bảng và dữ liệu. Không chạy trên database đang dùng.

Database trên máy (tùy chọn, cần Docker): đặt `POSTGRES_PASSWORD` trong `.env.local`, dùng cùng mật khẩu trong `DATABASE_URL` (`postgresql://bandcraft:<mật khẩu>@127.0.0.1:15432/bandcraft`), rồi chạy `npm run db:up`. Dừng bằng `docker compose down`; thêm `-v` sẽ xóa cả dữ liệu.

## Triển khai

Web (giao diện và API) chạy trên Vercel, database ở Supabase, worker chấm bài chạy trên máy có AI.

1. Vercel: **Add New → Project**, chọn repo này, framework Next.js. Nhánh production là `main`. Khu vực chạy là Seoul (`vercel.json`), cùng khu vực với database.
2. Đặt biến môi trường cho Production:
   - `DATABASE_URL`: chuỗi **transaction pooler** (cổng 6543) kèm `?uselibpqcompat=true&sslmode=require`.
   - `BETTER_AUTH_SECRET`: chuỗi mới, khác máy dev.
   - `BETTER_AUTH_URL`: địa chỉ web thật, ví dụ `https://<dự-án>.vercel.app` (không có dấu `/` hay đường dẫn phía sau).
   - `GOOGLE_*`, `SMTP_*`, `MAIL_FROM` như máy dev. Không đặt `LLM_*`.
3. Deploy. Nếu địa chỉ được cấp khác `BETTER_AUTH_URL` thì sửa biến đó rồi deploy lại.
4. Google Cloud, OAuth client: thêm Authorized JavaScript origin là địa chỉ web và redirect URI `https://<dự-án>.vercel.app/api/auth/callback/google`.
5. Muốn mọi tài khoản Google đăng nhập được: ở trang Branding của Google, điền trang chủ `https://<dự-án>.vercel.app/welcome` và chính sách quyền riêng tư `https://<dự-án>.vercel.app/privacy`, rồi Publish. Nội dung `/privacy` (`src/app/privacy/page.tsx`) phải khớp cách ứng dụng xử lý dữ liệu.
6. Máy có AI: `.env.local` dùng cùng database (cổng 5432, kèm tham số SSL), chạy `npm run ai:serve` và `npm run worker`.

Lưu ý:

- Chỉ đăng nhập được ở đúng địa chỉ trong `BETTER_AUTH_URL`; link xem trước (preview) của Vercel sẽ chuyển về địa chỉ đó.
- Worker tắt thì bài nộp nằm trong hàng chờ.
- Web thật và máy dev dùng chung database nếu cùng `DATABASE_URL`: thao tác thử sẽ hiện trên web thật.
- Kết nối SSL ở trên mã hóa đường truyền nhưng chưa xác minh chứng chỉ máy chủ. Muốn xác minh thì tải chứng chỉ CA của Supabase và dùng `sslmode=verify-full&sslrootcert=...`.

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

## Speaking Part 2 local

API thử nghiệm chạy riêng với Python 3.12 và Ollama. VieNeu-TTS v3 Turbo sinh sẵn
audio tiếng Anh cho năm cue card. faster-whisper `small.en` chạy CPU INT8. Qwen3 4B
Instruct chấm thử ba tiêu chí, trả góp ý và mốc trích dẫn từ transcript.
Có đánh dấu theo từ, âm tiết và từng âm trên bản ghi gốc và lượt luyện lại.
Trên máy AI, đặt `$env:SPEAKING_PRONUNCIATION_PILOT = "1"` trước khi chạy
`scripts.speaking_server` để bật band PR ước lượng. Chỉ tính khi phát hiện ít nhất
25 giây lời nói, có tối thiểu 45 từ căn âm hợp lệ ở ít nhất bốn đoạn, độ bao
phủ ít nhất 70% và ít nhất bốn mẫu trọng âm chính. Band PR kết hợp độ rõ
của âm (50%), ngữ điệu và nhịp (35%) và trọng âm từ (15%). Ngưỡng đổi
band hiện là quy tắc thử nghiệm, chờ đối chiếu với điểm giáo viên trên bài
nói tự do. Khi đủ bốn điểm tiêu chí, worker ghi band ước lượng Part 2.

Chạy các lệnh PowerShell sau từ thư mục gốc repo. Cần Internet lần đầu để cài
gói và tải model. Các model và audio đề được lưu trong `tmp/speaking-ai`.

```powershell
py -3.12 -m venv tmp/speaking-ai/.venv
$speakingPython = ".\tmp\speaking-ai\.venv\Scripts\python.exe"
& $speakingPython -m pip install -r scripts/speaking-requirements.txt
& $speakingPython -m scripts.speaking_ai
```

Terminal 1 chạy một tiến trình Ollama riêng cho Speaking.

```powershell
$env:OLLAMA_HOST = "127.0.0.1:11435"
$env:OLLAMA_MODELS = Join-Path (Get-Location) "tmp/speaking-ai/ollama"
$env:OLLAMA_NO_CLOUD = "1"
ollama serve
```

Terminal 2 tải Qwen và khởi động API. Các lần sau có thể chạy dòng cuối sau khi Ollama đã bật.

```powershell
$env:OLLAMA_HOST = "127.0.0.1:11435"
ollama pull qwen3:4b-instruct
& .\tmp\speaking-ai\.venv\Scripts\python.exe -m scripts.speaking_server
```

Nếu đã tải đúng model vào Ollama đang nghe ở 11434, có thể đặt
`$env:SPEAKING_OLLAMA_PORT = "11434"` trước khi chạy API và dùng tiến trình đó.

```powershell
$speakingUrl = "http://127.0.0.1:8002"
Invoke-RestMethod "$speakingUrl/health"
Invoke-RestMethod "$speakingUrl/api/speaking/part2/prompts"
curl.exe -fS "$speakingUrl/api/speaking/part2/prompts/useful-skill/audio" -o tmp/speaking-ai/useful-skill.wav
curl.exe --fail-with-body -sS --max-time 130 "$speakingUrl/api/speaking/part2/assess" -F "promptId=useful-skill" -F "audio=@C:\path\to\answer.webm"
```

Gửi một bài nói tiếng Anh cho cue card đã chọn. API nhận WAV, WebM/Opus hoặc MP4/AAC
tối đa 12 MiB và 120 giây. Kết quả gồm transcript, các đoạn có timestamp, số liệu nhịp
nói và ba band thử nghiệm. Phản hồi lỗi có `code` để gọi lại hoặc thu lại theo trường hợp.
Khi một lượt đang được xử lý, lượt tiếp theo nhận HTTP 429. Dịch vụ nghe trên loopback,
xử lý tại chỗ và không lưu lịch sử audio hoặc transcript. Có thể xem mô tả API ở
`http://127.0.0.1:8002/openapi.json`.

Để thử luyện phát âm trên web local, đặt `SPEAKING_PRACTICE_LOCAL=1` trong
`.env.local`, chạy web và `npm run worker:speaking` trên cùng máy với AI.
Nộp bài Part 2, mở lịch sử Speaking rồi bấm một từ trong bản ghi gốc.
Chọn **Luyện đoạn này**, nghe giọng mẫu và thu lại hoặc chọn file âm thanh.
API nội bộ `POST /api/speaking/part2/practice/reference` nhận trường `text`.
`POST /api/speaking/part2/practice/score` nhận thêm trường `audio` (tối đa 15 giây).
Phiên bản này giữ tiến độ và kết quả gần nhất trong tab đang dùng. Audio đọc
lại chỉ giữ trong bộ nhớ để nghe. Kho model phát âm ở
`tmp/speaking-ai/pronunciation`. [Giấy phép model và dữ liệu Pronunciada](https://github.com/moglearn/pronunciada/blob/main/docs/LICENSING.md)

Kiểm thử và so sánh STT với bản chép tay. Mỗi mục trong manifest có dạng
`{"audio":"sample.wav","text":"Reference transcript."}`, với đường dẫn audio
tính từ thư mục chứa manifest. WER bỏ dấu câu, bỏ phân biệt hoa thường và giữ nguyên
cách viết số.

Trong lần kiểm tra trên 32 câu đọc tiếng Anh của bốn người nói tiếng Việt từ
[L2-ARCTIC](https://psi.engr.tamu.edu/l2-arctic-corpus/), WER của faster-whisper
là 13,61% và của Gipformer là 65,51%. Đây là phép thử chọn STT trên câu đọc.
Chất lượng chấm band cho bài Part 2 cần tập bài nói tự do có điểm của giáo viên.

```powershell
$speakingPython = ".\tmp\speaking-ai\.venv\Scripts\python.exe"
& $speakingPython -m unittest discover -s tests -p test_speaking_ai.py
& $speakingPython -m pip install sherpa-onnx==1.13.8 sherpa-onnx-core==1.13.8
& $speakingPython -m scripts.speaking_asr_benchmark tmp/speaking-ai/manifest.json
```

### Nối Speaking với website

Website chỉ lưu bản ghi và xếp hàng chờ. Trên máy đang chạy dịch vụ Speaking ở trên, mở thêm một terminal:

```powershell
npm.cmd run worker:speaking
```

Máy đó cần `.env.local` có `DATABASE_URL`, và database đã chạy `database/migrations/001_speaking_attempts.sql`.
Worker lấy bản ghi đang chờ, gửi cho dịch vụ rồi lưu bản chép lời và điểm. Dịch vụ không có token và chỉ
nghe trên loopback, nên worker phải chạy cùng máy. Năm đề trên web (`src/data/speaking-prompts.ts`) phải
khớp `CARDS` trong `scripts/speaking_ai.py`.

### Speaking trên Vercel

1. Chạy các migration trong `database/migrations/` trên PostgreSQL mà web và worker dùng chung. Giữ Ollama, FastAPI và `npm run worker:speaking` chạy trên máy AI. Worker gọi `SPEAKING_AI_URL=http://127.0.0.1:8002`. Bật `SPEAKING_PRONUNCIATION_PILOT=1` trên FastAPI nếu muốn có band PR ước lượng.
2. Để dùng **Luyện đoạn này** trên Vercel, tạo một hostname HTTPS riêng cho dịch vụ luyện phát âm. Proxy hoặc tunnel giữ nguyên header `Host`, chuyển tiếp duy nhất hai đường dẫn POST dưới đây tới FastAPI ở `127.0.0.1:8002`. Giữ cổng FastAPI và Ollama trên loopback.
3. Trên Vercel, đặt `SPEAKING_PRACTICE_URL` thành origin HTTPS của proxy, ví dụ `https://speaking-ai.example.com`, và lưu `SPEAKING_PRACTICE_TOKEN` dưới dạng bí mật phía server. Đặt cùng token và `SPEAKING_PRACTICE_PUBLIC_HOST=speaking-ai.example.com` trong môi trường của tiến trình Python rồi khởi động lại. Dùng token dài, sinh ngẫu nhiên. Khi chạy web local cùng máy Python này, đặt cùng token trong `.env.local` nếu FastAPI đã bật token.

Ví dụ cấu hình Caddy trên máy có FastAPI:

```caddyfile
speaking-ai.example.com {
    @practice {
        method POST
        path /api/speaking/part2/practice/reference /api/speaking/part2/practice/score
    }
    handle @practice {
        reverse_proxy 127.0.0.1:8002
    }
    handle {
        respond 404
    }
}
```

Bản ghi Part 2 giới hạn 4 MiB, còn mỗi yêu cầu luyện giới hạn 2 MiB tính cả multipart. Lịch sử tải tóm tắt trước, rồi tải chi tiết phát âm của báo cáo đang mở để tránh gom nhiều kết quả vào một phản hồi. Sau khi triển khai, thử nộp một bản thu, chờ báo cáo, bấm nghe một từ và tạo giọng mẫu rồi gửi một lượt đọc lại.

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
database/                        # schema.sql, seed.sql, reset.sql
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
