CREATE TABLE IF NOT EXISTS public.devhq_project_notes (
  id uuid PRIMARY KEY,
  project_id uuid NOT NULL REFERENCES public.devhq_projects(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 5000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS devhq_project_notes_history
  ON public.devhq_project_notes(project_id, created_at, id);
DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='devhq_app') THEN
    GRANT SELECT, INSERT ON public.devhq_project_notes TO devhq_app;
  END IF;
END $$;
