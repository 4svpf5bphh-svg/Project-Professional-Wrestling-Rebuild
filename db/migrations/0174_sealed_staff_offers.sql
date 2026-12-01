BEGIN;
SET LOCAL lock_timeout = '3s';

CREATE TABLE IF NOT EXISTS ppw_sealed_staff_offers (
 world_id text NOT NULL REFERENCES ppw_worlds(world_id) ON DELETE CASCADE,
 offer_id text NOT NULL,
 promotion_id text NOT NULL,
 player_id text NOT NULL,
 week_index integer NOT NULL CHECK(week_index>=0),
 staff_id text NOT NULL,
 staff_name text NOT NULL,
 role text NOT NULL CHECK(length(role)>0),
 weekly_salary bigint NOT NULL CHECK(weekly_salary BETWEEN 1 AND 1000000),
 term_weeks integer NOT NULL CHECK(term_weeks IN (52,104)),
 morale smallint NOT NULL CHECK(morale BETWEEN 0 AND 100),
 status text NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','SIGNED','UNAVAILABLE','EXPIRED')),
 PRIMARY KEY(world_id,offer_id),
 UNIQUE(world_id,promotion_id,week_index,role)
);

CREATE INDEX IF NOT EXISTS ppw_sealed_staff_open
 ON ppw_sealed_staff_offers(world_id,week_index) WHERE status='PENDING';
CREATE INDEX IF NOT EXISTS ppw_sealed_staff_owner
 ON ppw_sealed_staff_offers(world_id,promotion_id,player_id,week_index DESC);

COMMIT;
