BEGIN;
SET LOCAL lock_timeout='3s';
ALTER TABLE ppw_promotion_controls
 ADD COLUMN IF NOT EXISTS ai_head_booker_programmes boolean NOT NULL DEFAULT false;
ALTER TABLE ppw_week_continuity_assessments
 ADD COLUMN IF NOT EXISTS ai_head_booker_programmes boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION ppw_clear_head_booker() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NOT NEW.active OR NOT OLD.active OR (OLD.player_id,OLD.promotion_id) IS DISTINCT FROM (NEW.player_id,NEW.promotion_id)
 THEN NEW.ai_head_booker:=false; END IF;
 IF NOT NEW.ai_head_booker THEN NEW.ai_head_booker_programmes:=false; END IF;
 RETURN NEW;
END $$;
COMMIT;
