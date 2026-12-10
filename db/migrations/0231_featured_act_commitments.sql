BEGIN;
SET LOCAL lock_timeout = '3s';

ALTER TABLE ppw_promotions ADD COLUMN IF NOT EXISTS featured_act_person_id text;
ALTER TABLE ppw_promotions ADD COLUMN IF NOT EXISTS featured_act_week_index integer;
ALTER TABLE ppw_promotions ADD COLUMN IF NOT EXISTS featured_act_contacts integer;

DO $migration$
BEGIN
 IF NOT EXISTS (
  SELECT FROM pg_constraint WHERE conrelid='ppw_promotions'::regclass
   AND conname='ppw_featured_act_commitment_valid'
 ) THEN
  ALTER TABLE ppw_promotions ADD CONSTRAINT ppw_featured_act_commitment_valid CHECK (
   (featured_act_person_id IS NULL AND featured_act_week_index IS NULL AND featured_act_contacts IS NULL)
   OR (featured_act_person_id IS NOT NULL AND length(featured_act_person_id) BETWEEN 1 AND 200
    AND featured_act_week_index IS NOT NULL AND featured_act_week_index>=0
    AND featured_act_contacts IS NOT NULL AND featured_act_contacts BETWEEN 1 AND 25000)
  );
 END IF;
END $migration$;

COMMIT;
