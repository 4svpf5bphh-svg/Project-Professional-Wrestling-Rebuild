-- Keep pre-Lock consent distinct from a choice made against a frozen card.
ALTER TABLE ppw_shared_dark_week_consents
 ADD COLUMN IF NOT EXISTS recover_after_lock boolean NOT NULL DEFAULT false;
