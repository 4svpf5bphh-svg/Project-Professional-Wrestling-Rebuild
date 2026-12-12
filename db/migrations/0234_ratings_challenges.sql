BEGIN;
SET LOCAL lock_timeout = '3s';

CREATE TABLE IF NOT EXISTS ppw_ratings_challenges (
 world_id text NOT NULL,
 challenge_id text NOT NULL,
 challenger_id text NOT NULL,
 opponent_id text NOT NULL,
 challenger_player_id text NOT NULL,
 opponent_player_id text NOT NULL,
 metric text NOT NULL CHECK(metric IN ('TV','CROWD','ATTENDANCE')),
 preview text NOT NULL,
 invited_week integer NOT NULL CHECK(invited_week>=0),
 start_week integer NOT NULL,
 end_week integer NOT NULL,
 status text NOT NULL CHECK(status IN ('INVITED','ACTIVE','DECLINED','EXPIRED','SETTLED','VOID')),
 closed_week integer,
 challenger_count integer,
 opponent_count integer,
 challenger_average numeric,
 opponent_average numeric,
 PRIMARY KEY(world_id,challenge_id),
 FOREIGN KEY(world_id,challenger_id) REFERENCES ppw_promotions(world_id,promotion_id) ON DELETE CASCADE,
 FOREIGN KEY(world_id,opponent_id) REFERENCES ppw_promotions(world_id,promotion_id) ON DELETE CASCADE,
 CHECK(challenger_id<>opponent_id AND challenger_player_id<>opponent_player_id),
 CHECK(start_week=invited_week+2 AND end_week=start_week+3)
);
CREATE INDEX IF NOT EXISTS ppw_ratings_challenge_due ON ppw_ratings_challenges(world_id,status,end_week)
 WHERE status IN ('INVITED','ACTIVE');
CREATE INDEX IF NOT EXISTS ppw_ratings_challenge_history ON ppw_ratings_challenges(world_id,invited_week DESC,challenge_id);

COMMIT;
