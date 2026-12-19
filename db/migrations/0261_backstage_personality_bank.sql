-- MPR11.9 3.6: personality-specific backstage request wording.
-- Requests saved before this migration keep their exact words (false);
-- new requests default to the wider personality bank.
BEGIN;
SET LOCAL lock_timeout = '3s';
ALTER TABLE ppw_backstage_requests ADD COLUMN IF NOT EXISTS personality_bank boolean NOT NULL DEFAULT false;
ALTER TABLE ppw_backstage_requests ALTER COLUMN personality_bank SET DEFAULT true;
COMMIT;
