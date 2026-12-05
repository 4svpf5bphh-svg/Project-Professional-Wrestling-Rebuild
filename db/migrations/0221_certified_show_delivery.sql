-- A prospective immutable receipt in the existing event economics insert.
-- Older completed events cannot supply all of this evidence and stay NULL.
ALTER TABLE ppw_show_economics ADD COLUMN IF NOT EXISTS programme_delivery jsonb
 CHECK (programme_delivery IS NULL OR jsonb_typeof(programme_delivery)='object');
