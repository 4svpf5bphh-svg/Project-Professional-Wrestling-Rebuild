BEGIN;
SET LOCAL lock_timeout = '3s';

-- Already signed terms and historical offers retain their exact values.
-- MIDCARD is a legacy Mid Card role, with its original contract semantics.
ALTER TABLE ppw_contracts ALTER COLUMN role_expectation SET DEFAULT 'MID_CARD';

COMMIT;
