CREATE TABLE IF NOT EXISTS campaign_reports (
  id TEXT PRIMARY KEY,
  owner_email TEXT NOT NULL,
  title_red TEXT NOT NULL DEFAULT 'CAMPAIGN REPORT',
  title_black TEXT NOT NULL DEFAULT '',
  subtitle TEXT NOT NULL DEFAULT '',
  footer_khmer TEXT NOT NULL DEFAULT 'ជីប ម៉ុង ហ៊្វូដ អេន ប៊ែវើរីជីស',
  rows_json TEXT NOT NULL DEFAULT '[]',
  images_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_campaign_reports_owner
  ON campaign_reports(owner_email, updated_at DESC);
