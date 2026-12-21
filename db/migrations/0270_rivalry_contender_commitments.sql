-- MPR14 M3.7: Extend ppw_story_commitments to support Number One Contender
-- matches (non-title eliminators that grant a certified championship shot
-- commitment within 4 or 8 weeks, either inside a rivalry or standalone).
ALTER TABLE ppw_story_commitments
 DROP CONSTRAINT IF EXISTS ppw_story_commitments_world_id_promotion_id_championship_i_fkey;

DO $$
BEGIN
 IF NOT EXISTS (
  SELECT 1 FROM pg_constraint WHERE conname = 'ppw_story_commitments_championship_fkey'
 ) THEN
  ALTER TABLE ppw_story_commitments
   ADD CONSTRAINT ppw_story_commitments_championship_fkey
   FOREIGN KEY (world_id, promotion_id, championship_id)
   REFERENCES ppw_championships(world_id, promotion_id, championship_id)
   ON DELETE CASCADE;
 END IF;
END $$;

ALTER TABLE ppw_story_commitments
 DROP CONSTRAINT IF EXISTS ppw_story_commitments_kind_check;
ALTER TABLE ppw_story_commitments
 ADD CONSTRAINT ppw_story_commitments_kind_check
 CHECK (kind IN ('LAST_CHANCE', 'RETURN_MATCH', 'NUMBER_ONE_CONTENDER'));

ALTER TABLE ppw_story_commitments
 DROP CONSTRAINT IF EXISTS ppw_story_commitments_check;
ALTER TABLE ppw_story_commitments
 ADD CONSTRAINT ppw_story_commitments_check
 CHECK ((due - made) IN (2, 4, 8));

ALTER TABLE ppw_story_commitments
 ALTER COLUMN programme_id DROP NOT NULL;

ALTER TABLE ppw_story_commitments
 DROP CONSTRAINT IF EXISTS ppw_story_commitments_programme_check;
ALTER TABLE ppw_story_commitments
 ADD CONSTRAINT ppw_story_commitments_programme_check
 CHECK (kind = 'NUMBER_ONE_CONTENDER' OR programme_id IS NOT NULL);
