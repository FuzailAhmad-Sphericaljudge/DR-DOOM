CREATE TABLE IF NOT EXISTS scenarios (
  id text PRIMARY KEY,
  name text NOT NULL,
  workload jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
