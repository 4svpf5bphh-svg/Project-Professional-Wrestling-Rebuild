ALTER TABLE ppw_commercial_deals
 ADD COLUMN IF NOT EXISTS mandate_target double precision CHECK(mandate_target>0 AND mandate_target<=10),
 ADD COLUMN IF NOT EXISTS mandate_progress jsonb;

ALTER TABLE ppw_sealed_commercial_offers
 ADD COLUMN IF NOT EXISTS mandate_target double precision CHECK(mandate_target>0 AND mandate_target<=10);
