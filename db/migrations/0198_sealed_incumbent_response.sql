ALTER TABLE ppw_contract_offers
 ADD COLUMN IF NOT EXISTS response_contract_id text;

DO $migration$
BEGIN
 IF NOT EXISTS (SELECT FROM pg_constraint
  WHERE conrelid='ppw_contract_offers'::regclass
   AND conname='ppw_contract_response_contract_fk') THEN
  ALTER TABLE ppw_contract_offers ADD CONSTRAINT ppw_contract_response_contract_fk
   FOREIGN KEY (world_id,response_contract_id) REFERENCES ppw_contracts(world_id,contract_id);
 END IF;
END $migration$;

CREATE INDEX IF NOT EXISTS ppw_contract_open_responses
 ON ppw_contract_offers (world_id,response_contract_id,final_week_index)
 WHERE status='PENDING' AND response_contract_id IS NOT NULL;
