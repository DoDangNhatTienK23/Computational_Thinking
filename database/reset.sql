-- XÓA TOÀN BỘ bảng của dự án (cả lược đồ v1 và v2) để dựng lại. MẤT HẾT DỮ LIỆU.
-- Chỉ chạy khi database chưa có dữ liệu thật.
BEGIN;
DROP TABLE IF EXISTS
  accounts,
  assessment_runs,
  audit_logs,
  criterion_scores,
  drafts,
  feedback_items,
  feedback_ratings,
  learner_skill_states,
  learning_events,
  listening_attempts,
  listening_drafts,
  practice_attempts,
  practice_items,
  prompt_bookmarks,
  prompt_history,
  prompts,
  rate_limits,
  roadmap_activities,
  roadmap_plans,
  rubric_versions,
  sessions,
  skills,
  speaking_attempts,
  speaking_audio,
  submissions,
  users,
  verifications,
  writing_sessions,
  "user", session, account, verification, "rateLimit"
CASCADE;
DROP FUNCTION IF EXISTS forbid_submission_edit() CASCADE;
DROP FUNCTION IF EXISTS forbid_used_rubric_edit() CASCADE;
COMMIT;
