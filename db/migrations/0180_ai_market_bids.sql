ALTER TABLE ppw_contract_offers
 ADD COLUMN IF NOT EXISTS ai_bid boolean NOT NULL DEFAULT false,
 ADD COLUMN IF NOT EXISTS ai_bundle_id text;

CREATE INDEX IF NOT EXISTS ppw_ai_contract_offers_due
 ON ppw_contract_offers(world_id,final_week_index,promotion_id)
 WHERE status='PENDING' AND ai_bid;

CREATE INDEX IF NOT EXISTS ppw_pending_ai_bundles
 ON ppw_contract_offers(world_id,submitted_week_index,ai_bundle_id)
 WHERE status='PENDING' AND ai_bundle_id IS NOT NULL;
