CREATE TABLE IF NOT EXISTS site_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  kind text NOT NULL,
  title text NOT NULL,
  notes text NOT NULL DEFAULT '',
  starts_on date NOT NULL,
  ends_on date,
  starts_at text NOT NULL DEFAULT '',
  ends_at text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'PLANNED',
  created_by uuid REFERENCES app_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE TABLE IF NOT EXISTS site_activity_assignees (
  activity_id uuid NOT NULL REFERENCES site_activities(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  PRIMARY KEY (activity_id, staff_id)
);

CREATE INDEX IF NOT EXISTS site_activities_starts_on_idx ON site_activities (starts_on);
CREATE INDEX IF NOT EXISTS site_activities_project_idx ON site_activities (project_id);

ALTER TABLE app_users ADD COLUMN IF NOT EXISTS calendar_see_all boolean NOT NULL DEFAULT false;

UPDATE access_roles
SET pages = array_append(pages, 'calendar')
WHERE built_in = true
  AND NOT ('calendar' = ANY(pages));
