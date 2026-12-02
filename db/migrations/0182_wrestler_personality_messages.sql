-- Preserve the wording of conversations saved before personality voices.
ALTER TABLE ppw_backstage_requests ADD COLUMN IF NOT EXISTS personality_voice boolean NOT NULL DEFAULT false;
ALTER TABLE ppw_backstage_requests ALTER COLUMN personality_voice SET DEFAULT true;
