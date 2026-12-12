BEGIN;
SET LOCAL lock_timeout = '3s';

ALTER TABLE ppw_booking_drafts ADD COLUMN IF NOT EXISTS production_level text;
DO $migration$
BEGIN
 IF NOT EXISTS (
  SELECT FROM pg_constraint WHERE conrelid='ppw_booking_drafts'::regclass
   AND conname='ppw_booking_draft_production_level_valid'
 ) THEN
  ALTER TABLE ppw_booking_drafts ADD CONSTRAINT ppw_booking_draft_production_level_valid
   CHECK (production_level IN ('LEAN','PREMIUM'));
 END IF;
END $migration$;

COMMIT;
