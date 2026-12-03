-- The recipient can change after a certified defence. Tournament winners
-- remain immutable in the annual edition's original winner columns.
ALTER TABLE ppw_tournaments ADD COLUMN IF NOT EXISTS opportunity_holder_id text;
DO $$
BEGIN
 IF NOT EXISTS(SELECT FROM pg_constraint WHERE conrelid='ppw_tournaments'::regclass
  AND conname='ppw_tournament_opportunity_holder_fk') THEN
  ALTER TABLE ppw_tournaments ADD CONSTRAINT ppw_tournament_opportunity_holder_fk
   FOREIGN KEY(world_id,opportunity_holder_id) REFERENCES ppw_people(world_id,person_id);
 END IF;
END $$;
