BEGIN;
SET LOCAL lock_timeout='3s';

-- MPR11.9: two more end-of-year honours. PPV of the Year goes to the
-- certified premium event with the best crowd. Promoter of the Year goes to
-- the player-run promotion with the best year. The CHECK only widens, so
-- every existing row stays valid. Re-running is safe. No data is changed.
ALTER TABLE ppw_world_year_honours
 DROP CONSTRAINT IF EXISTS ppw_world_year_honours_category_check;
ALTER TABLE ppw_world_year_honours
 ADD CONSTRAINT ppw_world_year_honours_category_check CHECK(category IN
  ('MATCH','ANGLE','WRESTLER_MEN','WRESTLER_WOMEN','PROMOTION','PPV','PROMOTER'));

COMMIT;
