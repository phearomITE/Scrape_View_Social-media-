-- SocialPulse Scraper Dashboard D1 Schema (Production — Starts Empty)
-- Columns match CSV/Excel export:
-- Platform, Content Type, Creator, URL, Caption, Views, Likes, Comments, Shares, Saves, Engagement Rate (%), Scraped At (ISO)

CREATE TABLE IF NOT EXISTS tracked_posts (
  id TEXT PRIMARY KEY,
  platform TEXT NOT NULL,
  content_type TEXT NOT NULL DEFAULT 'Video',
  creator TEXT NOT NULL,
  url TEXT NOT NULL UNIQUE,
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
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_tracked_posts_platform ON tracked_posts(platform);
CREATE INDEX IF NOT EXISTS idx_tracked_posts_scraped_at ON tracked_posts(scraped_at DESC);

CREATE TABLE IF NOT EXISTS scrape_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  likes INTEGER NOT NULL DEFAULT 0,
  comments INTEGER NOT NULL DEFAULT 0,
  shares INTEGER NOT NULL DEFAULT 0,
  saves INTEGER NOT NULL DEFAULT 0,
  engagement_rate REAL NOT NULL DEFAULT 0,
  scraped_at TEXT NOT NULL,
  FOREIGN KEY (post_id) REFERENCES tracked_posts(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_scrape_history_post_id ON scrape_history(post_id, scraped_at DESC);
