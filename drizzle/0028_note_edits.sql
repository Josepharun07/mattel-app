ALTER TABLE record_notes ADD COLUMN IF NOT EXISTS edited_at timestamptz;
ALTER TABLE record_notes ADD COLUMN IF NOT EXISTS edited_by_id uuid REFERENCES app_users(id) ON DELETE SET NULL;
