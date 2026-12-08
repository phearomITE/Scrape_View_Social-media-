-- Multiple user-configured auto-refresh schedules (per owner_email)
CREATE TABLE IF NOT EXISTS refresh_schedules (
  id TEXT PRIMARY KEY,
  owner_email TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT 'Auto Refresh',
  platform TEXT NOT NULL DEFAULT 'all',
  schedule_type TEXT NOT NULL DEFAULT 'daily',
  time_of_day TEXT NOT NULL DEFAULT '08:00',
  interval_minutes INTEGER NOT NULL DEFAULT 360,
  tz_offset_minutes INTEGER NOT NULL DEFAULT 420,
  enabled INTEGER NOT NULL DEFAULT 1,
  last_run_at TEXT NOT NULL DEFAULT '',
  next_run_at TEXT NOT NULL DEFAULT '',
  last_status TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_refresh_schedules_owner ON refresh_schedules(owner_email);
CREATE INDEX IF NOT EXISTS idx_refresh_schedules_due ON refresh_schedules(enabled, next_run_at);
