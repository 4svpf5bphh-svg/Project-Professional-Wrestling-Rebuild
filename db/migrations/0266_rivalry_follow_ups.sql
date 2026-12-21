BEGIN;
ALTER TABLE ppw_programmes ADD COLUMN IF NOT EXISTS follow_up_to_programme_id text;
DO $$
BEGIN
 IF NOT EXISTS (SELECT FROM pg_constraint
  WHERE conrelid='ppw_programmes'::regclass AND conname='ppw_programmes_follow_up_parent') THEN
  ALTER TABLE ppw_programmes ADD CONSTRAINT ppw_programmes_follow_up_parent
   FOREIGN KEY(world_id,promotion_id,follow_up_to_programme_id)
   REFERENCES ppw_programmes(world_id,promotion_id,programme_id);
 END IF;
END $$;
COMMIT;
