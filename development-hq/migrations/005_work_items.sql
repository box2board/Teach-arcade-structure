ALTER TABLE public.devhq_tasks
  ADD COLUMN IF NOT EXISTS work_title text,
  ADD COLUMN IF NOT EXISTS assigned_to text,
  ADD COLUMN IF NOT EXISTS pull_request_url text,
  ADD COLUMN IF NOT EXISTS test_plan text,
  ADD COLUMN IF NOT EXISTS review_notes text,
  ADD COLUMN IF NOT EXISTS reviewed_commit text,
  ADD COLUMN IF NOT EXISTS test_decision text
    CHECK (test_decision IN ('passed', 'changes_requested'));
