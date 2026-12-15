BEGIN;
SET LOCAL lock_timeout = '3s';
-- Optional seed-time quote basis for the two founding promotions. No backfill
-- or changes to actual earned weekly commercial income in existing Worlds.
ALTER TABLE ppw_promotions
 ADD COLUMN IF NOT EXISTS founding_media_reference bigint,
 ADD COLUMN IF NOT EXISTS founding_sponsor_reference bigint;
DO $founding_reference$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint
  WHERE conrelid='ppw_promotions'::regclass
   AND conname='ppw_founding_commercial_reference_pair') THEN
 ALTER TABLE ppw_promotions ADD CONSTRAINT ppw_founding_commercial_reference_pair
 CHECK ((founding_media_reference IS NULL AND founding_sponsor_reference IS NULL) OR
  (founding_media_reference IS NOT NULL AND founding_sponsor_reference IS NOT NULL
   AND founding_media_reference BETWEEN 1 AND 1000000000
   AND founding_sponsor_reference BETWEEN 1 AND 1000000000));
 END IF;
END;
$founding_reference$;
COMMIT;
