-- SocialPulse Scraper Dashboard D1 Schema & Initial Seed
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
  scrape_source TEXT NOT NULL DEFAULT 'live',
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

-- Initial Seed Dataset
INSERT OR IGNORE INTO tracked_posts (
  id, platform, content_type, creator, url, caption,
  views, likes, comments, shares, saves, engagement_rate,
  last_delta_views, scrape_source, scrape_note, scraped_at
) VALUES
  ('tt_74418923019', 'tiktok', 'Video', '@techpulse.kh', 'https://www.tiktok.com/@techpulse.kh/video/7441892301928374', 'Testing the newest foldable camera setup in Phnom Penh night markets! #TechReview #Cambodia', 482900, 34200, 1180, 2940, 4120, 7.94, 12400, 'seed', 'Sample dataset record', '2026-12-07T10:24:17.037Z'),
  ('yt_9a8b7c6d5e4', 'youtube', 'Video', 'Cambodia Tech Lab', 'https://www.youtube.com/watch?v=9a8b7c6d5e4', 'Building a Full-Stack AI Scraper Dashboard in 20 Minutes (Live Coding)', 214500, 11200, 640, 0, 0, 5.52, 5800, 'seed', 'Sample dataset record', '2026-12-07T10:08:17.037Z'),
  ('fb_10928374651', 'facebook', 'Reel', 'Khmer Street Eats', 'https://www.facebook.com/reel/1092837465192837', '3-minute crispy num banh chok recipe you can make at home this weekend.', 315400, 14850, 920, 3410, 1850, 6.08, 8150, 'seed', 'Sample dataset record', '2026-12-07T09:56:17.037Z'),
  ('tt_74401293847', 'tiktok', 'Video', '@sarah.builds', 'https://www.tiktok.com/@sarah.builds/video/7440129384756102', 'How I automated my client reporting pipeline in 15 lines of code.', 128600, 9410, 412, 1290, 2890, 8.64, 3200, 'seed', 'Sample dataset record', '2026-12-07T09:03:17.037Z'),
  ('fb_88273645190', 'facebook', 'Video Post', 'Mekong Startup Weekly', 'https://fb.watch/vX92kLmP1/', 'Full keynote highlight: Scaling e-commerce logistics across Southeast Asia.', 94200, 2140, 185, 430, 290, 2.92, 950, 'seed', 'Sample dataset record', '2026-12-07T07:38:17.037Z'),
  ('tt_74399182736', 'tiktok', 'Video', '@minimal.desk', 'https://www.tiktok.com/@minimal.desk/video/7439918273645192', '3 hidden macOS productivity shortcuts nobody talks about.', 892300, 78400, 2150, 8420, 15400, 9.97, 41200, 'seed', 'Sample dataset record', '2026-12-07T06:38:17.037Z');
