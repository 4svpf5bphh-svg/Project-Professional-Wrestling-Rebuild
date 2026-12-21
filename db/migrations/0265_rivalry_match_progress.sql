BEGIN;
ALTER TABLE ppw_programme_resolved_activities
 ADD COLUMN IF NOT EXISTS story_continued boolean NOT NULL DEFAULT false;
COMMIT;
