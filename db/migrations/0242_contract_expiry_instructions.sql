BEGIN;
SET LOCAL lock_timeout='3s';

CREATE TABLE IF NOT EXISTS ppw_contract_expiry_instructions (
 world_id text NOT NULL,
 promotion_id text NOT NULL,
 owner_player_id text NOT NULL,
 contract_id text NOT NULL,
 source_start_week_index integer NOT NULL CHECK(source_start_week_index>=0),
 PRIMARY KEY(world_id,promotion_id,contract_id,source_start_week_index),
 FOREIGN KEY(world_id,owner_player_id,promotion_id)
  REFERENCES ppw_promotion_controls(world_id,player_id,promotion_id) ON DELETE CASCADE,
 FOREIGN KEY(world_id,contract_id) REFERENCES ppw_contracts(world_id,contract_id) ON DELETE CASCADE
);

ALTER TABLE ppw_contract_renewal_proposals
 ADD COLUMN IF NOT EXISTS withdrawn_for_expiry boolean NOT NULL DEFAULT false;

-- Reactivating the same controller row starts a new tenure.
CREATE OR REPLACE FUNCTION ppw_clear_expiry_instructions() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD.active AND NOT NEW.active THEN
  DELETE FROM ppw_contract_expiry_instructions
   WHERE world_id=OLD.world_id AND promotion_id=OLD.promotion_id
    AND owner_player_id=OLD.player_id;
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER ppw_clear_expiry_instructions AFTER UPDATE OF active ON ppw_promotion_controls
 FOR EACH ROW EXECUTE FUNCTION ppw_clear_expiry_instructions();

COMMIT;
