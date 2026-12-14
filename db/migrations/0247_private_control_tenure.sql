BEGIN;

ALTER TABLE ppw_backstage_partner_replies
 ADD COLUMN IF NOT EXISTS handover_private boolean NOT NULL DEFAULT false;
ALTER TABLE ppw_backstage_free_agent_replies
 ADD COLUMN IF NOT EXISTS handover_private boolean NOT NULL DEFAULT false;
ALTER TABLE ppw_backstage_staff_disagreements
 ADD COLUMN IF NOT EXISTS handover_private boolean NOT NULL DEFAULT false;
ALTER TABLE ppw_backstage_staff_replies
 ADD COLUMN IF NOT EXISTS handover_private boolean NOT NULL DEFAULT false;
ALTER TABLE ppw_backstage_network_replies
 ADD COLUMN IF NOT EXISTS handover_private boolean NOT NULL DEFAULT false;
ALTER TABLE ppw_persona_change_requests
 ADD COLUMN IF NOT EXISTS handover_private boolean NOT NULL DEFAULT false;
ALTER TABLE ppw_backstage_requests
 ADD COLUMN IF NOT EXISTS handover_private boolean NOT NULL DEFAULT false;
ALTER TABLE ppw_backstage_memories
 ADD COLUMN IF NOT EXISTS handover_private boolean NOT NULL DEFAULT false;
ALTER TABLE ppw_programme_postshow_directions
 ADD COLUMN IF NOT EXISTS handover_private boolean NOT NULL DEFAULT false;
ALTER TABLE ppw_contract_offers
 ADD COLUMN IF NOT EXISTS handover_private boolean NOT NULL DEFAULT false;
ALTER TABLE ppw_right_hand_packets
 ADD COLUMN IF NOT EXISTS handover_private boolean NOT NULL DEFAULT false;
ALTER TABLE ppw_programme_creative_agreements
 ADD COLUMN IF NOT EXISTS handover_private boolean NOT NULL DEFAULT false;

ALTER TABLE ppw_programmes ADD COLUMN IF NOT EXISTS certified_blueprint_id text;

CREATE OR REPLACE FUNCTION ppw_clear_handover_workspace(wid text,pid text,owner_id text,current_week integer)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
 UPDATE ppw_promotions SET creative_outline='[]' WHERE world_id=wid AND promotion_id=pid AND creative_outline<>'[]';
 DELETE FROM ppw_promotion_spending_plans WHERE world_id=wid AND promotion_id=pid;
 -- Unmaterialized poster artwork is private. Keep the confirmed calendar
 -- and leave certified or still-reserved card assets attached.
 WITH detached AS (
  DELETE FROM ppw_annual_ppv_posters WHERE world_id=wid AND promotion_id=pid
   RETURNING world_id,show_id,asset_id
 )
 UPDATE ppw_ppv_poster_assets asset SET state='QUEUED',cleanup_after=clock_timestamp()
 FROM detached WHERE (asset.world_id,asset.show_id,asset.asset_id)=
  (detached.world_id,detached.show_id,detached.asset_id) AND asset.state='ATTACHED';
 UPDATE ppw_persona_change_requests SET handover_private=true WHERE world_id=wid AND promotion_id=pid AND NOT handover_private;
 UPDATE ppw_backstage_requests SET handover_private=true,
  status=CASE WHEN status='PENDING' THEN 'EXCUSED' ELSE status END
  WHERE world_id=wid AND promotion_id=pid AND NOT handover_private;
 UPDATE ppw_backstage_memories SET handover_private=true WHERE world_id=wid AND promotion_id=pid AND NOT handover_private;
 UPDATE ppw_programme_postshow_directions SET handover_private=true WHERE world_id=wid AND promotion_id=pid AND NOT handover_private;
 UPDATE ppw_contract_offers SET handover_private=true WHERE world_id=wid AND promotion_id=pid AND NOT handover_private
  AND status<>'PENDING';
 UPDATE ppw_right_hand_packets SET handover_private=true WHERE world_id=wid AND promotion_id=pid AND NOT handover_private;
 DELETE FROM ppw_backstage_thread_archives WHERE world_id=wid AND promotion_id=pid;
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

 UPDATE ppw_backstage_partner_replies SET handover_private=true WHERE world_id=wid AND promotion_id=pid AND NOT handover_private;
 UPDATE ppw_backstage_free_agent_replies SET handover_private=true WHERE world_id=wid AND promotion_id=pid AND NOT handover_private;
 UPDATE ppw_backstage_staff_disagreements SET handover_private=true WHERE world_id=wid AND promotion_id=pid AND NOT handover_private;
 UPDATE ppw_backstage_staff_replies SET handover_private=true WHERE world_id=wid AND promotion_id=pid AND NOT handover_private;
 UPDATE ppw_backstage_network_replies SET handover_private=true WHERE world_id=wid AND promotion_id=pid AND NOT handover_private;

 DELETE FROM ppw_programme_finales WHERE world_id=wid AND promotion_id=pid AND resolved_week_index IS NULL;
 UPDATE ppw_programmes p SET
  certified_blueprint_id=coalesce(p.certified_blueprint_id,CASE WHEN p.ai_authored
   AND EXISTS(SELECT FROM ppw_programme_resolved_activities a
    WHERE (a.world_id,a.promotion_id,a.programme_id)=(p.world_id,p.promotion_id,p.programme_id))
   THEN p.creative_intent->>'blueprintId' END),
  creative_intent=NULL,
  handover_private=NOT EXISTS(SELECT FROM ppw_programme_resolved_activities a
   WHERE (a.world_id,a.promotion_id,a.programme_id)=(p.world_id,p.promotion_id,p.programme_id))
   AND NOT EXISTS(SELECT FROM ppw_programme_match_activities a
   WHERE (a.world_id,a.promotion_id,a.programme_id)=(p.world_id,p.promotion_id,p.programme_id))
 WHERE p.world_id=wid AND p.promotion_id=pid;
 UPDATE ppw_programmes SET status='INACTIVE',ended_week_index=greatest(current_week,started_week_index)
  WHERE world_id=wid AND promotion_id=pid AND handover_private AND status='ACTIVE';
 UPDATE ppw_programme_creative_agreements SET handover_private=true
  WHERE world_id=wid AND promotion_id=pid AND NOT handover_private;
 DELETE FROM ppw_programme_side_refs a USING ppw_programmes p
  WHERE (a.world_id,a.promotion_id,a.programme_id)=(p.world_id,p.promotion_id,p.programme_id)
   AND p.world_id=wid AND p.promotion_id=pid AND p.handover_private;
 DELETE FROM ppw_programme_participants a USING ppw_programmes p
  WHERE (a.world_id,a.promotion_id,a.programme_id)=(p.world_id,p.promotion_id,p.programme_id)
   AND p.world_id=wid AND p.promotion_id=pid AND p.handover_private;
END;
$$;

COMMIT;
