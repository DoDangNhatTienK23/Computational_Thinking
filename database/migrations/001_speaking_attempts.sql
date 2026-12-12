-- Speaking (giai đoạn 2): lượt nộp bản ghi Part 2, chép lời và kết quả chấm.
-- Chỉ THÊM bảng mới, không sửa bảng Writing. Chạy lại nhiều lần vẫn an toàn (IF NOT EXISTS).
-- Chạy trên database thử trước, sau đó mới chạy trên database dùng chung. Thời gian lưu theo UTC.

BEGIN;

-- Một lượt nộp bản ghi. Đề Speaking hiện viết sẵn trong code nên chỉ lưu mã đề (prompt_code).
CREATE TABLE IF NOT EXISTS speaking_attempts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    prompt_code text NOT NULL,
    part smallint NOT NULL DEFAULT 2 CHECK (part IN (1, 2, 3)),
    idempotency_key text NOT NULL,
    status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','succeeded','failed')),
    audio_mime text NOT NULL,
    audio_bytes integer NOT NULL CHECK (audio_bytes > 0 AND audio_bytes <= 5242880),
    audio_seconds numeric(6,1) NOT NULL CHECK (audio_seconds > 0 AND audio_seconds <= 180),
    transcript text,
    overall_band numeric(2,1) CHECK (overall_band BETWEEN 0 AND 9 AND (overall_band * 2) = trunc(overall_band * 2)),
    result_json jsonb,
    model text,
    error_code text,
    retry_count integer NOT NULL DEFAULT 0 CHECK (retry_count >= 0),
    latency_ms integer,
    created_at timestamptz NOT NULL DEFAULT now(),
    started_at timestamptz,
    finished_at timestamptz,
    UNIQUE (user_id, idempotency_key)
);

-- File âm thanh nằm bảng riêng để các truy vấn danh sách và báo cáo không phải kéo dữ liệu nặng.
CREATE TABLE IF NOT EXISTS speaking_audio (
    attempt_id uuid PRIMARY KEY REFERENCES speaking_attempts(id) ON DELETE CASCADE,
    data bytea NOT NULL CHECK (octet_length(data) > 0 AND octet_length(data) <= 5242880)
);

-- Hàng chờ của worker (lấy lượt đang chờ cũ nhất) và danh sách lượt nộp của một người.
CREATE INDEX IF NOT EXISTS idx_speaking_attempts_queue ON speaking_attempts (created_at) WHERE status IN ('queued','running');
CREATE INDEX IF NOT EXISTS idx_speaking_attempts_user ON speaking_attempts (user_id, created_at DESC);

COMMIT;
