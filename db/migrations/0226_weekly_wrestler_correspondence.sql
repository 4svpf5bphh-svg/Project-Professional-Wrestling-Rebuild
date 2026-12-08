-- Weekly World Updating wrestler correspondence (incoming messages and replies)
-- with durable per-promotion jobs, publication fencing and deterministic fallback.
ALTER TABLE ppw_backstage_requests
 DROP CONSTRAINT IF EXISTS ppw_backstage_requests_editorial_reply_text_check;

ALTER TABLE ppw_backstage_requests
 ADD COLUMN IF NOT EXISTS editorial_message_text text,
 ADD COLUMN IF NOT EXISTS editorial_message_model text,
 ADD COLUMN IF NOT EXISTS editorial_message_state text,
 ADD COLUMN IF NOT EXISTS editorial_reply_state text,
 ADD COLUMN IF NOT EXISTS editorial_reply_week_index integer;

DO $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='ppw_backstage_requests'::regclass
  AND conname='ppw_backstage_editorial_reply_text_len') THEN
  ALTER TABLE ppw_backstage_requests
   ADD CONSTRAINT ppw_backstage_editorial_reply_text_len
   CHECK (editorial_reply_text IS NULL OR char_length(editorial_reply_text) BETWEEN 20 AND 460);
 END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='ppw_backstage_requests'::regclass
  AND conname='ppw_backstage_editorial_message_text_len') THEN
  ALTER TABLE ppw_backstage_requests
   ADD CONSTRAINT ppw_backstage_editorial_message_text_len
   CHECK (editorial_message_text IS NULL OR char_length(editorial_message_text) BETWEEN 20 AND 460);
 END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='ppw_backstage_requests'::regclass
  AND conname='ppw_backstage_editorial_message_model_check') THEN
  ALTER TABLE ppw_backstage_requests
   ADD CONSTRAINT ppw_backstage_editorial_message_model_check
   CHECK (editorial_message_model IS NULL OR editorial_message_model IN ('gemini-4-hydrogen','gpt-6.1-sol'));
 END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='ppw_backstage_requests'::regclass
  AND conname='ppw_backstage_editorial_message_state_check') THEN
  ALTER TABLE ppw_backstage_requests
   ADD CONSTRAINT ppw_backstage_editorial_message_state_check
   CHECK (editorial_message_state IS NULL OR editorial_message_state IN ('PENDING','READY','FAILED'));
 END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='ppw_backstage_requests'::regclass
  AND conname='ppw_backstage_editorial_reply_state_check') THEN
  ALTER TABLE ppw_backstage_requests
   ADD CONSTRAINT ppw_backstage_editorial_reply_state_check
   CHECK (editorial_reply_state IS NULL OR editorial_reply_state IN ('PENDING','READY','FAILED'));
 END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='ppw_backstage_requests'::regclass
  AND conname='ppw_backstage_editorial_reply_week_check') THEN
  ALTER TABLE ppw_backstage_requests
   ADD CONSTRAINT ppw_backstage_editorial_reply_week_check
   CHECK (editorial_reply_week_index IS NULL OR editorial_reply_week_index >= 0);
 END IF;
END $$;

CREATE INDEX IF NOT EXISTS ppw_backstage_created_window
 ON ppw_backstage_requests(world_id,promotion_id,created_week_index);

CREATE INDEX IF NOT EXISTS ppw_backstage_weekly_reply_receipt
 ON ppw_backstage_requests(world_id,responded_week_index)
 WHERE personality_voice AND decision IS NOT NULL;

CREATE INDEX IF NOT EXISTS ppw_backstage_settled_window
 ON ppw_backstage_requests(world_id,promotion_id,settled_week_index)
 WHERE settled_week_index IS NOT NULL;

CREATE TABLE IF NOT EXISTS ppw_world_update_dialogue_jobs (
 world_id text NOT NULL,
 year integer NOT NULL,
 week integer NOT NULL,
 promotion_id text NOT NULL,
 player_id text NOT NULL,
 state text NOT NULL CHECK (state IN ('WAITING','PROCESSING','READY','FALLBACK')),
 claim_token text,
 claim_until timestamptz,
 PRIMARY KEY (world_id,year,week,promotion_id),
 FOREIGN KEY (world_id,year,week) REFERENCES ppw_world_update_runs(world_id,year,week) ON DELETE CASCADE
);
