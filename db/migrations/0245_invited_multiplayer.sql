BEGIN;

-- Existing Worlds retain a two-manager limit without rewriting any rows.
CREATE TABLE IF NOT EXISTS ppw_world_admission_policy (
 world_id text PRIMARY KEY REFERENCES ppw_worlds(world_id) ON DELETE CASCADE,
 capacity smallint NOT NULL CHECK (capacity BETWEEN 2 AND 5)
);

CREATE TABLE IF NOT EXISTS ppw_world_access (
 world_id text NOT NULL REFERENCES ppw_worlds(world_id) ON DELETE CASCADE,
 player_id text NOT NULL,
 access_id uuid NOT NULL DEFAULT gen_random_uuid(),
 label text NOT NULL CHECK (length(label) BETWEEN 1 AND 48),
 status text NOT NULL CHECK (status IN ('INVITED','ACTIVE','REVOKED')),
 generation integer NOT NULL DEFAULT 1 CHECK (generation > 0),
 activation_hash text,
 activation_expires_at timestamptz,
 access_hash text,
 PRIMARY KEY (world_id,player_id),
 UNIQUE (world_id,access_id),
 CHECK ((status='INVITED')=(activation_hash IS NOT NULL AND activation_expires_at IS NOT NULL)),
 CHECK ((status='ACTIVE')=(access_hash IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS ppw_activation_digest
 ON ppw_world_access(world_id,activation_hash) WHERE status='INVITED';
CREATE UNIQUE INDEX IF NOT EXISTS ppw_world_access_digest
 ON ppw_world_access(world_id,access_hash) WHERE status='ACTIVE';

ALTER TABLE ppw_shared_dark_week_consents
 ADD COLUMN IF NOT EXISTS evidence text,
 ADD COLUMN IF NOT EXISTS recovery_evidence text;
ALTER TABLE ppw_command_receipts ADD COLUMN IF NOT EXISTS request_fingerprint text;

ALTER TABLE ppw_programmes ADD COLUMN IF NOT EXISTS handover_private boolean NOT NULL DEFAULT false;

-- Called only from the World-locked handover command. Keep certified scenes,
-- signed terms, promises and the company's actual assets and operating record.
CREATE OR REPLACE FUNCTION ppw_clear_handover_workspace(wid text,pid text,owner_id text,current_week integer)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
 DELETE FROM ppw_staff_continuity_settings WHERE world_id=wid AND promotion_id=pid;
 DELETE FROM ppw_gorilla_policies WHERE world_id=wid AND promotion_id=pid;
 DELETE FROM ppw_staff_consultations WHERE world_id=wid AND promotion_id=pid AND player_id=owner_id;
 DELETE FROM ppw_booking_skeletons WHERE world_id=wid AND promotion_id=pid AND owner_player_id=owner_id;
 DELETE FROM ppw_right_hand_preferences WHERE world_id=wid AND promotion_id=pid AND player_id=owner_id;
 DELETE FROM ppw_promoter_statements WHERE world_id=wid AND promotion_id=pid AND author_player_id=owner_id AND state='PENDING';

 DELETE FROM ppw_contract_offers WHERE world_id=wid AND promotion_id=pid AND status='PENDING';
 DELETE FROM ppw_contract_date_requests WHERE world_id=wid AND promotion_id=pid AND status='PENDING';
 DELETE FROM ppw_contract_renewal_proposals WHERE world_id=wid AND promotion_id=pid AND status='PENDING';
 UPDATE ppw_delegated_contract_renewals SET status='WITHDRAWN',processed_week_index=current_week
  WHERE world_id=wid AND promotion_id=pid AND owner_player_id=owner_id AND status='QUEUED';
 DELETE FROM ppw_sealed_staff_offers WHERE world_id=wid AND promotion_id=pid AND status='PENDING';
 DELETE FROM ppw_sealed_commercial_offers WHERE world_id=wid AND promotion_id=pid AND status='PENDING';

 DELETE FROM ppw_backstage_partner_replies WHERE world_id=wid AND promotion_id=pid AND player_id=owner_id;
 DELETE FROM ppw_backstage_free_agent_replies WHERE world_id=wid AND promotion_id=pid AND player_id=owner_id;
 DELETE FROM ppw_backstage_staff_disagreements WHERE world_id=wid AND promotion_id=pid AND player_id=owner_id
  AND status='PENDING';
 DELETE FROM ppw_backstage_staff_replies WHERE world_id=wid AND promotion_id=pid AND player_id=owner_id
  AND status='PENDING';
 DELETE FROM ppw_backstage_network_replies WHERE world_id=wid AND promotion_id=pid AND player_id=owner_id
  AND status='PENDING';
 DELETE FROM ppw_backstage_requests r WHERE r.world_id=wid AND r.promotion_id=pid AND r.status='PENDING'
  AND NOT EXISTS(SELECT FROM ppw_backstage_partner_replies reply
   WHERE (reply.world_id,reply.source_request_id)=(r.world_id,r.request_id));

 DELETE FROM ppw_programme_finales WHERE world_id=wid AND promotion_id=pid AND resolved_week_index IS NULL;
 UPDATE ppw_programmes p SET creative_intent=NULL,
  handover_private=NOT EXISTS(SELECT FROM ppw_programme_resolved_activities a
   WHERE (a.world_id,a.promotion_id,a.programme_id)=(p.world_id,p.promotion_id,p.programme_id))
   AND NOT EXISTS(SELECT FROM ppw_programme_match_activities a
   WHERE (a.world_id,a.promotion_id,a.programme_id)=(p.world_id,p.promotion_id,p.programme_id))
 WHERE p.world_id=wid AND p.promotion_id=pid;
 UPDATE ppw_programmes SET status='INACTIVE',ended_week_index=greatest(current_week,started_week_index)
  WHERE world_id=wid AND promotion_id=pid AND handover_private AND status='ACTIVE';
 DELETE FROM ppw_programme_creative_agreements
  WHERE world_id=wid AND promotion_id=pid AND expires_week_index>=current_week;
 DELETE FROM ppw_programme_side_refs a USING ppw_programmes p
  WHERE (a.world_id,a.promotion_id,a.programme_id)=(p.world_id,p.promotion_id,p.programme_id)
   AND p.world_id=wid AND p.promotion_id=pid AND p.handover_private;
 DELETE FROM ppw_programme_participants a USING ppw_programmes p
  WHERE (a.world_id,a.promotion_id,a.programme_id)=(p.world_id,p.promotion_id,p.programme_id)
   AND p.world_id=wid AND p.promotion_id=pid AND p.handover_private;
END;
$$;

COMMIT;
