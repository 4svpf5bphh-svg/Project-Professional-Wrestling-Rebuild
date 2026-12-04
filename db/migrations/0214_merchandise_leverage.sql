ALTER TABLE ppw_people ADD COLUMN IF NOT EXISTS merchandise_leverage double precision
 CHECK(merchandise_leverage BETWEEN 0 AND 1);
