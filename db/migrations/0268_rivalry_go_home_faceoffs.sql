BEGIN;
ALTER TABLE ppw_programme_resolved_activities
 ADD COLUMN IF NOT EXISTS go_home_faceoff boolean NOT NULL DEFAULT false;
COMMIT;
