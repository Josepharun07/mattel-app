ALTER TABLE app_users ADD COLUMN IF NOT EXISTS notes_access boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS record_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_type text NOT NULL,
  subject_id uuid NOT NULL,
  body text NOT NULL,
  hidden boolean NOT NULL DEFAULT false,
  author_id uuid REFERENCES app_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS record_notes_subject_idx ON record_notes (subject_type, subject_id);
