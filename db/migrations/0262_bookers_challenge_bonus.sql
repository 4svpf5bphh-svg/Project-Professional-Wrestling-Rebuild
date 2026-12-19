-- MPR12 4.2 The Booker's Challenge: the weekly show reward records any
-- challenge bonus beside the unchanged base amount. Existing grants keep 0.
BEGIN;
SET LOCAL lock_timeout = '3s';
ALTER TABLE ppw_kp_week_grants ADD COLUMN IF NOT EXISTS challenge_bonus integer NOT NULL DEFAULT 0;
DO $$BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conname='ppw_kp_week_grants_challenge_bonus_check') THEN
  ALTER TABLE ppw_kp_week_grants ADD CONSTRAINT ppw_kp_week_grants_challenge_bonus_check
   CHECK(challenge_bonus BETWEEN 0 AND 100);
 END IF;
END$$;
COMMIT;
