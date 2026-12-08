-- Per-User Data Isolation Migration for tracked_posts
-- Allows each signed-in email account to have its own private tracked links workspace

CREATE TABLE IF NOT EXISTS tracked_posts_new (
  id TEXT PRIMARY KEY,
  owner_email TEXT NOT NULL DEFAULT '',
  platform TEXT NOT NULL,
  content_type TEXT NOT NULL DEFAULT 'Video',
  creator TEXT NOT NULL,
  url TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  views INTEGER NOT NULL DEFAULT 0,
  likes INTEGER NOT NULL DEFAULT 0,
  comments INTEGER NOT NULL DEFAULT 0,
  shares INTEGER NOT NULL DEFAULT 0,
  saves INTEGER NOT NULL DEFAULT 0,
  engagement_rate REAL NOT NULL DEFAULT 0,
  last_delta_views INTEGER NOT NULL DEFAULT 0,
  scrape_source TEXT NOT NULL DEFAULT 'live_html',
  scrape_note TEXT NOT NULL DEFAULT '',
  scraped_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE(owner_email, url)
);

CREATE INDEX IF NOT EXISTS idx_tracked_posts_owner ON tracked_posts_new(owner_email, scraped_at DESC);
CREATE INDEX IF NOT EXISTS idx_tracked_posts_platform_v2 ON tracked_posts_new(owner_email, platform);
