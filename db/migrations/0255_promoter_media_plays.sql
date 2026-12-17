BEGIN;
SET LOCAL lock_timeout='3s';

ALTER TABLE ppw_media_plays ADD COLUMN IF NOT EXISTS press jsonb;
ALTER TABLE ppw_media_plays DROP CONSTRAINT IF EXISTS ppw_media_plays_played_week_check;
ALTER TABLE ppw_media_plays ADD CONSTRAINT ppw_media_plays_played_week_check CHECK(
 played_week>=0 OR (played_week=-1 AND kind='PRESS'));
ALTER TABLE ppw_media_plays DROP CONSTRAINT IF EXISTS ppw_media_plays_check;
ALTER TABLE ppw_media_plays DROP CONSTRAINT IF EXISTS ppw_media_plays_due_range;
ALTER TABLE ppw_media_plays ADD CONSTRAINT ppw_media_plays_due_range CHECK(
 due_week BETWEEN played_week AND played_week+CASE WHEN kind='PRESS' THEN 6 ELSE 1 END);
ALTER TABLE ppw_media_plays DROP CONSTRAINT IF EXISTS ppw_media_plays_kind_check;
ALTER TABLE ppw_media_plays ADD CONSTRAINT ppw_media_plays_kind_check CHECK(
 kind IN ('SURPRISE','CHALLENGE','MISDIRECTION','PUBLIC_RECORD','TV_TITLE','TV_SHOWCASE','MYSTERY_DEBUT','PRESS'));
ALTER TABLE ppw_media_plays DROP CONSTRAINT IF EXISTS ppw_media_plays_outcome_check;
ALTER TABLE ppw_media_plays ADD CONSTRAINT ppw_media_plays_outcome_check CHECK(
 outcome IN ('DELIVERED','MISSED','SUBSTANTIATED','MISDIRECTED','EXPOSED','VOID'));
ALTER TABLE ppw_media_plays DROP CONSTRAINT IF EXISTS ppw_media_press_receipt;
ALTER TABLE ppw_media_plays ADD CONSTRAINT ppw_media_press_receipt CHECK(
 (kind='PRESS')=(press IS NOT NULL) AND
 (press IS NULL OR (jsonb_typeof(press)='object' AND octet_length(press::text)<=3200)));
CREATE INDEX IF NOT EXISTS ppw_media_press_pair
 ON ppw_media_plays(world_id,promotion_id,(press->>'targetId'),played_week DESC)
 WHERE kind='PRESS';
CREATE INDEX IF NOT EXISTS ppw_media_press_target_week
 ON ppw_media_plays(world_id,(press->>'targetId'),played_week DESC) WHERE kind='PRESS';
CREATE INDEX IF NOT EXISTS ppw_media_press_world_week
 ON ppw_media_plays(world_id,played_week DESC,promotion_id) WHERE kind='PRESS';

ALTER TABLE ppw_promoter_statements ADD COLUMN IF NOT EXISTS media_week integer;
CREATE UNIQUE INDEX IF NOT EXISTS ppw_promoter_owner_media_week
 ON ppw_promoter_statements(world_id,author_player_id,(coalesce(media_week,(year-1)*52+week-1)))
 WHERE author_player_id IS NOT NULL;
DROP INDEX IF EXISTS ppw_promoter_owner_week;
COMMIT;
