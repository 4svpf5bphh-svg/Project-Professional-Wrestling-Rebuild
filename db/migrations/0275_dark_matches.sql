-- MPR15 batch 3: one untelevised match before the broadcast. It lives apart
-- from the card, so running time, ratings and star averages never see it.
BEGIN;
SET LOCAL lock_timeout = '3s';
CREATE TABLE IF NOT EXISTS ppw_dark_matches (
 world_id text NOT NULL,
 show_id text NOT NULL,
 promotion_id text NOT NULL,
 week_index integer NOT NULL CHECK(week_index>=0),
 kind text NOT NULL CHECK(kind IN ('TRYOUT','RETURN')),
 featured_id text NOT NULL,
 opponent_id text NOT NULL CHECK(opponent_id<>featured_id),
 winner_id text NOT NULL CHECK(winner_id IN (featured_id,opponent_id)),
 status text NOT NULL DEFAULT 'PLANNED' CHECK(status IN ('PLANNED','DONE','CALLED_OFF')),
 crowd text CHECK(crowd IN ('LOUD','WARM','QUIET')),
 report text CHECK(length(report)<=900),
 planned_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(world_id,show_id),
 FOREIGN KEY(world_id,show_id) REFERENCES ppw_booking_drafts(world_id,draft_id) ON DELETE CASCADE,
 FOREIGN KEY(world_id,promotion_id) REFERENCES ppw_promotions(world_id,promotion_id) ON DELETE CASCADE,
 FOREIGN KEY(world_id,featured_id) REFERENCES ppw_people(world_id,person_id) ON DELETE CASCADE,
 FOREIGN KEY(world_id,opponent_id) REFERENCES ppw_people(world_id,person_id) ON DELETE CASCADE
);
-- True when the Right Hand chose it, on request or because nobody else did.
ALTER TABLE ppw_dark_matches ADD COLUMN IF NOT EXISTS right_hand boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS ppw_dark_matches_week ON ppw_dark_matches(world_id,week_index);
CREATE INDEX IF NOT EXISTS ppw_dark_matches_featured ON ppw_dark_matches(world_id,featured_id,week_index DESC);
COMMIT;
