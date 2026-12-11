BEGIN;
SET LOCAL lock_timeout = '3s';

-- Existing confirmed and submitted cards retain their production pricing.
ALTER TABLE ppw_booking_drafts
 ADD COLUMN IF NOT EXISTS capacity_production_budget boolean NOT NULL DEFAULT false;

COMMIT;
