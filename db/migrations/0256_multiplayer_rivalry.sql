BEGIN;
SET LOCAL lock_timeout='3s';

CREATE TABLE IF NOT EXISTS ppw_multiplayer_rivalry_records(
 world_id text NOT NULL REFERENCES ppw_worlds(world_id) ON DELETE CASCADE,
 promotion_id text NOT NULL,
 tenure_id uuid NOT NULL,
 rival_id text NOT NULL,
 rival_tenure_id uuid NOT NULL,
 week_index integer NOT NULL CHECK(week_index>=0),
 tv smallint CHECK(tv BETWEEN -1 AND 1),
 crowd smallint CHECK(crowd BETWEEN -1 AND 1),
 quality smallint CHECK(quality BETWEEN -1 AND 1),
 premium smallint CHECK(premium BETWEEN -1 AND 1),
 standing smallint CHECK(standing BETWEEN -1 AND 1),
 season_eligible boolean NOT NULL,
 independent_leader boolean NOT NULL,
 PRIMARY KEY(world_id,promotion_id,tenure_id,rival_id,rival_tenure_id,week_index)
);
CREATE INDEX IF NOT EXISTS ppw_multiplayer_rivalry_week
 ON ppw_multiplayer_rivalry_records(world_id,week_index);
CREATE INDEX IF NOT EXISTS ppw_multiplayer_rivalry_standing
 ON ppw_multiplayer_rivalry_records(world_id,promotion_id,tenure_id,rival_id,rival_tenure_id,week_index DESC)
 WHERE standing IS NOT NULL;
CREATE TABLE IF NOT EXISTS ppw_multiplayer_ratings_totals(
 world_id text NOT NULL REFERENCES ppw_worlds(world_id) ON DELETE CASCADE,
 promotion_id text NOT NULL,
 tenure_id uuid NOT NULL,
 rival_id text NOT NULL,
 rival_tenure_id uuid NOT NULL,
 wins integer NOT NULL,
 losses integer NOT NULL,
 draws integer NOT NULL,
 streak integer NOT NULL,
 last_week integer,
 quality_wins integer NOT NULL,
 PRIMARY KEY(world_id,promotion_id,tenure_id,rival_id,rival_tenure_id)
);
CREATE TABLE IF NOT EXISTS ppw_multiplayer_independent_progress(
 world_id text NOT NULL REFERENCES ppw_worlds(world_id) ON DELETE CASCADE,
 player_id text NOT NULL REFERENCES ppw_players(player_id),
 tenure_id uuid NOT NULL,
 eligible_weeks smallint NOT NULL CHECK(eligible_weeks BETWEEN 1 AND 13),
 PRIMARY KEY(world_id,player_id,tenure_id)
);
CREATE TABLE IF NOT EXISTS ppw_multiplayer_rivalry_trophies(
 world_id text NOT NULL REFERENCES ppw_worlds(world_id) ON DELETE CASCADE,
 player_id text NOT NULL REFERENCES ppw_players(player_id),
 trophy_key text NOT NULL,
 earned_week_index integer NOT NULL CHECK(earned_week_index>=0),
 PRIMARY KEY(world_id,player_id,trophy_key)
);
CREATE TABLE IF NOT EXISTS ppw_multiplayer_recruitment_wins(
 world_id text NOT NULL REFERENCES ppw_worlds(world_id) ON DELETE CASCADE,
 winner_id text NOT NULL,
 winner_tenure uuid NOT NULL,
 rival_id text NOT NULL,
 rival_tenure uuid NOT NULL,
 offer_id text NOT NULL,
 week_index integer NOT NULL CHECK(week_index>=0),
 PRIMARY KEY(world_id,offer_id,rival_tenure)
);
CREATE INDEX IF NOT EXISTS ppw_multiplayer_recruitment_win
 ON ppw_multiplayer_recruitment_wins(world_id,winner_id,winner_tenure,week_index);
COMMIT;
