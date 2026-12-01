BEGIN;
SET LOCAL lock_timeout = '3s';

CREATE TABLE IF NOT EXISTS ppw_sealed_commercial_offers (
 world_id text NOT NULL REFERENCES ppw_worlds(world_id) ON DELETE CASCADE,
 offer_id text NOT NULL,
 promotion_id text NOT NULL,
 player_id text NOT NULL,
 week_index integer NOT NULL CHECK(week_index>=0),
 kind text NOT NULL CHECK(kind IN ('BROADCAST','SPONSOR')),
 offer_code text NOT NULL,
 agreed_income bigint NOT NULL CHECK(agreed_income>=0),
 reach_increase double precision NOT NULL CHECK(reach_increase BETWEEN 0 AND 100),
 term_weeks integer NOT NULL CHECK(term_weeks>0),
 airing_day smallint CHECK(airing_day BETWEEN 1 AND 7),
 airing_hour smallint CHECK(airing_hour BETWEEN 0 AND 23),
 audience_fit double precision NOT NULL CHECK(audience_fit>=0),
 status text NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','SIGNED','UNAVAILABLE','EXPIRED')),
 PRIMARY KEY(world_id,offer_id),
 UNIQUE(world_id,promotion_id,week_index,kind),
 CHECK ((kind='BROADCAST')=(airing_day IS NOT NULL AND airing_hour IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS ppw_sealed_commercial_open
 ON ppw_sealed_commercial_offers(world_id,week_index) WHERE status='PENDING';
CREATE INDEX IF NOT EXISTS ppw_sealed_commercial_owner
 ON ppw_sealed_commercial_offers(world_id,promotion_id,player_id,week_index DESC);

COMMIT;
