ALTER TABLE ppw_contract_offers
 ADD COLUMN IF NOT EXISTS ai_bid boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS ppw_ai_contract_offers_due
 ON ppw_contract_offers(world_id,final_week_index,promotion_id)
 WHERE status='PENDING' AND ai_bid;
