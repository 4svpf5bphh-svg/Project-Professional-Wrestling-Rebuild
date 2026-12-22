-- MPR15 batch 2: main event calls, crowd signs and challenge forfeits.
-- Bragging rights only: nothing here feeds money, KP, ratings or results.
BEGIN;
SET LOCAL lock_timeout = '3s';
CREATE TABLE IF NOT EXISTS ppw_main_event_calls (
 world_id text NOT NULL,
 show_id text NOT NULL,
 promotion_id text NOT NULL,
 player_id text NOT NULL,
 target_promotion_id text NOT NULL,
 week_index integer NOT NULL CHECK(week_index>=0),
 slot_id text NOT NULL,
 -- The wrestlers on the chosen side, sorted. A side that changes before the
 -- show no longer matches, so the call is void rather than wrong.
 picked text[] NOT NULL CHECK(cardinality(picked) BETWEEN 1 AND 12),
 called_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(world_id,show_id,promotion_id),
 FOREIGN KEY(world_id,promotion_id) REFERENCES ppw_promotions(world_id,promotion_id) ON DELETE CASCADE,
 FOREIGN KEY(world_id,target_promotion_id) REFERENCES ppw_promotions(world_id,promotion_id) ON DELETE CASCADE,
 FOREIGN KEY(world_id,show_id) REFERENCES ppw_booking_drafts(world_id,draft_id) ON DELETE CASCADE,
 CHECK(promotion_id<>target_promotion_id)
);
CREATE INDEX IF NOT EXISTS ppw_main_event_calls_pair
 ON ppw_main_event_calls(world_id,promotion_id,target_promotion_id,week_index DESC);
CREATE TABLE IF NOT EXISTS ppw_crowd_signs (
 world_id text NOT NULL,
 show_id text NOT NULL,
 promotion_id text NOT NULL,
 player_id text NOT NULL,
 sign text NOT NULL CHECK(length(sign) BETWEEN 1 AND 40),
 raised_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(world_id,show_id,promotion_id),
 FOREIGN KEY(world_id,promotion_id) REFERENCES ppw_promotions(world_id,promotion_id) ON DELETE CASCADE,
 FOREIGN KEY(world_id,show_id) REFERENCES ppw_booking_drafts(world_id,draft_id) ON DELETE CASCADE
);
ALTER TABLE ppw_crowd_signs ADD COLUMN IF NOT EXISTS design text NOT NULL DEFAULT 'CARD' CHECK(length(design) BETWEEN 1 AND 20);
ALTER TABLE ppw_ratings_challenges ADD COLUMN IF NOT EXISTS forfeit text;
ALTER TABLE ppw_ratings_challenges ADD COLUMN IF NOT EXISTS forfeit_show_id text;
ALTER TABLE ppw_ratings_challenges ADD COLUMN IF NOT EXISTS forfeit_name text;
DO $$BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_constraint WHERE conname='ppw_ratings_challenges_forfeit_check') THEN
  ALTER TABLE ppw_ratings_challenges ADD CONSTRAINT ppw_ratings_challenges_forfeit_check
   CHECK((forfeit IS NULL OR forfeit IN ('BANNER','NAME_SHOW'))
    AND (forfeit_name IS NULL OR forfeit='NAME_SHOW' AND length(forfeit_name) BETWEEN 3 AND 40 AND forfeit_show_id IS NOT NULL));
 END IF;
END$$;
COMMIT;
