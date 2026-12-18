BEGIN;
SET LOCAL lock_timeout='3s';

-- Human-only cosmetic preferences and a write-once presentation snapshot.
-- Legacy promotions use the application default. Legacy results remain NULL.
-- No backfill, triggers, media bytes, or changes to canonical receipt digests.
ALTER TABLE ppw_promotions ADD COLUMN IF NOT EXISTS arena_style jsonb
 CHECK (jsonb_typeof(arena_style) = 'object');
ALTER TABLE ppw_completed_shows ADD COLUMN IF NOT EXISTS arena_snapshot jsonb
 CHECK (jsonb_typeof(arena_snapshot) = 'object');

COMMIT;
