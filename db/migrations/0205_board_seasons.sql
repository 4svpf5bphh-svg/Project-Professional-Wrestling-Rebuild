CREATE TABLE IF NOT EXISTS ppw_board_seasons (
 world_id text NOT NULL,
 promotion_id text NOT NULL,
 year integer NOT NULL CHECK(year>0),
 objective text NOT NULL CHECK(objective IN ('OPERATING_SURPLUS','AUDIENCE')),
 status text NOT NULL CHECK(status IN ('ACTIVE','TURNAROUND','ACHIEVED','MISSED','WITHDRAWN')),
 started_week smallint NOT NULL CHECK(started_week BETWEEN 1 AND 39),
 target_weeks smallint NOT NULL CHECK(target_weeks BETWEEN 1 AND 52),
 qualified_weeks smallint NOT NULL DEFAULT 0 CHECK(qualified_weeks BETWEEN 0 AND 52),
 audience_floor numeric(4,1) NOT NULL CHECK(audience_floor BETWEEN 0 AND 100),
 confidence smallint NOT NULL DEFAULT 60 CHECK(confidence BETWEEN 0 AND 100),
 reviewed_week smallint NOT NULL DEFAULT 0 CHECK(reviewed_week BETWEEN 0 AND 52),
 PRIMARY KEY(world_id,promotion_id,year),
 FOREIGN KEY(world_id,promotion_id) REFERENCES ppw_promotions(world_id,promotion_id)
);
CREATE INDEX IF NOT EXISTS ppw_board_seasons_current ON ppw_board_seasons(world_id,year)
 WHERE status IN ('ACTIVE','TURNAROUND');
