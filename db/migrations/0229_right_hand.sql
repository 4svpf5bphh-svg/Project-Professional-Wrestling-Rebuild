CREATE TABLE IF NOT EXISTS ppw_right_hand_preferences (
 world_id text NOT NULL,
 promotion_id text NOT NULL,
 player_id text NOT NULL,
 character text NOT NULL CHECK (character IN ('BRICK','SYBLE')),
 editorial_opt_in boolean NOT NULL DEFAULT false,
 PRIMARY KEY (world_id,promotion_id,player_id),
 FOREIGN KEY (world_id,promotion_id) REFERENCES ppw_promotions(world_id,promotion_id) ON DELETE CASCADE,
 FOREIGN KEY (world_id,player_id) REFERENCES ppw_memberships(world_id,player_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS ppw_right_hand_packets (
 world_id text NOT NULL,
 promotion_id text NOT NULL,
 player_id text NOT NULL,
 week_index integer NOT NULL CHECK (week_index >= 0),
 evidence jsonb NOT NULL CHECK (jsonb_typeof(evidence)='object' AND octet_length(evidence::text)<=8192),
 character text NOT NULL CHECK (character IN ('BRICK','SYBLE')),
 continuity jsonb CHECK (continuity IS NULL OR octet_length(continuity::text)<=1024),
 editorial_state text NOT NULL DEFAULT 'FALLBACK' CHECK (editorial_state IN ('WAITING','PROCESSING','READY','FALLBACK')),
 claim_token uuid,
 claim_until timestamptz,
 alternate_categories text[] NOT NULL DEFAULT '{}',
 PRIMARY KEY (world_id,promotion_id,player_id,week_index),
 FOREIGN KEY (world_id,promotion_id,player_id)
  REFERENCES ppw_right_hand_preferences(world_id,promotion_id,player_id) ON DELETE CASCADE,
 CHECK ((editorial_state='PROCESSING')=(claim_token IS NOT NULL AND claim_until IS NOT NULL))
);

-- Unreleased candidate: additive for disposable databases rehearsing 0229.
ALTER TABLE ppw_right_hand_packets ADD COLUMN IF NOT EXISTS editorial_copy jsonb NOT NULL DEFAULT '{}'
 CHECK (jsonb_typeof(editorial_copy)='object' AND octet_length(editorial_copy::text)<=16384);

CREATE INDEX IF NOT EXISTS ppw_right_hand_pending_week
 ON ppw_right_hand_packets(world_id,week_index,promotion_id,player_id)
 WHERE editorial_state IN ('WAITING','PROCESSING');

-- One bounded piece of evidence per action surface. The same projection is
-- used to verify a cached recommendation against the current facts.
CREATE OR REPLACE FUNCTION ppw_right_hand_evidence(
 wid text, pid text, yr integer, wk integer
) RETURNS jsonb LANGUAGE sql STABLE AS $function$
 WITH clock AS (SELECT (yr-1)*52+wk-1 AS idx),
 promotion AS (
  SELECT p.tier,p.cash,p.debt,p.financial_distress,p.last_weekly_net,p.staff_grace_until_week_index
  FROM ppw_promotions p WHERE p.world_id=wid AND p.promotion_id=pid AND p.lifecycle='ACTIVE'
 ),
 drafts AS NOT MATERIALIZED (
  SELECT d.draft_id,d.revision,d.show_day,d.venue_id,d.status,d.lock_ready_fingerprint,
   d.booking_expected_demand,d.ticket_strategy,d.booking_class
  FROM ppw_booking_drafts d
  WHERE d.world_id=wid AND d.promotion_id=pid AND d.year=yr AND d.week=wk
   AND d.status IN ('DRAFT','SUBMITTED')
 ), draft AS (
  SELECT * FROM drafts WHERE status='DRAFT' ORDER BY show_day NULLS LAST,draft_id LIMIT 1
 ), book_draft AS (
  SELECT * FROM drafts WHERE status='DRAFT' AND venue_id IS NOT NULL AND lock_ready_fingerprint IS NULL
  ORDER BY show_day NULLS LAST,draft_id LIMIT 1
 ),
 prior_show AS (
  SELECT s.show_id,s.crowd_response,e.attendance,e.expected_demand,
   v.capacity
  FROM ppw_completed_shows s
  LEFT JOIN ppw_show_economics e ON e.world_id=s.world_id AND e.show_id=s.show_id
  LEFT JOIN ppw_booking_drafts d ON d.world_id=s.world_id AND d.draft_id=s.show_id
  LEFT JOIN ppw_venues v ON v.world_id=d.world_id AND v.venue_id=d.venue_id
  WHERE s.world_id=wid AND s.promotion_id=pid
   AND NOT EXISTS(SELECT 1 FROM ppw_shared_supershows shared
    WHERE shared.world_id=s.world_id AND shared.show_id=s.show_id AND shared.status='CERTIFIED')
   AND s.year=CASE WHEN wk=1 THEN yr-1 ELSE yr END AND s.week=CASE WHEN wk=1 THEN 52 ELSE wk-1 END
  ORDER BY d.show_day DESC NULLS LAST,s.show_id LIMIT 8
 ),
 evidence(category,item) AS (
  SELECT 'CONTRACT',to_jsonb(due) FROM (
   SELECT c.contract_id AS id,c.person_id AS person,left(p.name,100) AS name,c.revision,
    c.expires_week_index AS expires,c.remaining_dates AS dates,c.weekly_guarantee AS wage,
    c.appearance_fee AS fee
   FROM ppw_contracts c JOIN ppw_people p USING(world_id,person_id) CROSS JOIN clock
   WHERE c.world_id=wid AND c.promotion_id=pid AND c.status='SIGNED'
    AND c.family IN ('EXCLUSIVE','LIMITED_NON_EXCLUSIVE') AND c.start_week_index<=clock.idx
    AND (c.expires_week_index BETWEEN clock.idx AND clock.idx+4 OR c.remaining_dates=0)
    AND NOT EXISTS(SELECT 1 FROM ppw_contract_offers o
     WHERE o.world_id=wid AND o.promotion_id=pid AND o.person_id=c.person_id AND o.status='PENDING')
    AND NOT EXISTS(SELECT 1 FROM ppw_contract_renewal_proposals n
     WHERE n.world_id=wid AND n.contract_id=c.contract_id AND n.status='PENDING')
    AND NOT EXISTS(SELECT 1 FROM ppw_contract_date_requests n
     WHERE n.world_id=wid AND n.contract_id=c.contract_id AND n.status='PENDING')
    AND NOT EXISTS(SELECT 1 FROM ppw_signed_service_windows n
     WHERE n.world_id=wid AND n.promotion_id=pid AND n.person_id=c.person_id
      AND n.status='SIGNED' AND n.contract_id<>c.contract_id
      AND n.family<>'ONE_OFF' AND (n.family='EXCLUSIVE' OR n.remaining_dates>0)
      AND n.expires_week_index>c.expires_week_index AND n.start_week_index<=c.expires_week_index+1)
   ORDER BY (c.remaining_dates=0) DESC NULLS LAST,c.expires_week_index NULLS LAST,c.contract_id LIMIT 1
  ) due
  UNION ALL
  SELECT 'MEDICAL',to_jsonb(hold) FROM (
   SELECT m.person_id AS id,left(p.name,100) AS name,m.show_id AS incident,m.match_id AS match,
    m.cleared_week_index AS clearance,m.severity
   FROM ppw_medical_absences m JOIN ppw_people p USING(world_id,person_id) CROSS JOIN clock
   WHERE m.world_id=wid AND m.status='ACTIVE' AND m.cleared_week_index>clock.idx
    AND EXISTS(SELECT 1 FROM ppw_contracts c WHERE c.world_id=wid AND c.promotion_id=pid
     AND c.person_id=m.person_id AND c.status='SIGNED'
     AND clock.idx BETWEEN c.start_week_index AND c.expires_week_index)
   ORDER BY m.cleared_week_index DESC,m.person_id,m.show_id,m.match_id LIMIT 1
  ) hold
  UNION ALL
  SELECT 'PROGRAMME',to_jsonb(story) FROM (
   SELECT s.programme_id AS id,s.heat,s.repetition,s.activity_count AS activities,
    md5(coalesce(s.creative_intent::text,'')) AS intent,
    (SELECT jsonb_build_array(f.show_id,f.slot_id,f.payoff)
     FROM ppw_programme_finales f
     WHERE f.world_id=wid AND f.promotion_id=pid AND f.programme_id=s.programme_id
      AND f.resolved_week_index IS NULL) AS planned,
    EXISTS(SELECT 1 FROM ppw_programme_match_activities link
      JOIN ppw_booking_drafts d ON d.world_id=link.world_id AND d.draft_id=link.draft_id
     WHERE link.world_id=wid AND link.promotion_id=pid AND link.programme_id=s.programme_id
      AND d.year=yr AND d.week=wk AND d.status IN ('DRAFT','SUBMITTED')) AS booked,
    (SELECT jsonb_build_array(a.kind,a.crowd_response,a.impact)
     FROM ppw_programme_resolved_activities a
     WHERE a.world_id=wid AND a.promotion_id=pid AND a.programme_id=s.programme_id
      AND a.week_index=clock.idx-1
     ORDER BY a.show_id,a.slot_id LIMIT 1) AS previous,
    (SELECT d.choice FROM ppw_programme_postshow_directions d
     WHERE d.world_id=wid AND d.promotion_id=pid AND d.programme_id=s.programme_id
     ORDER BY d.chosen_week_index DESC,d.show_id,d.slot_id LIMIT 1) AS direction
   FROM ppw_programmes s CROSS JOIN clock
   WHERE s.world_id=wid AND s.promotion_id=pid AND s.status='ACTIVE'
    AND (s.heat>=25 OR s.repetition>0)
   ORDER BY s.heat DESC,s.programme_id LIMIT 1
  ) story
  UNION ALL
  SELECT 'BOOK',jsonb_build_object('id',d.draft_id,'revision',d.revision,'scheduled',d.show_day IS NOT NULL,
   'venue',d.venue_id,'class',d.booking_class,'hasCard',EXISTS(
    SELECT 1 FROM ppw_card_slots s WHERE s.world_id=wid AND s.draft_id=d.draft_id))
  FROM book_draft d
  UNION ALL
  SELECT 'VENUE',jsonb_build_object('id',d.draft_id,'venue',d.venue_id,'name',left(v.name,100),
   'capacity',v.capacity,'cost',v.weekly_hire_cost,'demand',round(d.booking_expected_demand),
   'strategy',d.ticket_strategy)
  FROM draft d LEFT JOIN ppw_venues v ON v.world_id=wid AND v.venue_id=d.venue_id AND v.status='ACTIVE'
  WHERE d.status='DRAFT' AND (v.venue_id IS NULL OR d.booking_expected_demand>v.capacity
   OR d.booking_expected_demand<v.capacity*0.6)
  UNION ALL
  SELECT 'FINANCE',jsonb_build_object('id',pid,'health',p.financial_distress,'cash',p.cash,
   'debt',p.debt,'net',p.last_weekly_net,'plan',jsonb_build_array(plan.weekly_wage_limit,plan.show_talent_limit,plan.cash_reserve))
  FROM promotion p LEFT JOIN ppw_promotion_spending_plans plan ON plan.world_id=wid AND plan.promotion_id=pid
  WHERE p.financial_distress IN ('WATCH','DISTRESSED','CRISIS') OR p.last_weekly_net<0
  UNION ALL
  SELECT 'STAFF',jsonb_build_object('id',pid,'tier',p.tier,'grace',p.staff_grace_until_week_index,
   'roles',coalesce((SELECT jsonb_agg(jsonb_build_object('role',e.role,'roleSlot',e.role_slot) ORDER BY e.role,e.role_slot)
    FROM ppw_staff_employments e CROSS JOIN clock WHERE e.world_id=wid AND e.promotion_id=pid
     AND e.status='ACTIVE' AND clock.idx BETWEEN e.start_week_index AND e.expires_week_index),'[]'),
   'bids',coalesce((SELECT jsonb_agg(b.role ORDER BY b.role,b.role_slot)
    FROM ppw_sealed_staff_offers b CROSS JOIN clock WHERE b.world_id=wid AND b.promotion_id=pid
     AND b.week_index=clock.idx AND b.status='PENDING'),'[]'),
   'vacancies',coalesce((SELECT jsonb_agg(jsonb_build_object('role',recent.role,'roleSlot',recent.role_slot,'endedWeekIndex',recent.ended_week_index)
    ORDER BY recent.role,recent.role_slot) FROM (
     SELECT e.role,e.role_slot,max(e.ended_week_index) AS ended_week_index
     FROM ppw_staff_employments e CROSS JOIN clock WHERE e.world_id=wid AND e.promotion_id=pid
      AND e.status='ENDED' AND e.ended_week_index BETWEEN clock.idx-3 AND clock.idx
     GROUP BY e.role,e.role_slot
    ) recent),'[]'))
  FROM promotion p WHERE p.tier IN ('RISING','NATIONAL','GLOBAL')
  UNION ALL
  SELECT 'RESULTS',jsonb_object_agg(s.show_id,jsonb_build_object('id',s.show_id,'crowd',s.crowd_response,
   'attendance',s.attendance,'demand',s.expected_demand,'capacity',s.capacity,
   'best',b.crowd_response,'bestKind',b.kind))
  FROM prior_show s LEFT JOIN LATERAL (
   SELECT crowd_response,kind FROM (
    SELECT m.crowd_response,m.position,'MATCH' AS kind FROM ppw_completed_show_matches m
    WHERE m.world_id=wid AND m.show_id=s.show_id
    UNION ALL
    SELECT a.crowd_response,a.position,'ANGLE' AS kind FROM ppw_completed_show_segments a
    WHERE a.world_id=wid AND a.show_id=s.show_id
   ) card WHERE crowd_response IS NOT NULL ORDER BY crowd_response DESC,position,kind LIMIT 1
  ) b ON true HAVING count(*)>0
 )
 SELECT coalesce(jsonb_object_agg(category,item),'{}') FROM evidence
$function$;


-- Enrich the weekly snapshot only, not every live desk read. The original
-- evidence function still provides the unchanged stale-recommendation fence.
CREATE OR REPLACE FUNCTION ppw_right_hand_snapshot(wid text,pid text,yr integer,wk integer)
RETURNS jsonb LANGUAGE sql STABLE AS $function$
 WITH original AS MATERIALIZED (
  SELECT ppw_right_hand_evidence(wid,pid,yr,wk) AS data
 ), results AS (
  SELECT jsonb_object_agg(e.key,e.value||jsonb_build_object('highlight',
   CASE WHEN best.slot_id IS NOT NULL THEN jsonb_build_object(
    'position',best.position,'finish',left(best.finish,40),'winnerSide',best.winner_side,
    'weakest',best.weakest,'slotCount',best.slot_count,'cast',coalesce(cast_members.members,'[]'::jsonb))
   END)) AS data
  FROM original o CROSS JOIN LATERAL jsonb_each(coalesce(o.data->'RESULTS','{}')) e
  JOIN ppw_completed_shows s ON s.world_id=wid AND s.promotion_id=pid AND s.show_id=e.key
  LEFT JOIN LATERAL (
   SELECT card.*,min(crowd_response) OVER() AS weakest,count(*) OVER() AS slot_count FROM (
    SELECT m.match_id AS slot_id,m.position,m.crowd_response,m.actual_finish AS finish,m.actual_winner_side AS winner_side
    FROM ppw_completed_show_matches m WHERE m.world_id=wid AND m.show_id=s.show_id
    UNION ALL
    SELECT a.slot_id,a.position,a.crowd_response,a.authored_outcome,NULL::text
    FROM ppw_completed_show_segments a WHERE a.world_id=wid AND a.show_id=s.show_id
   ) card ORDER BY crowd_response DESC,position,slot_id LIMIT 1
  ) best ON true
  LEFT JOIN LATERAL (
   SELECT jsonb_agg(member ORDER BY ord) AS members FROM (
    SELECT jsonb_build_object('name',left(p.name,48),'side',part.value->>'side') AS member,part.ord
    FROM ppw_card_slots slot
    CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(slot.payload->'participants')='array'
     THEN slot.payload->'participants' ELSE '[]'::jsonb END) WITH ORDINALITY part(value,ord)
    JOIN ppw_people p ON p.world_id=slot.world_id AND p.person_id=part.value->>'personId'
    WHERE slot.world_id=wid AND slot.draft_id=s.show_id AND slot.slot_id=best.slot_id
    ORDER BY part.ord LIMIT 4
   ) bounded
  ) cast_members ON true
 ), enriched AS (
  SELECT o.data AS original,CASE WHEN r.data IS NULL THEN o.data
   ELSE jsonb_set(o.data,'{RESULTS}',r.data) END AS data FROM original o CROSS JOIN results r
 )
 SELECT CASE WHEN octet_length(data::text)<=8192 THEN data ELSE original END FROM enriched
$function$;
