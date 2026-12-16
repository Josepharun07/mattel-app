CREATE TABLE IF NOT EXISTS activity_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_type text NOT NULL,
  subject_id uuid NOT NULL,
  kind text NOT NULL,
  occurred_on date NOT NULL,
  title text NOT NULL,
  summary text NOT NULL DEFAULT '',
  details text NOT NULL DEFAULT '',
  amount numeric(14, 2),
  quantity numeric(14, 2),
  unit_price numeric(14, 2),
  payment_mode text,
  inventory_item_id uuid REFERENCES inventory_items(id) ON DELETE SET NULL,
  invoice_id uuid REFERENCES invoices(id) ON DELETE SET NULL,
  source_id uuid,
  author_id uuid REFERENCES app_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE INDEX IF NOT EXISTS activity_entries_subject_idx ON activity_entries (subject_type, subject_id) WHERE deleted_at IS NULL;
