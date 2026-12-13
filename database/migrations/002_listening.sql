-- Migration 002: Thêm bảng lưu bản nháp và lịch sử luyện nghe IELTS (idempotent, không đụng bảng cũ).
-- Chạy trực tiếp trên Supabase SQL Editor hoặc: psql "$DATABASE_URL" -f database/migrations/002_listening.sql

BEGIN;

CREATE TABLE IF NOT EXISTS listening_drafts (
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

CREATE TABLE IF NOT EXISTS listening_attempts (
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

CREATE INDEX IF NOT EXISTS idx_listening_drafts_user ON listening_drafts (user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_listening_attempts_user ON listening_attempts (user_id, completed_at DESC);
CREATE INDEX IF NOT EXISTS idx_listening_attempts_user_test ON listening_attempts (user_id, test_id, completed_at DESC);

COMMIT;
