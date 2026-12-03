ALTER TABLE ppw_talent_pacts
 ADD COLUMN IF NOT EXISTS programme text NOT NULL DEFAULT 'EXCHANGE'
 CHECK (programme IN ('EXCHANGE','EXCURSION','INVASION'));

ALTER TABLE ppw_talent_pact_terms
 ADD COLUMN IF NOT EXISTS invited_show_id text;
