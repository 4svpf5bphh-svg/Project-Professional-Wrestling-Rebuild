ALTER TABLE ppw_staff_employments
  ADD COLUMN IF NOT EXISTS role_slot smallint NOT NULL DEFAULT 1;

ALTER TABLE ppw_staff_employments
  DROP CONSTRAINT IF EXISTS ppw_staff_employments_role_slot_check;

ALTER TABLE ppw_staff_employments
  ADD CONSTRAINT ppw_staff_employments_role_slot_check
  CHECK (role_slot = 1 OR (role = 'COMMENTATOR' AND role_slot IN (1, 2)));

DROP INDEX IF EXISTS ppw_one_active_talent_manager;

CREATE UNIQUE INDEX IF NOT EXISTS ppw_one_active_staff_role_slot
  ON ppw_staff_employments(world_id, promotion_id, role, role_slot)
  WHERE status = 'ACTIVE';

ALTER TABLE ppw_sealed_staff_offers
  ADD COLUMN IF NOT EXISTS role_slot smallint NOT NULL DEFAULT 1;

ALTER TABLE ppw_sealed_staff_offers
  DROP CONSTRAINT IF EXISTS ppw_sealed_staff_offers_role_slot_check;

ALTER TABLE ppw_sealed_staff_offers
  ADD CONSTRAINT ppw_sealed_staff_offers_role_slot_check
  CHECK (role_slot = 1 OR (role = 'COMMENTATOR' AND role_slot IN (1, 2)));

DO $$
DECLARE
  legacy_constraint text;
BEGIN
  SELECT c.conname INTO legacy_constraint
  FROM pg_constraint c
  WHERE c.conrelid = 'ppw_sealed_staff_offers'::regclass
    AND c.contype = 'u'
    AND pg_get_constraintdef(c.oid) = 'UNIQUE (world_id, promotion_id, week_index, role)';
  IF legacy_constraint IS NOT NULL THEN
    EXECUTE format('ALTER TABLE ppw_sealed_staff_offers DROP CONSTRAINT %I', legacy_constraint);
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS ppw_sealed_staff_unique_slot
  ON ppw_sealed_staff_offers(world_id, promotion_id, week_index, role, role_slot);

CREATE UNIQUE INDEX IF NOT EXISTS ppw_sealed_staff_unique_person
  ON ppw_sealed_staff_offers(world_id, promotion_id, week_index, staff_id)
  WHERE status = 'PENDING';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'ppw_promotions'
      AND column_name = 'staff_grace_until_week_index'
  ) THEN
    ALTER TABLE ppw_promotions
      ADD COLUMN staff_grace_until_week_index integer;
    UPDATE ppw_promotions p
    SET staff_grace_until_week_index = GREATEST(0, (w.year - 1) * 52 + w.week + 3)
    FROM ppw_worlds w
    WHERE w.world_id = p.world_id
      AND p.lifecycle = 'ACTIVE'
      AND p.tier IN ('RISING', 'NATIONAL', 'GLOBAL');
  END IF;
END $$;
