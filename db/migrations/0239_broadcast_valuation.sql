BEGIN;
SET LOCAL lock_timeout = '3s';

-- A frozen booking has no release identifier. Preserve its audience and
-- distribution rules without rewriting cards, fingerprints or receipts.
ALTER TABLE ppw_booking_drafts
 ADD COLUMN IF NOT EXISTS current_broadcast_valuation boolean NOT NULL DEFAULT false;
ALTER TABLE ppw_booking_drafts
 ALTER COLUMN current_broadcast_valuation SET DEFAULT true;

COMMIT;
