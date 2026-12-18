BEGIN;
SET LOCAL lock_timeout = '3s';

-- Widen the championship reign end_reason check to record Right Hand favour
-- agreement expiries explicitly without altering existing historical rows.
DO $$
BEGIN
 IF NOT EXISTS (SELECT FROM pg_constraint
  WHERE conrelid='ppw_championship_reigns'::regclass
   AND conname='ppw_championship_reigns_end_reason_v2') THEN
  ALTER TABLE ppw_championship_reigns ADD CONSTRAINT ppw_championship_reigns_end_reason_v2
   CHECK(end_reason IN ('VOLUNTARY','UNABLE_TO_DEFEND','PROMOTION_DECISION',
    'RETIRED','EXCLUSIVE_DEPARTURE','TEAM_DISSOLVED','FAVOUR_EXPIRED')) NOT VALID;
  ALTER TABLE ppw_championship_reigns DROP CONSTRAINT IF EXISTS ppw_championship_reigns_end_reason_check;
  ALTER TABLE ppw_championship_reigns VALIDATE CONSTRAINT ppw_championship_reigns_end_reason_v2;
 END IF;
END $$;

COMMIT;
