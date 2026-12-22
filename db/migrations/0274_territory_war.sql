-- MPR15 batch 3: road trips in weeks off television and the 12-week Territory
-- War scored from ground gained. No money is recorded here or anywhere else.
BEGIN;
SET LOCAL lock_timeout = '3s';
CREATE TABLE IF NOT EXISTS ppw_road_trips (
 world_id text NOT NULL,
 promotion_id text NOT NULL,
 week_index integer NOT NULL CHECK(week_index>=0),
 player_id text NOT NULL,
 market_id text NOT NULL,
 person_id text NOT NULL,
 status text NOT NULL DEFAULT 'PLANNED' CHECK(status IN ('PLANNED','DONE','CALLED_OFF')),
 ground double precision NOT NULL DEFAULT 0 CHECK(ground BETWEEN 0 AND 100),
 clash text CHECK(clash IN ('WON','LOST')),
 story text CHECK(length(story)<=600),
 planned_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(world_id,promotion_id,week_index),
 FOREIGN KEY(world_id,promotion_id) REFERENCES ppw_promotions(world_id,promotion_id) ON DELETE CASCADE,
 FOREIGN KEY(world_id,market_id) REFERENCES ppw_markets(world_id,market_id) ON DELETE CASCADE,
 FOREIGN KEY(world_id,person_id) REFERENCES ppw_people(world_id,person_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS ppw_road_trips_week ON ppw_road_trips(world_id,week_index);
-- How well known each player's promotion was when the season began.
CREATE TABLE IF NOT EXISTS ppw_territory_baselines (
 world_id text NOT NULL,
 season integer NOT NULL CHECK(season>=0),
 promotion_id text NOT NULL,
 market_id text NOT NULL,
 awareness double precision NOT NULL CHECK(awareness BETWEEN 0 AND 100),
 PRIMARY KEY(world_id,season,promotion_id,market_id),
 FOREIGN KEY(world_id,promotion_id) REFERENCES ppw_promotions(world_id,promotion_id) ON DELETE CASCADE,
 FOREIGN KEY(world_id,market_id) REFERENCES ppw_markets(world_id,market_id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS ppw_territory_seasons (
 world_id text NOT NULL REFERENCES ppw_worlds(world_id) ON DELETE CASCADE,
 season integer NOT NULL CHECK(season>=0),
 closed_week integer NOT NULL CHECK(closed_week>=0),
 -- Territories held by each promotion at the end, by promotion id.
 held jsonb NOT NULL,
 winner_promotion_id text,
 stipulation text CHECK(length(stipulation)<=40),
 PRIMARY KEY(world_id,season),
 FOREIGN KEY(world_id,winner_promotion_id) REFERENCES ppw_promotions(world_id,promotion_id) ON DELETE CASCADE
);
COMMIT;
