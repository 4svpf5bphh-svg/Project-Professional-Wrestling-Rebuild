-- Asset records double as the bounded upload-attempt and cleanup ledger.
-- The provider object path is derived from the server-generated UUID.
CREATE TABLE IF NOT EXISTS ppw_ppv_poster_assets (
 world_id text NOT NULL,
 show_id text NOT NULL,
 asset_id uuid NOT NULL,
 promotion_id text NOT NULL,
 player_id text NOT NULL,
 request_id text NOT NULL,
 state text NOT NULL DEFAULT 'PENDING' CHECK (state IN ('PENDING','ATTACHED','QUEUED','DELETED')),
 fit text NOT NULL CHECK (fit IN ('fit','crop')),
 bytes integer CHECK (bytes BETWEEN 1 AND 307200),
 width integer CHECK (width BETWEEN 1 AND 1200),
 height integer CHECK (height BETWEEN 1 AND 1200),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 cleanup_after timestamptz DEFAULT clock_timestamp()+interval '15 minutes',
 PRIMARY KEY (world_id,show_id,asset_id),
 UNIQUE (asset_id),
 FOREIGN KEY (world_id,promotion_id) REFERENCES ppw_promotions(world_id,promotion_id) ON DELETE CASCADE,
 CHECK ((state='ATTACHED')=(cleanup_after IS NULL)),
 CHECK (state<>'ATTACHED' OR (bytes IS NOT NULL AND width IS NOT NULL AND height IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS ppw_poster_player_attempts
 ON ppw_ppv_poster_assets(world_id,player_id,created_at DESC);
CREATE INDEX IF NOT EXISTS ppw_poster_event_attempts
 ON ppw_ppv_poster_assets(world_id,show_id,created_at DESC);
CREATE INDEX IF NOT EXISTS ppw_poster_pending_request
 ON ppw_ppv_poster_assets(world_id,show_id,request_id) WHERE state='PENDING';
CREATE INDEX IF NOT EXISTS ppw_poster_cleanup
 ON ppw_ppv_poster_assets(world_id,promotion_id,cleanup_after,asset_id)
 WHERE state IN ('PENDING','QUEUED');
CREATE INDEX IF NOT EXISTS ppw_poster_prune
 ON ppw_ppv_poster_assets(world_id,promotion_id,cleanup_after,asset_id) WHERE state='DELETED';

ALTER TABLE ppw_booking_drafts
 ADD COLUMN IF NOT EXISTS custom_poster_id uuid;
ALTER TABLE ppw_completed_shows
 ADD COLUMN IF NOT EXISTS custom_poster_id uuid;

DO $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='ppw_booking_drafts'::regclass
  AND conname='ppw_draft_poster_event') THEN
  ALTER TABLE ppw_booking_drafts ADD CONSTRAINT ppw_draft_poster_event
   FOREIGN KEY (world_id,draft_id,custom_poster_id)
   REFERENCES ppw_ppv_poster_assets(world_id,show_id,asset_id);
 END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='ppw_completed_shows'::regclass
  AND conname='ppw_certified_poster_event') THEN
  ALTER TABLE ppw_completed_shows ADD CONSTRAINT ppw_certified_poster_event
   FOREIGN KEY (world_id,show_id,custom_poster_id)
   REFERENCES ppw_ppv_poster_assets(world_id,show_id,asset_id);
 END IF;
END $$;

CREATE OR REPLACE FUNCTION ppw_queue_closed_draft_poster() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 UPDATE ppw_ppv_poster_assets SET state='QUEUED',cleanup_after=clock_timestamp()
 WHERE world_id=OLD.world_id AND show_id=OLD.draft_id AND asset_id=OLD.custom_poster_id
  AND state='ATTACHED'
  AND NOT EXISTS (SELECT 1 FROM ppw_completed_shows
   WHERE world_id=OLD.world_id AND show_id=OLD.draft_id AND custom_poster_id=OLD.custom_poster_id);
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 NEW.custom_poster_id := NULL;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS ppw_queue_cancelled_draft_poster ON ppw_booking_drafts;
CREATE TRIGGER ppw_queue_cancelled_draft_poster BEFORE UPDATE OF status ON ppw_booking_drafts
 FOR EACH ROW WHEN (OLD.custom_poster_id IS NOT NULL AND NEW.status='CANCELLED')
 EXECUTE FUNCTION ppw_queue_closed_draft_poster();
DROP TRIGGER IF EXISTS ppw_queue_deleted_draft_poster ON ppw_booking_drafts;
CREATE TRIGGER ppw_queue_deleted_draft_poster BEFORE DELETE ON ppw_booking_drafts
 FOR EACH ROW WHEN (OLD.custom_poster_id IS NOT NULL)
 EXECUTE FUNCTION ppw_queue_closed_draft_poster();

CREATE OR REPLACE FUNCTION ppw_guard_certified_poster() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 RAISE EXCEPTION 'Certified PPV poster is immutable';
END $$;
DROP TRIGGER IF EXISTS ppw_guard_certified_poster_reference ON ppw_completed_shows;
CREATE TRIGGER ppw_guard_certified_poster_reference BEFORE UPDATE OF custom_poster_id ON ppw_completed_shows
 FOR EACH ROW WHEN (OLD.custom_poster_id IS DISTINCT FROM NEW.custom_poster_id)
 EXECUTE FUNCTION ppw_guard_certified_poster();
