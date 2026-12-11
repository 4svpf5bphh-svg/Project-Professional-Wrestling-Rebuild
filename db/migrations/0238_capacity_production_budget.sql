BEGIN;
SET LOCAL lock_timeout = '3s';

-- Existing confirmed and submitted cards retain their production pricing.
ALTER TABLE ppw_booking_drafts
 ADD COLUMN IF NOT EXISTS capacity_production_budget boolean NOT NULL DEFAULT false;


-- A shared show's participants have approved a maximum cost together.
ALTER TABLE ppw_shared_supershows
 ADD COLUMN IF NOT EXISTS capacity_production_budget boolean NOT NULL DEFAULT false;

COMMIT;
