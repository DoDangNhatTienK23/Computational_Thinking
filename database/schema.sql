-- AI IELTS Writing Coach: lược đồ CSDL (PostgreSQL 14 trở lên)
-- Sinh tự động từ db_schema.py. Thời gian lưu theo UTC (timestamptz).

BEGIN;

-- Tài khoản người dùng. Phần đăng nhập do thư viện Better Auth quản lý, nhóm thêm cột nghiệp vụ. Khi học viên xóa hồ sơ, dòng này được ẩn danh hóa (status = deleted), không xóa cứng.
CREATE TABLE users (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    display_name text NOT NULL,
    email text NOT NULL UNIQUE,
    email_verified boolean NOT NULL DEFAULT false,
    image text,
    role text NOT NULL DEFAULT 'learner' CHECK (role IN ('learner','admin')),
    status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','disabled','deleted')),
    target_band numeric(2,1) CHECK (target_band BETWEEN 4 AND 9 AND (target_band * 2) = trunc(target_band * 2)),
    exam_date date,
    ui_language text NOT NULL DEFAULT 'vi' CHECK (ui_language IN ('vi','en')),
    private_profile boolean NOT NULL DEFAULT true,
    consented_at timestamptz NOT NULL DEFAULT now(),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz
);

-- Phương thức đăng nhập (Better Auth): credential (mật khẩu đã băm) hoặc google.
CREATE TABLE accounts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider_id text NOT NULL,
    account_id text NOT NULL,
    password text,
    access_token text,
    refresh_token text,
    id_token text,
    access_token_expires_at timestamptz,
    refresh_token_expires_at timestamptz,
    scope text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (provider_id, account_id)
);

-- Phiên đăng nhập (Better Auth).
CREATE TABLE sessions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token text NOT NULL UNIQUE,
    expires_at timestamptz NOT NULL DEFAULT now(),
    ip_address text,
    user_agent text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Dữ liệu tạm của Better Auth (ví dụ state của OAuth).
CREATE TABLE verifications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    identifier text NOT NULL,
    value text NOT NULL,
    expires_at timestamptz NOT NULL DEFAULT now(),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- Bộ đếm giới hạn tần suất của Better Auth (dùng cho đăng ký).
CREATE TABLE rate_limits (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    key text NOT NULL UNIQUE,
    count integer NOT NULL,
    last_request bigint NOT NULL
);

-- Đề viết Task 2. Mỗi lần sửa nội dung tạo một dòng phiên bản mới (cùng prompt_key, version tăng); bài đã làm trỏ đúng dòng phiên bản đã dùng.
CREATE TABLE prompts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code text NOT NULL,
    version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
    task_type text NOT NULL DEFAULT 'task2' CHECK (task_type = 'task2'),
    title text NOT NULL,
    prompt_text text NOT NULL,
    instruction text NOT NULL,
    focus_criterion text CHECK (focus_criterion IN ('TR','CC','LR','GRA')),
    topic text NOT NULL,
    question_type text NOT NULL,
    difficulty smallint CHECK (difficulty BETWEEN 1 AND 3),
    suggested_minutes smallint NOT NULL DEFAULT 40 CHECK (suggested_minutes > 0),
    source text NOT NULL,
    license_status text NOT NULL DEFAULT 'unknown' CHECK (license_status IN ('owned','permitted','unknown')),
    review_status text NOT NULL DEFAULT 'draft' CHECK (review_status IN ('draft','pending','approved','rejected')),
    is_hidden boolean NOT NULL DEFAULT false,
    review_note text,
    weight numeric(6,2) NOT NULL DEFAULT 1 CHECK (weight > 0),
    created_by uuid REFERENCES users(id) ON DELETE SET NULL,
    reviewed_by uuid REFERENCES users(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (code, version)
);

-- Đề học viên đã lưu.
CREATE TABLE prompt_bookmarks (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    prompt_id uuid NOT NULL REFERENCES prompts(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (user_id, prompt_id)
);

-- Lịch sử đề đã hiển thị cho học viên, dùng để tránh lặp đề gần đây.
CREATE TABLE prompt_history (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    prompt_id uuid NOT NULL REFERENCES prompts(id),
    shown_at timestamptz NOT NULL DEFAULT now()
);

-- Phiên viết bài. Đồng hồ tính ở máy chủ: thời điểm kết thúc là ends_at.
CREATE TABLE writing_sessions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    prompt_id uuid NOT NULL REFERENCES prompts(id),
    mode text NOT NULL DEFAULT 'practice' CHECK (mode IN ('practice','exam')),
    revision_of uuid,
    duration_sec integer NOT NULL CHECK (duration_sec > 0),
    started_at timestamptz NOT NULL DEFAULT now(),
    ends_at timestamptz NOT NULL DEFAULT now(),
    paused_at timestamptz,
    status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','submitted','expired','abandoned'))
);

-- Các bản nháp tự lưu của một phiên, có số phiên bản để phát hiện xung đột hai thiết bị.
CREATE TABLE drafts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id uuid NOT NULL REFERENCES writing_sessions(id) ON DELETE CASCADE,
    content text NOT NULL,
    word_count integer NOT NULL DEFAULT 0 CHECK (word_count >= 0),
    version_no integer NOT NULL CHECK (version_no >= 1),
    saved_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (session_id, version_no)
);

-- Bài nộp. Bản chụp bất biến: sau khi tạo không cho sửa nội dung (có trigger chặn UPDATE).
CREATE TABLE submissions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id uuid NOT NULL REFERENCES writing_sessions(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content text NOT NULL,
    word_count integer NOT NULL CHECK (word_count >= 0),
    elapsed_seconds integer NOT NULL DEFAULT 0 CHECK (elapsed_seconds >= 0),
    attempt_no integer NOT NULL DEFAULT 1 CHECK (attempt_no >= 1),
    parent_submission_id uuid REFERENCES submissions(id) ON DELETE SET NULL,
    idempotency_key text NOT NULL,
    submitted_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (session_id, idempotency_key),
    UNIQUE (session_id, attempt_no)
);

-- Phiên bản rubric chấm điểm. Bản đã dùng để chấm không được sửa, chỉ tạo bản mới. Tại một thời điểm chỉ một bản is_active.
CREATE TABLE rubric_versions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL,
    source_note text,
    config_json jsonb NOT NULL,
    is_active boolean NOT NULL DEFAULT false,
    created_by uuid REFERENCES users(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- Một lượt chấm của một bài nộp (chấm lại tạo lượt mới).
CREATE TABLE assessment_runs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    submission_id uuid NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
    rubric_version_id uuid NOT NULL REFERENCES rubric_versions(id),
    provider text NOT NULL DEFAULT 'local-mistral' CHECK (provider IN ('local-mistral','basic-checks','curated-demo')),
    model text,
    translation_model text,
    prompt_version text,
    status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','succeeded','failed')),
    overall_band numeric(2,1) CHECK (overall_band BETWEEN 0 AND 9 AND (overall_band * 2) = trunc(overall_band * 2)),
    summary text,
    overall_feedback_original text,
    improvement_original text,
    improvement_vi text,
    confidence text CHECK (confidence IN ('low','medium','high')),
    error_code text,
    retry_count integer NOT NULL DEFAULT 0 CHECK (retry_count >= 0),
    latency_ms integer,
    limitations_json jsonb,
    raw_result_json jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    started_at timestamptz,
    finished_at timestamptz
);

-- Điểm từng tiêu chí của một lượt chấm.
CREATE TABLE criterion_scores (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    run_id uuid NOT NULL REFERENCES assessment_runs(id) ON DELETE CASCADE,
    criterion text NOT NULL CHECK (criterion IN ('TR','CC','LR','GRA')),
    band numeric(2,1) CHECK (band BETWEEN 0 AND 9 AND (band * 2) = trunc(band * 2)),
    explanation text,
    explanation_vi text,
    strengths_json jsonb,
    UNIQUE (run_id, criterion)
);

-- Danh mục kỹ năng, mỗi kỹ năng thuộc một tiêu chí. Hiện có 4 kỹ năng theo code; Team AI có thể bổ sung.
CREATE TABLE skills (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code text NOT NULL UNIQUE,
    name text NOT NULL,
    criterion text NOT NULL CHECK (criterion IN ('TR','CC','LR','GRA'))
);

-- Nhận xét kèm bằng chứng (đoạn trích và vị trí trong bài). Mỗi nhận xét gắn một kỹ năng.
CREATE TABLE feedback_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    run_id uuid NOT NULL REFERENCES assessment_runs(id) ON DELETE CASCADE,
    criterion text NOT NULL CHECK (criterion IN ('TR','CC','LR','GRA')),
    source text NOT NULL DEFAULT 'ai' CHECK (source IN ('ai','proofread','basic-checks','criterion-review')),
    priority_rank integer NOT NULL CHECK (priority_rank >= 1),
    issue_type text,
    title text NOT NULL,
    kind text NOT NULL DEFAULT 'observation' CHECK (kind IN ('observation','reflection')),
    level text CHECK (level IN ('foundation','developing','advanced')),
    comment text NOT NULL,
    explanation_en text,
    action text,
    suggestion text,
    evidence_text text,
    paragraph_no integer CHECK (paragraph_no >= 1),
    paragraph_offset integer CHECK (paragraph_offset >= 0),
    evidence_start integer CHECK (evidence_start >= 0),
    evidence_end integer CHECK (evidence_end >= evidence_start),
    skill_id uuid REFERENCES skills(id) ON DELETE SET NULL,
    CHECK (source = 'criterion-review' OR evidence_text IS NOT NULL)
);

-- Phản hồi của học viên về một nhận xét (hữu ích, không hữu ích, báo lỗi chấm).
CREATE TABLE feedback_ratings (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    feedback_item_id uuid NOT NULL REFERENCES feedback_items(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    rating text CHECK (rating IN ('helpful','unhelpful')),
    is_error_report boolean NOT NULL DEFAULT false,
    note text CHECK (char_length(note) <= 1000),
    admin_status text CHECK (admin_status IN ('new','seen','acknowledged')),
    admin_note text,
    handled_by uuid REFERENCES users(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (feedback_item_id, user_id),
    CHECK (rating IS NOT NULL OR is_error_report)
);

-- Mức độ nắm kỹ năng của từng học viên.
CREATE TABLE learner_skill_states (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    skill_id uuid NOT NULL REFERENCES skills(id),
    level numeric(4,2) NOT NULL DEFAULT 0,
    error_count integer NOT NULL DEFAULT 0 CHECK (error_count >= 0),
    last_updated timestamptz NOT NULL DEFAULT now(),
    UNIQUE (user_id, skill_id)
);

-- Ngân hàng bài luyện, mỗi bài nhắm một kỹ năng.
CREATE TABLE practice_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    skill_id uuid NOT NULL REFERENCES skills(id),
    title text NOT NULL,
    type text NOT NULL,
    level text CHECK (level IN ('foundation','developing','advanced')),
    topic text,
    minutes smallint NOT NULL DEFAULT 5 CHECK (minutes > 0),
    instruction text NOT NULL,
    content_json jsonb NOT NULL,
    answer_key_json jsonb,
    difficulty smallint CHECK (difficulty BETWEEN 1 AND 3),
    source text,
    license_status text NOT NULL DEFAULT 'unknown' CHECK (license_status IN ('owned','permitted','unknown')),
    review_status text NOT NULL DEFAULT 'draft' CHECK (review_status IN ('draft','pending','approved','rejected')),
    is_hidden boolean NOT NULL DEFAULT false,
    review_note text,
    created_by uuid REFERENCES users(id) ON DELETE SET NULL,
    reviewed_by uuid REFERENCES users(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- Lần làm (hoặc đề xuất) bài luyện của học viên.
CREATE TABLE practice_attempts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    practice_item_id uuid NOT NULL REFERENCES practice_items(id),
    feedback_item_id uuid REFERENCES feedback_items(id) ON DELETE SET NULL,
    status text NOT NULL DEFAULT 'suggested' CHECK (status IN ('suggested','in_progress','saved','skipped','done')),
    response_json jsonb,
    checklist_json jsonb,
    score numeric(5,2),
    created_at timestamptz NOT NULL DEFAULT now(),
    completed_at timestamptz
);

-- Kế hoạch học theo tuần.
CREATE TABLE roadmap_plans (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    week_start date NOT NULL,
    source_submission_id uuid REFERENCES submissions(id) ON DELETE SET NULL,
    goal text,
    target_band numeric(2,1) CHECK (target_band BETWEEN 4 AND 9),
    status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','replaced')),
    UNIQUE (user_id, week_start)
);

-- Hoạt động trong kế hoạch tuần: viết bài, làm bài luyện (theo nhận xét) hoặc đọc hướng dẫn.
CREATE TABLE roadmap_activities (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id uuid NOT NULL REFERENCES roadmap_plans(id) ON DELETE CASCADE,
    activity_type text NOT NULL CHECK (activity_type IN ('write','practice','guide')),
    practice_item_id uuid REFERENCES practice_items(id),
    feedback_item_id uuid REFERENCES feedback_items(id) ON DELETE CASCADE,
    prompt_id uuid REFERENCES prompts(id),
    level text CHECK (level IN ('foundation','developing','advanced')),
    reason text,
    order_no integer NOT NULL CHECK (order_no >= 1),
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','done','saved','skipped')),
    completed_at timestamptz,
    CHECK (activity_type <> 'practice' OR practice_item_id IS NOT NULL OR feedback_item_id IS NOT NULL)
);

-- Bản nháp luyện nghe IELTS của học viên (mỗi đề một bản nháp đang làm dở).
CREATE TABLE listening_drafts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    test_id text NOT NULL,
    mode text NOT NULL DEFAULT 'exam' CHECK (mode IN ('practice','exam')),
    layout text NOT NULL DEFAULT 'v2' CHECK (layout IN ('v2','classic')),
    selected_parts smallint[] NOT NULL DEFAULT ARRAY[1,2,3,4]::smallint[]
        CHECK (cardinality(selected_parts) BETWEEN 1 AND 4 AND selected_parts <@ ARRAY[1,2,3,4]::smallint[]),
    active_part_index smallint NOT NULL DEFAULT 0 CHECK (active_part_index BETWEEN 0 AND 3),
    time_limit_minutes smallint CHECK (time_limit_minutes IS NULL OR time_limit_minutes BETWEEN 1 AND 120),
    elapsed_seconds integer NOT NULL DEFAULT 0 CHECK (elapsed_seconds >= 0),
    answers_json jsonb NOT NULL DEFAULT '{}'::jsonb,
    flagged_ids_json jsonb NOT NULL DEFAULT '[]'::jsonb,
    notes text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 10000),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (user_id, test_id)
);

-- Kết quả các lượt thi / luyện nghe IELTS đã nộp (chấm lại trên máy chủ).
CREATE TABLE listening_attempts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    test_id text NOT NULL,
    mode text NOT NULL CHECK (mode IN ('practice','exam')),
    is_full_test boolean NOT NULL DEFAULT true,
    total_correct smallint NOT NULL CHECK (total_correct >= 0),
    total_questions smallint NOT NULL CHECK (total_questions > 0 AND total_correct <= total_questions),
    accuracy_pct smallint NOT NULL CHECK (accuracy_pct BETWEEN 0 AND 100),
    estimated_band numeric(2,1) NOT NULL DEFAULT 0
        CHECK (estimated_band BETWEEN 0 AND 9 AND (estimated_band * 2) = trunc(estimated_band * 2)),
    elapsed_seconds integer NOT NULL DEFAULT 0 CHECK (elapsed_seconds >= 0),
    answers_json jsonb NOT NULL DEFAULT '{}'::jsonb,
    part_scores_json jsonb NOT NULL,
    completed_at timestamptz NOT NULL DEFAULT now()
);

-- Sự kiện học tập, dùng đo mức hoàn thành bài luyện và tỷ lệ quay lại.
CREATE TABLE learning_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    event_type text NOT NULL CHECK (event_type IN ('viewed','started','completed','skipped','helpful')),
    entity text NOT NULL,
    entity_id uuid,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- Nhật ký thao tác quan trọng. Chỉ ghi mã đối tượng, không ghi toàn văn bài viết.
CREATE TABLE audit_logs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid REFERENCES users(id) ON DELETE SET NULL,
    action text NOT NULL,
    entity text NOT NULL,
    entity_id uuid,
    detail_json jsonb,
    created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE writing_sessions ADD FOREIGN KEY (revision_of) REFERENCES submissions(id) ON DELETE SET NULL;

CREATE INDEX idx_accounts_user ON accounts (user_id);
CREATE INDEX idx_sessions_user ON sessions (user_id);
CREATE INDEX idx_verifications_identifier ON verifications (identifier);
CREATE INDEX idx_prompts_pick ON prompts (review_status, topic, question_type, difficulty);
CREATE INDEX idx_prompt_history_user ON prompt_history (user_id, shown_at DESC);
CREATE INDEX idx_sessions_user_status ON writing_sessions (user_id, status);
CREATE INDEX idx_drafts_session ON drafts (session_id, version_no DESC);
CREATE INDEX idx_submissions_user ON submissions (user_id, submitted_at DESC);
CREATE UNIQUE INDEX uq_rubric_single_active ON rubric_versions (is_active) WHERE is_active;
CREATE INDEX idx_runs_submission ON assessment_runs (submission_id, status);
CREATE INDEX idx_runs_queue ON assessment_runs (status, created_at) WHERE status IN ('queued','running');
CREATE INDEX idx_feedback_run ON feedback_items (run_id, priority_rank);
CREATE INDEX idx_attempts_user ON practice_attempts (user_id, status);
CREATE INDEX idx_roadmap_user ON roadmap_plans (user_id, week_start DESC);
CREATE INDEX idx_listening_drafts_user ON listening_drafts (user_id, updated_at DESC);
CREATE INDEX idx_listening_attempts_user ON listening_attempts (user_id, completed_at DESC);
CREATE INDEX idx_listening_attempts_user_test ON listening_attempts (user_id, test_id, completed_at DESC);
CREATE INDEX idx_events_user ON learning_events (user_id, created_at DESC);
CREATE INDEX idx_audit_entity ON audit_logs (entity, entity_id);

-- Bản chụp bất biến: không cho sửa nội dung bài nộp sau khi tạo
CREATE FUNCTION forbid_submission_edit() RETURNS trigger AS $$
BEGIN
    IF NEW.content IS DISTINCT FROM OLD.content
       OR NEW.word_count IS DISTINCT FROM OLD.word_count
       OR NEW.session_id IS DISTINCT FROM OLD.session_id
       OR NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.submitted_at IS DISTINCT FROM OLD.submitted_at THEN
        RAISE EXCEPTION 'submissions là bản chụp bất biến, không được sửa nội dung';
    END IF;
    RETURN NEW;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER trg_submissions_immutable BEFORE UPDATE ON submissions
    FOR EACH ROW EXECUTE FUNCTION forbid_submission_edit();

-- Rubric đã dùng để chấm thì không được sửa cấu hình, chỉ tạo phiên bản mới
CREATE FUNCTION forbid_used_rubric_edit() RETURNS trigger AS $$
BEGIN
    IF NEW.config_json IS DISTINCT FROM OLD.config_json
       AND EXISTS (SELECT 1 FROM assessment_runs WHERE rubric_version_id = OLD.id) THEN
        RAISE EXCEPTION 'Rubric đã dùng để chấm, hãy tạo phiên bản mới';
    END IF;
    RETURN NEW;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER trg_rubric_used_locked BEFORE UPDATE ON rubric_versions
    FOR EACH ROW EXECUTE FUNCTION forbid_used_rubric_edit();

COMMIT;
