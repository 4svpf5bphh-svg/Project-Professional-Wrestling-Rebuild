BEGIN;
SET LOCAL lock_timeout='3s';

CREATE TABLE IF NOT EXISTS ppw_booking_skeletons (
 world_id text NOT NULL,
 promotion_id text NOT NULL,
 owner_player_id text NOT NULL,
 skeleton_id text NOT NULL,
 name text NOT NULL CHECK(length(name) BETWEEN 1 AND 48),
 slots jsonb NOT NULL CHECK(jsonb_typeof(slots)='array' AND jsonb_array_length(slots) BETWEEN 1 AND 24),
 PRIMARY KEY(world_id,promotion_id,owner_player_id,skeleton_id),
 FOREIGN KEY(world_id,promotion_id) REFERENCES ppw_promotions(world_id,promotion_id) ON DELETE CASCADE
);
ALTER TABLE ppw_booking_drafts ADD COLUMN IF NOT EXISTS skeleton_plan jsonb;
ALTER TABLE ppw_booking_drafts ADD COLUMN IF NOT EXISTS skeleton_owner_player_id text;

COMMIT;
