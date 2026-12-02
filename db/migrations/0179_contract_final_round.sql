-- Pending terms remain private to their proposing promotion. A non-null
-- final week allows settlement at exactly one later World lock.
ALTER TABLE ppw_contract_offers
 ADD COLUMN IF NOT EXISTS final_week_index integer CHECK(final_week_index>=0),
 ADD COLUMN IF NOT EXISTS final_terms_revised boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS ppw_contract_offers_due
 ON ppw_contract_offers(world_id,coalesce(final_week_index,submitted_week_index),person_id)
 WHERE status='PENDING';
