CREATE TABLE IF NOT EXISTS ppw_industry_eras (
 world_id text NOT NULL REFERENCES ppw_worlds(world_id) ON DELETE CASCADE,
 started_week_index integer NOT NULL CHECK(started_week_index>=0),
 recorded_week_index integer NOT NULL CHECK(recorded_week_index>=started_week_index),
 ends_week_index integer NOT NULL CHECK(ends_week_index>=recorded_week_index),
 trend text NOT NULL CHECK(trend IN ('TECHNIQUE','SPECTACLE','STORIES','STARS')),
 climate_basis_points smallint NOT NULL CHECK(climate_basis_points BETWEEN -60 AND 60),
 PRIMARY KEY(world_id,started_week_index)
);
ALTER TABLE ppw_show_economics
 ADD COLUMN IF NOT EXISTS era_demand_basis_points smallint CHECK(era_demand_basis_points BETWEEN -140 AND 140);
