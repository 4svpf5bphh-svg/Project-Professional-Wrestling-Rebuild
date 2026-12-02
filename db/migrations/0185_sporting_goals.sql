CREATE TABLE IF NOT EXISTS ppw_promotion_sporting_goals (
 world_id text NOT NULL,
 promotion_id text NOT NULL,
 goal text NOT NULL CHECK(goal IN ('TV','GATE')),
 start_week_index integer NOT NULL CHECK(start_week_index>=0),
 target_weeks smallint NOT NULL CHECK(target_weeks BETWEEN 1 AND 13),
 PRIMARY KEY(world_id,promotion_id),
 FOREIGN KEY(world_id,promotion_id) REFERENCES ppw_promotions(world_id,promotion_id) ON DELETE CASCADE
);
