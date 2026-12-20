-- MPR12.1 The player's Right Hand can keep a standing booking approach for the
-- cards it books at World Lock. NULL keeps their own style, as before.
BEGIN;
SET LOCAL lock_timeout = '3s';
ALTER TABLE ppw_promotion_controls ADD COLUMN IF NOT EXISTS ai_head_booker_tone text;
DO $$BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conname='ppw_promotion_controls_ai_head_booker_tone_check') THEN
  ALTER TABLE ppw_promotion_controls ADD CONSTRAINT ppw_promotion_controls_ai_head_booker_tone_check
   CHECK(ai_head_booker_tone IS NULL OR ai_head_booker_tone IN ('BUILD_TO_PPV','WORKRATE','PROTECT_CHAMPION'));
 END IF;
END$$;
COMMIT;
