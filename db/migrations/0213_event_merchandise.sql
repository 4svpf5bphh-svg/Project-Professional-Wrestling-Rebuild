ALTER TABLE ppw_show_economics
 ADD COLUMN IF NOT EXISTS merchandise_gross bigint NOT NULL DEFAULT 0 CHECK(merchandise_gross>=0),
 ADD COLUMN IF NOT EXISTS merchandise_cost bigint NOT NULL DEFAULT 0 CHECK(merchandise_cost BETWEEN 0 AND merchandise_gross);
