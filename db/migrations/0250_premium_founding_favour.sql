BEGIN;
SET LOCAL lock_timeout = '3s';

-- This marker authorises the founder's own agreement against exactly one
-- specific home contract. Ordinary and legacy agreements have no marker.
ALTER TABLE ppw_contracts ADD COLUMN IF NOT EXISTS founding_home_contract_id text
 CHECK (founding_home_contract_id IS NULL OR (
  contract_id LIKE 'favour:%' AND family='LIMITED_NON_EXCLUSIVE'
  AND start_week_index=0 AND expires_week_index=9 AND date_entitlement=3
  AND weekly_guarantee=0 AND founding_home_contract_id<>contract_id
 ));
CREATE INDEX IF NOT EXISTS ppw_founding_guest_person
 ON ppw_contracts (world_id,person_id)
 WHERE founding_home_contract_id IS NOT NULL AND status IN ('SIGNED','EXPIRED');

COMMIT;
