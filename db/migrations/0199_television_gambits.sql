ALTER TABLE ppw_media_plays
 ADD COLUMN IF NOT EXISTS target_show_id text,
 ADD COLUMN IF NOT EXISTS target_day smallint,
 ADD COLUMN IF NOT EXISTS production_cost integer;

ALTER TABLE ppw_media_plays DROP CONSTRAINT IF EXISTS ppw_media_plays_kind_check;
ALTER TABLE ppw_media_plays ADD CONSTRAINT ppw_media_plays_kind_check CHECK(
 kind IN ('SURPRISE','CHALLENGE','MISDIRECTION','PUBLIC_RECORD','TV_TITLE','TV_SHOWCASE','MYSTERY_DEBUT'));

DO $migration$
BEGIN
 IF NOT EXISTS (SELECT FROM pg_constraint WHERE conrelid='ppw_media_plays'::regclass
   AND conname='ppw_media_plays_tv_commitment') THEN
  ALTER TABLE ppw_media_plays ADD CONSTRAINT ppw_media_plays_tv_commitment CHECK(
   (kind IN ('TV_TITLE','TV_SHOWCASE','MYSTERY_DEBUT')
    AND target_show_id IS NOT NULL AND target_day IS NOT NULL AND target_day BETWEEN 1 AND 7
    AND production_cost IS NOT NULL AND production_cost BETWEEN 125 AND 20000
    AND due_week=played_week+1
    AND (person_a IS NOT NULL)=(kind='MYSTERY_DEBUT'))
   OR (kind NOT IN ('TV_TITLE','TV_SHOWCASE','MYSTERY_DEBUT')
    AND target_show_id IS NULL AND target_day IS NULL AND production_cost IS NULL));
 END IF;
END $migration$;
