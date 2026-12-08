-- Add original post publication date (ISO timestamp or date string)
ALTER TABLE tracked_posts ADD COLUMN posted_at TEXT NOT NULL DEFAULT '';
