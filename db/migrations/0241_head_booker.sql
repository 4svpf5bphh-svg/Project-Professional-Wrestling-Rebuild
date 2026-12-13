BEGIN;
SET LOCAL lock_timeout='3s';
-- The choice belongs to this tenure. A later claim starts in manual mode.
ALTER TABLE ppw_promotion_controls ADD COLUMN IF NOT EXISTS ai_head_booker boolean NOT NULL DEFAULT false;
ALTER TABLE ppw_week_continuity_assessments ADD COLUMN IF NOT EXISTS ai_head_booker boolean NOT NULL DEFAULT false;
CREATE OR REPLACE FUNCTION ppw_clear_head_booker() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NOT NEW.active OR NOT OLD.active OR (OLD.player_id,OLD.promotion_id) IS DISTINCT FROM (NEW.player_id,NEW.promotion_id)
 THEN NEW.ai_head_booker:=false; END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER ppw_clear_head_booker BEFORE UPDATE ON ppw_promotion_controls
 FOR EACH ROW EXECUTE FUNCTION ppw_clear_head_booker();
COMMIT;
