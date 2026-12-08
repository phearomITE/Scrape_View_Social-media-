-- Add specific run_date (YYYY-MM-DD) and target_pages (JSON array of creator/page names)
ALTER TABLE refresh_schedules ADD COLUMN run_date TEXT NOT NULL DEFAULT '';
ALTER TABLE refresh_schedules ADD COLUMN target_pages TEXT NOT NULL DEFAULT '[]';
