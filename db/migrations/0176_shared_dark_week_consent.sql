BEGIN;
SET LOCAL lock_timeout = '3s';

CREATE TABLE IF NOT EXISTS ppw_shared_dark_week_consents (
 world_id text NOT NULL REFERENCES ppw_worlds(world_id) ON DELETE CASCADE,
 year integer NOT NULL CHECK(year>0),
 week integer NOT NULL CHECK(week BETWEEN 1 AND 52),
 promotion_id text NOT NULL,
 player_id text NOT NULL,
 PRIMARY KEY(world_id,year,week,promotion_id,player_id),
 FOREIGN KEY(world_id,promotion_id) REFERENCES ppw_promotions(world_id,promotion_id),
 FOREIGN KEY(world_id,player_id) REFERENCES ppw_memberships(world_id,player_id)
);

COMMIT;
