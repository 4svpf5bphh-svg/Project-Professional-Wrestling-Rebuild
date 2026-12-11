BEGIN;
SET LOCAL lock_timeout = '3s';

-- The first annual review establishes a prospective operating-cost basis.
-- Legacy rows, current obligations and all certified finance stay untouched.
ALTER TABLE ppw_promotion_survival
 ADD COLUMN IF NOT EXISTS overhead_scale_basis numeric;

COMMIT;
