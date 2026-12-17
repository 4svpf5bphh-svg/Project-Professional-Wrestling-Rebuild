BEGIN;
SET LOCAL lock_timeout = '3s';

ALTER TABLE ppw_founding_promotions ADD COLUMN IF NOT EXISTS opening_report jsonb;
ALTER TABLE ppw_worlds ADD COLUMN IF NOT EXISTS opening_news jsonb;

-- Preparation and competitive Week 1 both use index zero. Final private
-- preparation receipts must remain readable without occupying a new bid slot.
DO $$
DECLARE bid_constraint text;
BEGIN
 SELECT conname INTO bid_constraint FROM pg_constraint
 WHERE conrelid='ppw_sealed_commercial_offers'::regclass AND contype='u'
  AND pg_get_constraintdef(oid)='UNIQUE (world_id, promotion_id, week_index, kind)';
 IF bid_constraint IS NOT NULL THEN
  EXECUTE format('ALTER TABLE ppw_sealed_commercial_offers DROP CONSTRAINT %I',bid_constraint);
 END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS ppw_sealed_commercial_pending_category
 ON ppw_sealed_commercial_offers(world_id,promotion_id,week_index,kind) WHERE status='PENDING';

CREATE UNIQUE INDEX IF NOT EXISTS ppw_sealed_staff_pending_slot
 ON ppw_sealed_staff_offers(world_id,promotion_id,week_index,role,role_slot) WHERE status='PENDING';
DROP INDEX IF EXISTS ppw_sealed_staff_unique_slot;

COMMIT;
