BEGIN;
ALTER TABLE ppw_promotions ADD COLUMN IF NOT EXISTS house_style jsonb,
 ADD COLUMN IF NOT EXISTS booking_philosophy jsonb;
CREATE TABLE IF NOT EXISTS ppw_programme_blueprint_rewards (
 world_id text NOT NULL,
 promotion_id text NOT NULL,
 programme_id text NOT NULL,
 blueprint_id text NOT NULL,
 beat_id text NOT NULL,
 show_id text NOT NULL,
 slot_id text NOT NULL,
 week_index integer NOT NULL CHECK(week_index>=0),
 PRIMARY KEY(world_id,promotion_id,programme_id,blueprint_id,beat_id),
 FOREIGN KEY(world_id,promotion_id,programme_id)
  REFERENCES ppw_programmes(world_id,promotion_id,programme_id) ON DELETE CASCADE
);
COMMIT;
