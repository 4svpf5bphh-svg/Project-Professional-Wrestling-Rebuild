import {creativeAdviceEvidenceSql,creativeAdviceSourcesSql} from "./creative-staff-advice.js";
import {staffPressureSql,staffPressureEvidenceSql} from "./staff-pressure-sql.js";
import {weekDateRangeSql} from "./week-date-sql.js";
/** Private PPW communications from certified World events and employed staff.
 * Only real World evidence may appear; no random text per page view, Groq call, or
 * materialised weekly message row. One bounded SQL read for the full inbox.
 */
import type {SqlRows} from "./world-operations.js";
import {STORY_REACTION_CTES} from "./backstage-story-reactions.js";
import type {TransactionPool} from "./transaction.js";
import {withSqlClient} from "./postgres.js";
import {worldStaff,type WorldStaffMember} from "../domain/world-staff.js";
import {staffDebateVoices,type StaffDebateVoices} from "../domain/backstage-staff-dialogue.js";
import {staffAlertVoice} from "../domain/staff-mail-voice.js";
import {STAFF_DISAGREEMENT_LATERAL_SQL} from "./backstage-staff-disagreements.js";
import {PARTNER_MEDIATION_CANDIDATES_SQL} from "./backstage-partner-replies.js";
import {COMMERCIAL_COMPANIES} from "../domain/commercial-offers.js";
import {validStoryFollowUpChoice,type StoryFollowUpChoice}
 from "../domain/programme-story-follow-up.js";
import type {BackstageCurveballKind,BackstageCurveballStatus} from "../domain/backstage-curveballs.js";
export type WorldMailKind="NETWORK"|"STAFF"|"SCOUT"|"FREE_AGENT"|"LOCKER_ROOM"|"CURVEBALL";
export type WorldMailAction="COMMERCIALS"|"CONTRACTS"|"PROGRAMMES"|"STAFF"|"MARKET";
export interface WorldMail{
 id:string;kind:WorldMailKind;sender:string;subject:string;body:string;
 action:WorldMailAction;createdWeekIndex:number;read:boolean;
 canRespond?:boolean;contentConcern?:boolean;storyChapter?:boolean;adviceProgrammeId?:string;
 storyProgrammeId?:string;storySource?:{
  sourceShowId:string;sourceSlotId:string;sourceWeekIndex:number;
  crowdResponse:number;programmeFormat:"SOLO"|"RELATIONSHIP"|"FACTION"};
 canChooseStoryFollowUp?:boolean;storyFollowUp?:StoryFollowUpChoice;
 canStaffRespond?:boolean;staffResponse?:{decision:"COMMIT"|"DEFER";
  status:"PENDING"|"ACKNOWLEDGED"|"KEPT"|"BROKEN"|"EXCUSED";dueWeekIndex:number};
 networkResponse?:{decision:"COMMIT_RECOVERY"|"COMMIT_STANDARDS"|"STAND_FIRM";
  status:"PENDING"|"ACKNOWLEDGED"|"KEPT"|"BROKEN"|"EXCUSED";dueWeekIndex:number};
 canDisagree?:boolean;
 /** Both participants are actually hired and carry their seeded personalities. */
 staffDebate?:StaffDebateVoices;
 disagreementResponse?:{decision:"PRIORITISE_HEALTH"|"REFRESH_PROGRAMME"|"DEFER";
  status:"PENDING"|"ACKNOWLEDGED"|"KEPT"|"BROKEN"|"EXCUSED";dueWeekIndex:number};
 /** A wrestler's review of a staff commitment that genuinely settled. */
 staffReview?:boolean;
 canPartnerRespond?:boolean;
 partnerResponse?:{decision:"INVITE"|"LEAVE";outcome:"READY"|"CAUTIOUS"|"DECLINED"};
 canFreeAgentRespond?:boolean;
 freeAgentResponse?:{decision:"INVITE"|"PASS";status:"INVITED"|"DECLINED"|"PENDING"|"ACCEPTED"|"REJECTED"|"WITHDRAWN"};
 /** Verified market contact; the dossier and actual offer rules remain authoritative. */
 targetPersonId?:string;
 curveball?:{kind:BackstageCurveballKind;status:BackstageCurveballStatus;
  dueWeekIndex:number;canRespond:boolean;fineAmount?:number;fineSettledAmount?:number|null};
}
interface MailRow extends Record<string,unknown>{
 id:string;kind:WorldMailKind;sender_key:string;subject:string;
 body:string;action:WorldMailAction;created_week_index:number;
 read:boolean;seed:string;target_person_id:string|null;sender_name:string|null;
 curveball_kind?:BackstageCurveballKind|null;curveball_status?:BackstageCurveballStatus|null;
 curveball_due?:number|null;curveball_open?:boolean|null;curveball_fine?:number|null;curveball_fine_settled?:number|null;
 story_chapter?:boolean;story_programme_id?:string|null;
 story_show_id?:string|null;story_slot_id?:string|null;
 story_week_index?:number|null;story_crowd_response?:number|null;
 story_format?:"SOLO"|"RELATIONSHIP"|"FACTION"|null;
 advice_programme_id?:string|null;can_story_follow_up?:boolean;story_follow_up_choice?:string|null;
 can_reply:boolean;content_concern:boolean;can_staff_reply:boolean;
 staff_reply_decision:string|null;staff_reply_status:string|null;
 staff_reply_due_week_index:number|null;
 reply_decision:string|null;reply_status:string|null;reply_due_week_index:number|null;
 free_agent_decision:string|null;free_agent_offer_status:string|null;
 can_free_agent_reply:boolean;can_partner_reply:boolean;staff_review:boolean;
 partner_reply_decision:string|null;partner_reply_outcome:string|null;
 can_disagree:boolean;disagreement_decision:string|null;
 disagreement_status:string|null;disagreement_due_week_index:number|null;
}
/** Shared source selection is also used for validating read receipts.
 * Each CTE is limited to the owner's promotion and a rolling evidence window.
 * Counts come from signed contracts, real roster fatigue and real programmes.
 * Scout leads are a genuine uncontracted person, not an invented inbound offer.
 */
export const WORLD_MAIL_SQL=String.raw`
WITH owner AS MATERIALIZED (
 SELECT w.seed::text AS seed,(w.year-1)*52+w.week-1 AS now,
  w.phase='OPEN' AND w.next_lock_at>clock_timestamp() AS booking_open
 FROM ppw_worlds w
 JOIN ppw_promotion_controls c ON c.world_id=w.world_id
  AND c.promotion_id=$2 AND c.player_id=$3 AND c.active
 JOIN ppw_memberships m ON m.world_id=c.world_id
  AND m.player_id=c.player_id AND m.status='ACTIVE'
 JOIN ppw_promotions p ON p.world_id=c.world_id
  AND p.promotion_id=c.promotion_id AND p.lifecycle='ACTIVE'
 WHERE w.world_id=$1
), network AS (
 SELECT 'NETWORK'::text AS kind,'network:'||n.story_key AS evidence,
  split_part(n.story_key,':',3) AS sender_key,
  n.title AS subject,n.summary AS body,'COMMERCIALS'::text AS action,
  (n.year-1)*52+n.week-1 AS created_week_index,
  NULL::text AS target_person_id,NULL::text AS sender_name
 FROM ppw_world_news_items n JOIN owner o ON true
 WHERE n.world_id=$1 AND n.promotion_id=$2
  AND n.desk='OFFICIAL' AND n.certainty='CONFIRMED'
  AND n.source_kind='EVENT'
  AND n.story_key LIKE 'broadcast:network:%'
  AND ${weekDateRangeSql("n","greatest(0,o.now-12)","o.now")}
 ORDER BY n.year DESC,n.week DESC,n.story_key DESC LIMIT 8
), content_notice AS (
 /* A broadcaster may object to an actually certified hardcore match on
  * its contracted TV programme. A submitted draft alone is not evidence;
  * neither an unplayed match nor a premium PPV can trigger this message. */
 SELECT 'NETWORK'::text AS kind,
  'network-content:'||d.deal_id||':'||done.show_id AS evidence,
  d.offer_code AS sender_key,
  'About the hardcore match on '||coalesce(draft.show_name,'weekly television') AS subject,
  'Your completed programme '||coalesce(draft.show_name,'weekly television')||
   ' included a hardcore-rules match. That is outside the tone we expect '||
   'from our regular television slot. Can we keep hardcore stipulations '||
   'off the next broadcasts?' AS body,
  'COMMERCIALS'::text AS action,
  (done.year-1)*52+done.week-1 AS created_week_index,
  NULL::text AS target_person_id,NULL::text AS sender_name
 FROM owner o
 JOIN ppw_commercial_deals d ON d.world_id=$1 AND d.promotion_id=$2
  AND d.kind='BROADCAST' AND d.status='ACTIVE'
  AND d.start_week_index<=o.now AND d.end_week_index>=o.now
  AND d.offer_code IN ('BROADCAST_STABLE','BROADCAST_TV',
   'BROADCAST_ARCHIVE','BROADCAST_GLOBAL')
 JOIN ppw_completed_shows done ON done.world_id=d.world_id
  AND done.promotion_id=d.promotion_id
 JOIN ppw_booking_drafts draft ON draft.world_id=done.world_id
  AND draft.draft_id=done.show_id AND draft.promotion_id=done.promotion_id
  AND draft.status='SUBMITTED' AND draft.booking_class='REGULAR'
 JOIN ppw_show_economics economics ON economics.world_id=done.world_id
  AND economics.show_id=done.show_id
  AND economics.promotion_id=done.promotion_id AND economics.audience_format='TV'
 WHERE ${weekDateRangeSql("done","greatest(d.start_week_index,o.now-12)","least(d.end_week_index,o.now)")}
  AND EXISTS(
   SELECT 1 FROM ppw_completed_show_matches finished
   JOIN ppw_card_slots slot ON slot.world_id=finished.world_id
    AND slot.draft_id=finished.show_id AND slot.slot_id=finished.match_id
    AND slot.kind='MATCH' AND slot.payload->>'stipulation'='HARDCORE'
   WHERE finished.world_id=done.world_id AND finished.show_id=done.show_id)
 ORDER BY done.year DESC,done.week DESC,done.show_id DESC LIMIT 2
), network_followup AS (
 /* A new inbound response to an actual manager promise. No per-message
  * row or model request: verified settlement plus existing signed deal.
  * Keep source history even if the broadcast agreement has since expired. */
 SELECT 'NETWORK'::text AS kind,
  'network-followup:'||r.mail_id||':'||r.status AS evidence,
  d.offer_code AS sender_key,
  CASE WHEN r.decision='COMMIT_STANDARDS' AND r.status='KEPT'
    THEN 'Our broadcast standards are back on track'
   WHEN r.decision='COMMIT_STANDARDS' AND r.status='BROKEN'
    THEN 'Our content standards review has ended'
   WHEN r.status='KEPT' THEN 'Your television turnaround delivered'
   WHEN r.status='BROKEN' THEN 'The review window has ended'
   ELSE 'Our previous agreement has ended' END AS subject,
  CASE WHEN r.decision='COMMIT_STANDARDS' AND r.status='KEPT'
    THEN 'Your next completed television programme kept hardcore stipulations off our broadcast. We appreciate you respecting the signed tone.'
   WHEN r.decision='COMMIT_STANDARDS' AND r.status='BROKEN'
    THEN 'The three-week review ended without a certified television programme meeting the agreed content standard. We still expect a more restrained weekly broadcast.'
   WHEN r.status='KEPT'
    THEN 'Your latest certified television met our audience target after your commitment. That is the response we wanted to see.'
   WHEN r.status='BROKEN'
    THEN 'The three-week review period ended without a certified on-target television broadcast. We still expect better delivery under the agreement.'
   ELSE
    'The signed network agreement ended before your commitment could be assessed. No further promise is owed under those terms.'
  END AS body,
  'COMMERCIALS'::text AS action,
  r.settled_week_index AS created_week_index,
  NULL::text AS target_person_id,NULL::text AS sender_name
 FROM ppw_backstage_network_replies r
 JOIN ppw_commercial_deals d ON d.world_id=r.world_id AND d.deal_id=r.deal_id
 JOIN owner o ON true
 WHERE r.world_id=$1 AND r.promotion_id=$2 AND r.player_id=$3
  AND r.status IN ('KEPT','BROKEN','EXCUSED')
  AND r.settled_week_index BETWEEN greatest(0,o.now-12) AND o.now
 ORDER BY r.settled_week_index DESC,r.mail_id DESC LIMIT 2
), creative_advice AS MATERIALIZED (
 SELECT e.staff_id,${creativeAdviceEvidenceSql("e","advice")} AS evidence,advice.*
 FROM owner o
 JOIN ppw_staff_employments e ON e.world_id=$1 AND e.promotion_id=$2 AND e.role='CREATIVE'
  AND e.status='ACTIVE' AND o.now BETWEEN e.start_week_index AND e.expires_week_index
 JOIN LATERAL (${creativeAdviceSourcesSql("e.world_id","e.promotion_id","o.now")}) advice ON true
), creative_mail AS (
 SELECT 'STAFF'::text AS kind,a.evidence,a.staff_id AS sender_key,
  'Creative · '||a.cast_names AS subject,
  (CASE WHEN a.show_name IS NOT NULL AND a.kind='MATCH' AND a.winner_side IS NOT NULL
    THEN coalesce(CASE a.winner_side WHEN 'A' THEN a.side_a ELSE a.side_b END,'One side')||' took the last decision at '||a.show_name||'. '
   WHEN a.show_name IS NOT NULL AND a.kind='SEGMENT'
    THEN a.cast_names||' were last on screen together at '||a.show_name||'. '
   WHEN a.show_name IS NOT NULL THEN 'The latest match at '||a.show_name||' left the issue open. '
   ELSE 'I''d give '||a.cast_names||' a clear next chapter. ' END)||
   (CASE a.issue
    WHEN 'AVAILABILITY' THEN a.unavailable||' can''t work the target date under the current roster and contract situation. Give the available side a short solo interview and hold the confrontation until the roster can deliver it.'
    WHEN 'TITLE_CHANGE' THEN a.champion||' has just taken '||a.title_name||
     '. Open with a championship celebration and let the other side interrupt with a challenge. The audience can see who wants the belt before you settle any title match.'
    WHEN 'TENSION' THEN 'The last scene put pressure on their alliance. Give the aggrieved side a specific choice on air. If you want the split, make their response the betrayal the crowd has been waiting for.'
    WHEN 'PAYOFF' THEN 'The audience is still with this. Give them a decisive finish and let the winner move on to a new issue.'
    WHEN 'STALLED' THEN 'The programme has gone quiet. Give the available cast a short confrontation that spells out what they want, then decide whether it has earned a payoff.'
    ELSE CASE WHEN a.kind='MATCH' AND a.winner_side IS NOT NULL
     THEN coalesce(CASE a.winner_side WHEN 'A' THEN a.side_b ELSE a.side_a END,'The other side')||
      ' needs an answer to that result. Use a short challenge before committing another match. If they meet again, give the stipulation a reason to matter.'
     WHEN a.programme_format IN ('SOLO','RELATIONSHIP','FACTION')
     THEN 'The same beat is wearing out. Put a choice or a visible consequence on screen so the next scene changes how the cast relates.'
     ELSE 'Another straight rematch will cover the same ground. Give the two sides a different question to settle, or use the next meeting to finish the rivalry.' END
   END)||
   CASE WHEN a.upcoming IS NULL OR a.issue='AVAILABILITY' THEN ''
    ELSE ' Give that beat room at '||a.upcoming||'.' END AS body,
  'PROGRAMMES'::text AS action,a.created_week AS created_week_index,
  NULL::text AS target_person_id,NULL::text AS sender_name
 FROM creative_advice a
), staff AS (
 SELECT 'STAFF'::text AS kind,
  ${staffPressureEvidenceSql("e","pressure")} AS evidence,e.staff_id AS sender_key,
  CASE e.role WHEN 'TALENT_MANAGER' THEN 'Contract renewals need a look'
   ELSE 'The roster needs a breather' END AS subject,
  CASE e.role WHEN 'TALENT_MANAGER' THEN 'I''d start with '||pressure.names||
   '. There '||(CASE WHEN pressure.issue_count=1 THEN 'is one deal' ELSE 'are '||pressure.issue_count||' deals' END)||
   ' approaching the end of term. Tell me which one to work on in Contracts and how much room I have on terms. The wrestlers still decide.'
   ELSE pressure.names||(CASE WHEN pressure.issue_count=1 THEN ' is' ELSE ' and the rest of the group are' END)||
   ' carrying heavy fatigue. I''d lighten their next card before we ask for another long match.' END AS body,
  CASE e.role WHEN 'TALENT_MANAGER' THEN 'CONTRACTS' ELSE 'STAFF' END AS action,
  o.now AS created_week_index,NULL::text AS target_person_id,NULL::text AS sender_name
 FROM owner o JOIN ppw_staff_employments e ON e.world_id=$1 AND e.promotion_id=$2 AND e.status='ACTIVE'
 JOIN LATERAL (${staffPressureSql("e","o.now","$3")}) pressure ON true
 WHERE o.now BETWEEN e.start_week_index AND e.expires_week_index
  AND e.role IN ('TALENT_MANAGER','MEDICAL')
 ORDER BY e.role,e.employment_id LIMIT 8
), staff_followup AS (
 /* A new inbound staff check-in after a genuine manager commitment.
  * The original staff alert can disappear after the issue is solved,
  * but this follow-up stays visible for the bounded 13-week inbox window. */
 SELECT 'STAFF'::text AS kind,
  'staff-followup:'||r.mail_id||':'||r.status AS evidence,
  r.staff_id AS sender_key,
  CASE WHEN r.role='TALENT_MANAGER' AND r.status='KEPT'
     THEN 'Renewal offers have been prepared'
   WHEN r.role='TALENT_MANAGER' AND r.status='BROKEN'
     THEN 'No renewal proposals were prepared'
   WHEN r.role='MEDICAL' AND r.status='KEPT'
     THEN 'The workload changes helped'
   WHEN r.role='MEDICAL' AND r.status='BROKEN'
     THEN 'Fatigue is still a concern'
   WHEN r.role='CREATIVE' AND r.status='KEPT'
     THEN 'The storylines have moved forward'
   WHEN r.role='CREATIVE' AND r.status='BROKEN'
     THEN 'We still need a creative change'
   ELSE 'Staffing circumstances have changed' END AS subject,
  CASE WHEN r.status='EXCUSED'
    THEN 'My appointment ended before the commitment could be assessed. No unmet promise has been recorded.'
   WHEN r.role='TALENT_MANAGER' AND r.status='KEPT'
    THEN 'We prepared at least one genuine unchanged-terms renewal proposal under your delegation. The wrestler decides whether to accept; check Contracts for the actual answer.'
   WHEN r.role='TALENT_MANAGER'
    THEN 'The three-week review ended without an eligible renewal proposal being prepared. Check your staff permissions and expiring contracts.'
   WHEN r.role='MEDICAL' AND r.status='KEPT'
    THEN 'The current contracted roster has nobody at the high-fatigue warning threshold. That is a better workload to manage.'
   WHEN r.role='MEDICAL'
    THEN 'The review period ended and some of the current contracted roster are still over the high-fatigue threshold. We should rethink their bookings.'
   WHEN r.status='KEPT'
    THEN 'The repetitive active programmes have been refreshed or concluded. Creative has something new to work with.'
   ELSE
    'The review period is up and some active rivalries are still repeating without progress. We need a new creative direction.'
  END AS body,
  CASE WHEN r.role='TALENT_MANAGER' THEN 'CONTRACTS'::text
   WHEN r.role='MEDICAL' THEN 'STAFF'::text
   ELSE 'PROGRAMMES'::text END AS action,
  r.settled_week_index AS created_week_index,
  NULL::text AS target_person_id,NULL::text AS sender_name
 FROM ppw_backstage_staff_replies r
 JOIN owner o ON true
 WHERE r.world_id=$1 AND r.promotion_id=$2 AND r.player_id=$3
  AND r.status IN ('KEPT','BROKEN','EXCUSED')
  AND r.settled_week_index BETWEEN greatest(0,o.now-12) AND o.now
 ORDER BY r.settled_week_index DESC,r.mail_id DESC LIMIT 2
), staff_disagreement AS (
 SELECT 'STAFF'::text AS kind,
  'staff-dispute:'||issue.medical_id||':'||issue.creative_id||':'||
   issue.programme_id||':'||issue.person_id||':'||floor(o.now/4)::integer AS evidence,
  issue.medical_staff_id AS sender_key,
  'Medical and Creative see '||issue.name||' differently' AS subject,
  CASE WHEN issue.previously_deferred THEN
   'Four weeks after you asked us to revisit this, '||issue.name||
   ' still has fatigue at '||round(issue.fatigue)::integer||
   ' and their active programme has repeated '||issue.repetition||
   ' times. Medical and Creative still disagree. Will you make a commitment now?'
   ELSE
   issue.name||' has fatigue at '||round(issue.fatigue)::integer||
   ' while their active programme has repeated '||issue.repetition||
   ' times. Medical wants a lighter workload. Creative needs the programme '||
   'to move forward. Which should we prioritise?' END AS body,
  'STAFF'::text AS action,
  greatest(0,(o.now/4)*4)::integer AS created_week_index,
  issue.person_id AS target_person_id,issue.creative_staff_id AS sender_name
 FROM owner o JOIN LATERAL (${STAFF_DISAGREEMENT_LATERAL_SQL}) issue ON true
), staff_disagreement_answered AS (
 /* A commitment must remain readable even when the qualifying condition
  * disappears. Reconstruct the original deterministic message identity
  * from its certified reply, never materialise another inbox message row. */
 SELECT 'STAFF'::text AS kind,
  'staff-dispute:'||r.medical_employment_id||':'||
   r.creative_employment_id||':'||r.programme_id||':'||r.person_id||':'||
   floor(r.responded_week_index/4)::integer AS evidence,
  medical.staff_id AS sender_key,
  'Medical and Creative see '||person.name||' differently' AS subject,
  'You answered our disagreement about '||person.name||
   '. The real roster workload and programme progress determine the outcome.' AS body,
  'STAFF'::text AS action,
  greatest(0,(r.responded_week_index/4)*4)::integer AS created_week_index,
  r.person_id AS target_person_id,creative.staff_id AS sender_name
 FROM ppw_backstage_staff_disagreements r JOIN owner o ON true
 JOIN ppw_staff_employments medical ON medical.world_id=r.world_id
  AND medical.employment_id=r.medical_employment_id
 JOIN ppw_staff_employments creative ON creative.world_id=r.world_id
  AND creative.employment_id=r.creative_employment_id
 JOIN ppw_people person ON person.world_id=r.world_id
  AND person.person_id=r.person_id
 WHERE r.world_id=$1 AND r.promotion_id=$2 AND r.player_id=$3
  AND r.status IN ('PENDING','ACKNOWLEDGED')
  AND r.responded_week_index BETWEEN greatest(0,o.now-12) AND o.now
 ORDER BY r.responded_week_index DESC,r.mail_id DESC LIMIT 2
), staff_dispute_followup AS (
 SELECT 'STAFF'::text AS kind,
  'staff-dispute-followup:'||r.mail_id||':'||r.status AS evidence,
  CASE WHEN r.decision='PRIORITISE_HEALTH' THEN medical.staff_id
   ELSE creative.staff_id END AS sender_key,
  CASE WHEN r.status='EXCUSED' THEN 'Our staff review closed'
   WHEN r.decision='PRIORITISE_HEALTH' AND r.status='KEPT'
    THEN 'The workload concern has eased'
   WHEN r.decision='REFRESH_PROGRAMME' AND r.status='KEPT'
    THEN 'Creative found a new direction'
   ELSE 'The staff disagreement remains unresolved' END AS subject,
  CASE WHEN r.status='EXCUSED'
    THEN 'The staff appointments or the wrestler contract ended before this could be assessed.'
   WHEN r.decision='PRIORITISE_HEALTH' AND r.status='KEPT'
    THEN 'The wrestler''s actual fatigue dropped below our medical warning level. The commitment was met.'
   WHEN r.decision='REFRESH_PROGRAMME' AND r.status='KEPT'
    THEN 'The active programme was actually refreshed or concluded. The creative commitment was met.'
   WHEN r.decision='PRIORITISE_HEALTH'
    THEN 'The three-week review ended with the wrestler still at high fatigue.'
   ELSE 'The three-week review ended without a genuine programme refresh or conclusion.' END AS body,
  CASE WHEN r.decision='PRIORITISE_HEALTH' THEN 'STAFF'::text
   ELSE 'PROGRAMMES'::text END AS action,
  r.settled_week_index AS created_week_index,
  r.person_id AS target_person_id,NULL::text AS sender_name
 FROM ppw_backstage_staff_disagreements r JOIN owner o ON true
 JOIN ppw_staff_employments medical ON medical.world_id=r.world_id
  AND medical.employment_id=r.medical_employment_id
 JOIN ppw_staff_employments creative ON creative.world_id=r.world_id
  AND creative.employment_id=r.creative_employment_id
 WHERE r.world_id=$1 AND r.promotion_id=$2 AND r.player_id=$3
  AND r.status IN ('KEPT','BROKEN','EXCUSED')
  AND r.settled_week_index BETWEEN greatest(0,o.now-12) AND o.now
 ORDER BY r.settled_week_index DESC,r.mail_id DESC LIMIT 2
), staff_dispute_counterpoint AS (
 /* The OTHER actually employed specialist has their own response to a
  * certified decision. No additional staff event row or morale modification;
  * this remains part of the original bounded owner-scoped World mail read. */
 SELECT 'STAFF'::text AS kind,
  'staff-dispute-counterpoint:'||r.mail_id||':'||r.status AS evidence,
  CASE WHEN r.decision='PRIORITISE_HEALTH' THEN creative.staff_id
   ELSE medical.staff_id END AS sender_key,
  CASE WHEN r.decision='PRIORITISE_HEALTH'
   THEN 'Creative after the staff review'
   ELSE 'Medical after the staff review' END AS subject,
  CASE
   WHEN r.status='EXCUSED' THEN
    'The appointment or contract ended before this dispute could be assessed. No promise was judged.'
   WHEN r.decision='PRIORITISE_HEALTH' AND r.status='KEPT' THEN
    'The actual fatigue dropped below the medical warning level. I welcome that. Creative still needs a meaningful next chapter whenever the wrestler is ready.'
   WHEN r.decision='PRIORITISE_HEALTH' THEN
    'Medical committed to a safer workload, but the three-week review found fatigue still above the warning level. We should rethink how this storyline can progress.'
   WHEN r.status='KEPT' THEN
    'Creative genuinely refreshed or concluded the programme. That is progress, but it does not prove the wrestler has recovered. Please check their actual fatigue.'
   ELSE
    'The promised programme change did not happen by the deadline. I still want the wrestler''s condition considered before another demanding match.'
  END AS body,
  CASE WHEN r.decision='PRIORITISE_HEALTH' THEN 'PROGRAMMES'::text
   ELSE 'STAFF'::text END AS action,
  r.settled_week_index AS created_week_index,
  r.person_id AS target_person_id,NULL::text AS sender_name
 FROM ppw_backstage_staff_disagreements r JOIN owner o ON true
 JOIN ppw_staff_employments medical ON medical.world_id=r.world_id
  AND medical.employment_id=r.medical_employment_id
 JOIN ppw_staff_employments creative ON creative.world_id=r.world_id
  AND creative.employment_id=r.creative_employment_id
 WHERE r.world_id=$1 AND r.promotion_id=$2 AND r.player_id=$3
  AND r.decision IN ('PRIORITISE_HEALTH','REFRESH_PROGRAMME')
  AND r.status IN ('KEPT','BROKEN','EXCUSED')
  AND r.settled_week_index BETWEEN greatest(0,o.now-12) AND o.now
 ORDER BY r.settled_week_index DESC,r.mail_id DESC LIMIT 2
), staff_wrestler_review AS (
 /* The ACTUAL affected wrestler weighs in only after a verified staff
  * commitment has settled. This is a stable, owner-private commentary
  * on the completed review, never a new match, booking or trust mutation. */
 SELECT 'LOCKER_ROOM'::text AS kind,
  'staff-wrestler-review:'||r.mail_id||':'||r.status AS evidence,
  wrestler.person_id AS sender_key,
  'About that staff meeting'::text AS subject,
  CASE
   WHEN r.decision='PRIORITISE_HEALTH' AND r.status='KEPT' THEN
    'You backed Medical when the workload was getting to me. At the end of the review, my fatigue was below their warning line. Let''s be sensible with what we book next.'
   WHEN r.decision='PRIORITISE_HEALTH' THEN
    'You backed Medical, but my fatigue was still above their warning line when the review closed. I need you to keep an eye on the next bookings.'
   WHEN r.status='KEPT' THEN
    'You backed Creative, and by the time the review closed the programme had moved on or finished. That is better than running the same chapter again.'
   ELSE
    'You backed Creative, but the programme was still repeating when the review closed. I need a genuine next chapter, not another version of the same segment.'
  END AS body,
  CASE WHEN r.decision='PRIORITISE_HEALTH' THEN 'STAFF'::text
   ELSE 'PROGRAMMES'::text END AS action,
  r.settled_week_index AS created_week_index,
  wrestler.person_id AS target_person_id,wrestler.name AS sender_name
 FROM ppw_backstage_staff_disagreements r JOIN owner o ON true
 JOIN ppw_people wrestler ON wrestler.world_id=r.world_id
  AND wrestler.person_id=r.person_id
 WHERE r.world_id=$1 AND r.promotion_id=$2 AND r.player_id=$3
  AND r.decision IN ('PRIORITISE_HEALTH','REFRESH_PROGRAMME')
  AND r.status IN ('KEPT','BROKEN')
  AND r.settled_week_index BETWEEN greatest(0,o.now-12) AND o.now
 ORDER BY r.settled_week_index DESC,r.mail_id DESC LIMIT 2
), scouting AS (
 SELECT 'SCOUT'::text AS kind,
  'scout:'||e.employment_id||':'||talent.person_id||':'||
    floor(o.now/8)::integer AS evidence,
  e.staff_id AS sender_key,'A potential free agent is worth a look' AS subject,
  talent.name||' is currently available in the World talent market. I rate them as a prospect worth examining, but a contract is not agreed.' AS body,
  'MARKET'::text AS action,
  greatest(e.start_week_index,(o.now/8)*8) AS created_week_index,
  talent.person_id AS target_person_id,NULL::text AS sender_name
 FROM ppw_staff_employments e JOIN owner o ON true
 JOIN LATERAL (
  SELECT p.person_id,p.name FROM ppw_people p
  WHERE p.world_id=$1 AND p.status='ACTIVE'
   AND NOT EXISTS(
    SELECT 1 FROM ppw_contracts c
    WHERE c.world_id=p.world_id AND c.person_id=p.person_id
     AND c.status='SIGNED' AND c.start_week_index<=o.now
     AND c.expires_week_index>=o.now)
  ORDER BY p.popularity DESC,p.person_id LIMIT 1
 ) talent ON true
 WHERE e.world_id=$1 AND e.promotion_id=$2 AND e.status='ACTIVE'
  AND e.role='SCOUT'
 ORDER BY e.employment_id LIMIT 1
), outreach AS (
 /* A real completed and published show is the stimulus for a free agent to
  * contact the office. One live, uncontracted and non-marquee talent per
  * eight-week window. The same person and ID persist until the World changes;
  * no fictional signed offer, per-render RNG or paid model call. */
 SELECT 'FREE_AGENT'::text AS kind,
  'free-agent:'||available.person_id||':'||
   floor(o.now/8)::integer AS evidence,
  available.person_id AS sender_key,
  'Could we talk about a booking?'::text AS subject,
  'I caught one of your completed shows. I''m between contracts and wondered if there might be a spot for me. No promises - I''d like to talk terms.'::text AS body,
  'MARKET'::text AS action,
  published.first_week AS created_week_index,
  available.person_id AS target_person_id,available.name AS sender_name
 FROM owner o
 JOIN LATERAL (
  SELECT min((completed.year-1)*52+completed.week-1)::integer AS first_week
  FROM ppw_completed_shows completed JOIN ppw_world_news_weeks news
   ON news.world_id=completed.world_id AND news.year=completed.year
   AND news.week=completed.week
  WHERE completed.world_id=$1 AND completed.promotion_id=$2
   AND ${weekDateRangeSql("completed","(floor(o.now/8)*8)::integer","o.now")}
 ) published ON published.first_week IS NOT NULL
 JOIN LATERAL (
  SELECT p.person_id,p.name FROM ppw_people p
  WHERE p.world_id=$1 AND p.status='ACTIVE'
   AND p.popularity BETWEEN 25 AND 70
   AND NOT EXISTS (
    SELECT 1 FROM ppw_contracts c
    WHERE c.world_id=p.world_id AND c.person_id=p.person_id
     AND c.status='SIGNED' AND c.start_week_index<=o.now
     AND c.expires_week_index>=o.now)
  ORDER BY p.popularity DESC,p.person_id LIMIT 1
 ) available ON true
), partner_mediation AS (
 /* The actual contracted teammate responds only after the manager answered
  * verified PARTNERSHIP strain by explicitly agreeing to MEDIATE. */
 SELECT 'LOCKER_ROOM'::text AS kind,
  'partner-mediation:'||p.request_id AS evidence,
  p.partner_id AS sender_key,
  'About working with '||p.initiating_name AS subject,
  'I heard '||p.initiating_name||
   ' asked you to help us work together. Our recent tag work damaged trust.'||
   ' If you want to give us another chance, let me know. It will have to happen in the ring.' AS body,
  'PROGRAMMES'::text AS action,
  p.responded_week_index AS created_week_index,
  p.partner_id AS target_person_id,p.partner_name AS sender_name
 FROM owner o JOIN LATERAL (${PARTNER_MEDIATION_CANDIDATES_SQL}) p ON true

), partner_mediation_setback AS (
 /* One genuine poor post-mediation tag appearance may prompt a response.
  * It never alters chemistry or wrestler trust. The first failed match is
  * stable across refreshes, and later certified teamwork can still recover.
  * At most two recent owner-scoped requests reach the indexed evidence read. */
 SELECT 'LOCKER_ROOM'::text AS kind,
  'partner-mediation-setback:'||r.request_id||':'||bad.show_id||':'||bad.match_id AS evidence,
  r.related_person_id AS sender_key,
  'That tag match did not fix things' AS subject,
  CASE
   WHEN reply.decision='LEAVE' THEN
    'You said we could have some space, but I still ended up teaming with '||
    initiator.name||'. That match was rough. Do not take a booking as proof our partnership is repaired.'
   WHEN reply.outcome='READY' THEN
    'I agreed to give '||initiator.name||
    ' another chance, but the teamwork in our completed match was poor. We have more to prove in the ring.'
   WHEN reply.outcome='CAUTIOUS' THEN
    'I said I had doubts about teaming with '||initiator.name||
    '. That match did not change my mind. If you book us again, keep it sensible and let us earn it.'
   ELSE
    'My match alongside '||initiator.name||
    ' was not good enough to settle our problems. Another booking alone will not repair the partnership.'
  END AS body,
  'PROGRAMMES'::text AS action,
  bad.week_index AS created_week_index,
  r.related_person_id AS target_person_id,partner.name AS sender_name
 FROM owner o JOIN LATERAL (
  SELECT request_id,person_id,related_person_id,responded_week_index,
   follow_through_week_index
  FROM ppw_backstage_requests request
  WHERE request.world_id=$1 AND request.promotion_id=$2
   AND request.kind='PARTNERSHIP' AND request.decision='MEDIATE'
   AND request.status='ANSWERED' AND request.related_person_id IS NOT NULL
   AND request.responded_week_index BETWEEN greatest(0,o.now-12) AND o.now
  ORDER BY request.responded_week_index DESC,request.request_id DESC LIMIT 2
 ) r ON true
 JOIN ppw_people partner ON partner.world_id=$1
  AND partner.person_id=r.related_person_id
 JOIN ppw_people initiator ON initiator.world_id=$1
  AND initiator.person_id=r.person_id
 JOIN LATERAL (
  SELECT pair.week_index,pair.show_id,pair.match_id
  FROM ppw_tag_working_pair_appearances pair
  JOIN ppw_completed_show_matches actual ON actual.world_id=pair.world_id
   AND actual.show_id=pair.show_id AND actual.match_id=pair.match_id
  JOIN ppw_completed_shows completed ON completed.world_id=pair.world_id
   AND completed.show_id=pair.show_id AND completed.promotion_id=$2
  WHERE pair.world_id=$1
   AND pair.person_a_id=least(r.person_id,r.related_person_id)
   AND pair.person_b_id=greatest(r.person_id,r.related_person_id)
   AND pair.week_index>r.responded_week_index
   AND pair.week_index<=o.now AND pair.execution_quality<50
   AND (r.follow_through_week_index IS NULL
    OR pair.week_index<r.follow_through_week_index)
  ORDER BY pair.week_index,pair.show_id,pair.match_id LIMIT 1
 ) bad ON true
 LEFT JOIN ppw_backstage_partner_replies reply ON reply.world_id=$1
  AND reply.promotion_id=$2 AND reply.source_request_id=r.request_id
), partner_mediation_followup AS (
 /* Certified good teamwork in a later match is the only reconciliation
  * evidence; the established working-relationship settlement stays authoritative. */
 SELECT 'LOCKER_ROOM'::text AS kind,
  'partner-mediation-result:'||r.request_id||':'||
    r.follow_through_week_index AS evidence,
  r.related_person_id AS sender_key,
  'Our tag work finally came together' AS subject,
  CASE WHEN reply.decision='LEAVE' THEN
   'I wanted space, but that completed match with '||initiator.name||
   ' was genuinely good teamwork. I will give the partnership another look; one match is not a lifetime agreement.'
   WHEN reply.outcome='CAUTIOUS' THEN
   'I had doubts about trying again with '||initiator.name||
   ', but that completed tag match was the kind of work we needed. We have something to build on.'
   WHEN reply.outcome='READY' THEN
   'We said we would try again, and that completed tag match with '||initiator.name||
   ' delivered. The trust still has to be earned over time.'
   ELSE
   'That last completed tag match with '||initiator.name||
   ' was the kind of work we needed. We are starting to understand each other out there.'
  END AS body,
  'PROGRAMMES'::text AS action,
  r.follow_through_week_index AS created_week_index,
  r.related_person_id AS target_person_id,partner.name AS sender_name
 FROM ppw_backstage_requests r JOIN owner o ON true
 JOIN ppw_people partner ON partner.world_id=r.world_id
  AND partner.person_id=r.related_person_id
 JOIN ppw_people initiator ON initiator.world_id=r.world_id
  AND initiator.person_id=r.person_id
 LEFT JOIN ppw_backstage_partner_replies reply ON reply.world_id=r.world_id
  AND reply.promotion_id=r.promotion_id AND reply.source_request_id=r.request_id
 WHERE r.world_id=$1 AND r.promotion_id=$2
  AND r.kind='PARTNERSHIP' AND r.decision='MEDIATE'
  AND r.follow_through_kind='MEDIATION_MATCH_COMPLETED'
  AND r.follow_through_week_index BETWEEN greatest(0,o.now-12) AND o.now
 ORDER BY r.follow_through_week_index DESC,r.request_id DESC LIMIT 2
), recruitment_result AS (
 /* The conversation only earns a result when the canonical wrestler offer
  * actually resolves. An invitation cannot fabricate a contract. */
 SELECT 'FREE_AGENT'::text AS kind,
  'free-agent-result:'||r.mail_id||':'||bid.offer_id||':'||bid.status AS evidence,
  person.person_id AS sender_key,
  CASE bid.status WHEN 'ACCEPTED' THEN 'I accepted your offer'
   ELSE 'About your contract offer' END AS subject,
  CASE bid.status WHEN 'ACCEPTED'
   THEN 'I have accepted the terms your promotion submitted. The signed contract and dates are in the Contract Desk.'
   ELSE 'I have decided against the contract terms you offered. You can review the decision in your Contract Desk.'
  END AS body,
  'CONTRACTS'::text AS action,
  greatest(r.responded_week_index+1,bid.submitted_week_index+1)
   AS created_week_index,
  person.person_id AS target_person_id,person.name AS sender_name
 FROM ppw_backstage_free_agent_replies r
 JOIN owner o ON true
 JOIN ppw_people person ON person.world_id=r.world_id
  AND person.person_id=r.person_id
 JOIN LATERAL (
  SELECT offer_id,status,submitted_week_index FROM ppw_contract_offers bid
  WHERE bid.world_id=r.world_id AND bid.promotion_id=r.promotion_id
   AND bid.person_id=r.person_id
   AND bid.source_contract_id IS NULL
   AND bid.submitted_week_index>=r.responded_week_index
   AND bid.status IN ('ACCEPTED','REJECTED')
  ORDER BY bid.submitted_week_index DESC,bid.offer_id DESC LIMIT 1
 ) bid ON true
 WHERE r.world_id=$1 AND r.promotion_id=$2 AND r.player_id=$3
  AND r.decision='INVITE'
  AND greatest(r.responded_week_index+1,bid.submitted_week_index+1)
   BETWEEN greatest(0,o.now-12) AND o.now
 ORDER BY bid.submitted_week_index DESC,bid.offer_id DESC LIMIT 2
), curveball_window AS MATERIALIZED (
 SELECT c.*,o.now,o.booking_open FROM ppw_backstage_curveballs c JOIN owner o ON true
 WHERE c.world_id=$1 AND c.promotion_id=$2
  AND c.opened_week_index BETWEEN greatest(0,o.now-12) AND o.now
 ORDER BY c.opened_week_index DESC LIMIT 3
), curveball_mail AS (
 SELECT 'CURVEBALL'::text AS kind,'curveball:'||c.curveball_id AS evidence,
  coalesce(person.person_id,'office') AS sender_key,
  CASE c.kind WHEN 'CHANT' THEN 'The crowd has picked up the chant'
   WHEN 'MENTOR' THEN 'A veteran offers to work with a prospect'
   WHEN 'SPONSOR_OFFER' THEN 'The sponsor wants a follow-up'
   WHEN 'SPONSOR_CONFLICT' THEN 'The sponsor wants a stronger TV spot'
   WHEN 'AVAILABILITY' THEN 'Plan the week around their absence'
   WHEN 'TRAVEL' THEN 'Travel disruption — lineup change needed'
   WHEN 'WELLNESS' THEN 'Private in-game wellness policy decision'
   WHEN 'TAG_BREAKOUT' THEN 'An unexpected team has caught fire'
   WHEN 'MIC_BREAKOUT' THEN 'That microphone moment connected'
   WHEN 'HEEL_BUZZ' THEN 'The villain has the crowd talking'
   WHEN 'VETERAN_OFFER' THEN 'A veteran offers to elevate a prospect'
   ELSE 'Two teammates need to rebuild confidence' END AS subject,
  CASE c.kind WHEN 'CHANT' THEN 'The completed match drew a standout response for '||person.name||'.'
   WHEN 'MENTOR' THEN partner.name||' has space to work with '||person.name||' again after their last show.'
   WHEN 'SPONSOR_OFFER' THEN 'Your existing sponsor is offering a small one-off credit after the last TV show.'
   WHEN 'SPONSOR_CONFLICT' THEN 'The last TV show drew a cool response. Your sponsor will pay for a stronger follow-up spot.'
   WHEN 'AVAILABILITY' THEN person.name||' is recovering from the injury recorded on the last show.'
   WHEN 'TRAVEL' THEN 'In-game incident: '||person.name||' cannot return from the away event in time for this booking week. Plan a replacement. Expected back next week.'
   WHEN 'WELLNESS' THEN 'Fictional PPW scenario: a private wellness policy finding for '||person.name||'. Choose a one-week suspension with pay or a fine of 
   ELSE person.name||' and '||partner.name||' had a certified setback as teammates.' END AS body,
  CASE WHEN c.commercial_deal_id IS NULL THEN 'PROGRAMMES' ELSE 'COMMERCIALS' END AS action,
  c.opened_week_index AS created_week_index,c.person_id AS target_person_id,
  CASE WHEN c.kind IN ('MENTOR','VETERAN_OFFER') THEN partner.name WHEN c.kind='WELLNESS' THEN 'Front Office' ELSE person.name END AS sender_name
 FROM curveball_window c
 LEFT JOIN ppw_people person ON person.world_id=c.world_id AND person.person_id=c.person_id
 LEFT JOIN ppw_people partner ON partner.world_id=c.world_id AND partner.person_id=c.partner_id
), ${STORY_REACTION_CTES}, message AS (
 SELECT * FROM network UNION ALL SELECT * FROM content_notice
 UNION ALL SELECT * FROM network_followup UNION ALL SELECT * FROM staff
 UNION ALL SELECT * FROM creative_mail
 UNION ALL SELECT * FROM staff_followup
 UNION ALL SELECT * FROM staff_disagreement UNION ALL SELECT * FROM staff_disagreement_answered
 UNION ALL SELECT * FROM staff_dispute_followup
 UNION ALL SELECT * FROM staff_dispute_counterpoint
 UNION ALL SELECT * FROM staff_wrestler_review
 UNION ALL SELECT * FROM scouting UNION ALL SELECT * FROM outreach
 UNION ALL SELECT * FROM partner_mediation UNION ALL SELECT * FROM partner_mediation_setback
 UNION ALL SELECT * FROM partner_mediation_followup
 UNION ALL SELECT * FROM recruitment_result
 UNION ALL SELECT * FROM story_wrestler UNION ALL SELECT * FROM story_creative
 UNION ALL SELECT * FROM curveball_mail
), candidate AS (
 SELECT CASE WHEN message.kind='CURVEBALL' THEN substr(message.evidence,11)
  ELSE 'backstage-world:'||md5(message.evidence) END AS id,
  message.evidence,message.kind,message.sender_key,message.subject,message.body,
  message.action,message.created_week_index,o.seed,
  message.target_person_id,message.sender_name
 FROM message JOIN owner o ON true
)
SELECT c.id,c.kind,c.sender_key,c.subject,c.body,c.action,
 c.created_week_index,c.seed,c.target_person_id,c.sender_name,
 curveball.kind AS curveball_kind,curveball.status AS curveball_status,
 CASE WHEN curveball.kind IN ('TRAVEL','WELLNESS') THEN curveball.opened_week_index ELSE curveball.due_week_index END AS curveball_due,
 curveball.fine_amount AS curveball_fine,curveball.fine_settled_amount AS curveball_fine_settled,
 (curveball.status='PENDING' AND curveball.now<=CASE WHEN curveball.kind IN ('TRAVEL','WELLNESS') THEN curveball.opened_week_index ELSE curveball.due_week_index END AND curveball.booking_open) AS curveball_open,
 advice.programme_id AS advice_programme_id,
 (receipt.attention_id IS NOT NULL) AS read,
 (c.evidence LIKE 'story-scene:%' OR c.evidence LIKE 'story-staff:%') AS story_chapter,
 story.programme_id AS story_programme_id,story.show_id AS story_show_id,
 story.slot_id AS story_slot_id,story.week_index AS story_week_index,
 story.crowd_response AS story_crowd_response,
 story.programme_format AS story_format,
 (story.status='ACTIVE' AND story.finale_delivered=false AND NOT (
  coalesce(story.follow_up->>'sourceShowId','')=story.show_id
  AND coalesce(story.follow_up->>'sourceSlotId','')=story.slot_id
 )) AS can_story_follow_up,
 CASE WHEN story.follow_up->>'sourceShowId'=story.show_id AND
  story.follow_up->>'sourceSlotId'=story.slot_id THEN
  story.follow_up->>'choice' ELSE NULL END AS story_follow_up_choice,
 reply.decision AS reply_decision,reply.status AS reply_status,
 reply.due_week_index AS reply_due_week_index,
 staff_reply.decision AS staff_reply_decision,
 staff_reply.status AS staff_reply_status,
 staff_reply.due_week_index AS staff_reply_due_week_index,
 partner_reply.decision AS partner_reply_decision,
 partner_reply.outcome AS partner_reply_outcome,
 (c.kind='LOCKER_ROOM' AND c.evidence LIKE 'partner-mediation:%'
  AND partner_reply.mail_id IS NULL
  AND EXISTS(SELECT 1 FROM ppw_backstage_requests request
   WHERE request.world_id=$1 AND request.promotion_id=$2
    AND 'partner-mediation:'||request.request_id=c.evidence
    AND request.follow_through_week_index IS NULL)) AS can_partner_reply,
 agent_reply.decision AS free_agent_decision,
 agent_offer.status AS free_agent_offer_status,
 (c.evidence LIKE 'staff-dispute:%' AND debate.mail_id IS NULL) AS can_disagree,
 (c.kind='LOCKER_ROOM' AND c.evidence LIKE 'staff-wrestler-review:%') AS staff_review,
 debate.decision AS disagreement_decision,
 debate.status AS disagreement_status,
 debate.due_week_index AS disagreement_due_week_index,
 (c.kind='FREE_AGENT' AND c.evidence LIKE 'free-agent:%'
  AND agent_reply.mail_id IS NULL) AS can_free_agent_reply,
 (c.kind='STAFF' AND c.action IN ('STAFF','PROGRAMMES','CONTRACTS')
  AND c.evidence LIKE 'staff:%'
  AND (advice.programme_id IS NULL OR advice.issue='REPEAT')
  AND staff_reply.mail_id IS NULL
  AND NOT EXISTS (
   SELECT 1 FROM ppw_backstage_staff_replies pending
   WHERE pending.world_id=$1 AND pending.promotion_id=$2
    AND pending.status='PENDING' AND pending.staff_id=c.sender_key)
  AND (c.action<>'CONTRACTS' OR EXISTS (
   SELECT 1 FROM ppw_staff_employments employee
   JOIN owner owner_now ON true
   WHERE employee.world_id=$1 AND employee.promotion_id=$2
    AND employee.status='ACTIVE' AND employee.role='TALENT_MANAGER'
    AND employee.staff_id=c.sender_key
    AND NOT EXISTS(SELECT 1 FROM ppw_staff_continuity_settings consent
      WHERE consent.world_id=$1 AND consent.promotion_id=$2
       AND consent.owner_player_id=$3 AND consent.auto_renew_same_terms=true)
  ))) AS can_staff_reply,
 (c.evidence LIKE 'network-content:%') AS content_concern,
 (c.kind='NETWORK' AND reply.mail_id IS NULL AND
 (c.evidence LIKE 'network-content:%' OR EXISTS(
  SELECT 1 FROM ppw_world_news_items n
  JOIN owner o ON true
  JOIN ppw_commercial_deals d ON d.world_id=n.world_id
   AND d.promotion_id=n.promotion_id AND d.kind='BROADCAST'
   AND d.offer_code=split_part(n.story_key,':',3) AND d.status='ACTIVE'
   AND d.start_week_index<=o.now AND d.end_week_index>=o.now
  WHERE n.world_id=$1 AND n.promotion_id=$2
   AND n.desk='OFFICIAL' AND n.certainty='CONFIRMED'
   AND n.source_kind='EVENT'
   AND (n.story_key LIKE 'broadcast:network:%:warning:%'
    OR n.story_key LIKE 'broadcast:network:%:final-warning:%')
   AND c.id='backstage-world:'||md5('network:'||n.story_key)
 ))) AS can_reply
FROM candidate c
LEFT JOIN curveball_window curveball ON c.kind='CURVEBALL' AND curveball.curveball_id=c.id
LEFT JOIN ppw_backstage_network_replies reply ON reply.world_id=$1
 AND reply.promotion_id=$2 AND reply.mail_id=c.id
LEFT JOIN ppw_backstage_staff_replies staff_reply ON staff_reply.world_id=$1
 AND staff_reply.promotion_id=$2 AND staff_reply.mail_id=c.id
LEFT JOIN ppw_backstage_partner_replies partner_reply
 ON partner_reply.world_id=$1 AND partner_reply.promotion_id=$2
 AND partner_reply.mail_id=c.id
LEFT JOIN ppw_backstage_staff_disagreements debate
 ON debate.world_id=$1 AND debate.promotion_id=$2 AND debate.mail_id=c.id
LEFT JOIN ppw_backstage_free_agent_replies agent_reply
 ON agent_reply.world_id=$1 AND agent_reply.promotion_id=$2 AND agent_reply.mail_id=c.id
LEFT JOIN LATERAL (
 SELECT bid.status FROM ppw_contract_offers bid
 WHERE agent_reply.decision='INVITE'
  AND bid.world_id=$1 AND bid.promotion_id=$2
  AND bid.person_id=agent_reply.person_id
  AND bid.source_contract_id IS NULL
  AND bid.submitted_week_index>=agent_reply.responded_week_index
 ORDER BY bid.submitted_week_index DESC,bid.offer_id DESC LIMIT 1
) agent_offer ON true
/* Resolve Programme identity from the SAME THREE certified stories.
 * Do not parse IDs out of concatenated evidence strings. */
LEFT JOIN LATERAL (
 SELECT s.programme_id,s.show_id,s.slot_id,s.week_index,
  s.crowd_response,p.programme_format,p.status,s.finale_delivered,
  p.creative_intent->'followUp' AS follow_up
 FROM story_scene s JOIN ppw_programmes p ON p.world_id=$1
  AND p.promotion_id=$2 AND p.programme_id=s.programme_id
 WHERE c.evidence='story-scene:'||s.programme_id||':'||
   s.show_id||':'||s.slot_id||':'||s.sender_key
  OR c.evidence='story-staff:'||s.programme_id||':'||
   s.show_id||':'||s.slot_id||':'||c.sender_key
 LIMIT 1
) story ON c.evidence LIKE 'story-%'
LEFT JOIN creative_advice advice ON advice.evidence=c.evidence
LEFT JOIN ppw_player_attention_dismissals receipt ON receipt.world_id=$1
 AND receipt.promotion_id=$2 AND receipt.player_id=$3
 AND receipt.attention_id=c.id
WHERE (c.evidence NOT LIKE 'staff:%' OR staff_reply.status IS DISTINCT FROM 'ACKNOWLEDGED')
ORDER BY coalesce(curveball.status IN ('PENDING','COMMITTED'),false) DESC,c.created_week_index DESC,c.id DESC LIMIT 20
`;
function decode(rows:readonly MailRow[]):WorldMail[]{
 if(rows.length>20)throw new Error("Backstage World inbox source exceeded bound");
 const catalogue=new Map<string,string>();
 const staffProfiles=new Map<string,WorldStaffMember>();
 if(rows.length){
  for(const member of worldStaff(rows[0]!.seed)){
   catalogue.set(member.staffId,member.name);
   staffProfiles.set(member.staffId,member);
  }
 }
 return rows.map(r=>{
  if(!/^backstage-world:[a-f0-9]{32}$/.test(r.id)||
   !["NETWORK","STAFF","SCOUT","FREE_AGENT","LOCKER_ROOM","CURVEBALL"].includes(r.kind)||
   !["COMMERCIALS","CONTRACTS","PROGRAMMES","STAFF","MARKET"].includes(r.action)||
   !Number.isSafeInteger(r.created_week_index)||r.created_week_index<0)
   throw new Error("Invalid certified Backstage World correspondence");
  if(r.partner_reply_decision!=null&&(
    r.kind!=="LOCKER_ROOM"||
    !["INVITE","LEAVE"].includes(r.partner_reply_decision)||
    !["READY","CAUTIOUS","DECLINED"].includes(r.partner_reply_outcome??"")||
    (r.partner_reply_decision==="LEAVE")!==(r.partner_reply_outcome==="DECLINED")))
    throw new Error("Invalid authentic partner decision");
  if(r.kind==="LOCKER_ROOM"&&(!r.target_person_id||!r.sender_name||
    r.sender_key!==r.target_person_id))
    throw new Error("Locker room correspondence requires an actual partner");
  if(r.free_agent_decision!=null&&(
    !["INVITE","PASS"].includes(r.free_agent_decision)||
    r.kind!=="FREE_AGENT"||
    (r.free_agent_offer_status!=null&&
     !["PENDING","ACCEPTED","REJECTED","WITHDRAWN"].includes(r.free_agent_offer_status))))
    throw new Error("Invalid free-agent reply receipt");
  if(r.disagreement_decision!=null&&(
    r.kind!=="STAFF"||
    !["PRIORITISE_HEALTH","REFRESH_PROGRAMME","DEFER"].includes(r.disagreement_decision)||
    !["PENDING","ACKNOWLEDGED","KEPT","BROKEN","EXCUSED"].includes(r.disagreement_status??"")||
    !Number.isSafeInteger(r.disagreement_due_week_index)))
    throw new Error("Invalid staff disagreement response");
  if(r.kind==="FREE_AGENT"&&(!r.target_person_id||!r.sender_name||
   r.sender_key!==r.target_person_id))
   throw new Error("Free-agent outreach requires a verifiable wrestler identity");
  // Only staff-dispute source rows carry the second real staff ID in
  // sender_name. All other types keep their original name/identity contract.
  const doctor=r.kind==="STAFF"&&r.sender_name?
   staffProfiles.get(r.sender_key):undefined;
  const writer=r.kind==="STAFF"&&r.sender_name?
   staffProfiles.get(r.sender_name):undefined;
  const debate=doctor?.role==="MEDICAL"&&writer?.role==="CREATIVE"?
   staffDebateVoices(doctor,writer):undefined;
  if(r.story_chapter===true&&(
   !r.story_programme_id||!r.story_show_id||!r.story_slot_id||
   !Number.isSafeInteger(r.story_week_index)||r.story_week_index!<0||
   !Number.isFinite(r.story_crowd_response)||
   r.story_crowd_response!<0||r.story_crowd_response!>100||
   !["SOLO","RELATIONSHIP","FACTION"].includes(r.story_format??"")||
   (r.story_follow_up_choice!=null&&!validStoryFollowUpChoice(r.story_follow_up_choice))))
   throw Error("Invalid certified story correspondence source");
  const network=r.kind==="NETWORK"?COMMERCIAL_COMPANIES[r.sender_key]?.name:null;
  if(r.staff_reply_decision!=null&&(!["COMMIT","DEFER"].includes(r.staff_reply_decision)||
   !["PENDING","ACKNOWLEDGED","KEPT","BROKEN","EXCUSED"].includes(r.staff_reply_status??"")||
   !Number.isSafeInteger(r.staff_reply_due_week_index)||r.kind!=="STAFF"))
   throw new Error("Invalid staff reply receipt");
  if(r.reply_decision!=null&&(!["COMMIT_RECOVERY","COMMIT_STANDARDS","STAND_FIRM"].includes(r.reply_decision)||
   !["PENDING","ACKNOWLEDGED","KEPT","BROKEN","EXCUSED"].includes(r.reply_status??"")||
   !Number.isSafeInteger(r.reply_due_week_index)||r.kind!=="NETWORK"))
   throw new Error("Invalid broadcaster reply receipt");
  return {id:r.id,kind:r.kind,
   sender:r.kind==="CURVEBALL"?r.sender_name??"Front Office":
    r.kind==="FREE_AGENT"||r.kind==="LOCKER_ROOM"?r.sender_name!:
    network??catalogue.get(r.sender_key)??(r.kind==="NETWORK"?"Your broadcaster":"Staff Office"),
   subject:r.subject,body:r.kind==="STAFF"&&staffProfiles.has(r.sender_key)?
    staffAlertVoice(staffProfiles.get(r.sender_key)!,r.subject,r.body):r.body,
   action:r.action,
   createdWeekIndex:r.created_week_index,read:r.read===true,
   ...(r.curveball_kind&&r.curveball_status&&r.curveball_due!=null?{curveball:{
    kind:r.curveball_kind,status:r.curveball_status,dueWeekIndex:r.curveball_due,
    canRespond:r.curveball_open===true,...(r.curveball_kind==="WELLNESS"?{fineAmount:r.curveball_fine??0,fineSettledAmount:r.curveball_fine_settled??null}:{})}}:{}),
   ...(r.advice_programme_id?{adviceProgrammeId:r.advice_programme_id}:{}),
    ...(r.story_chapter===true?{
     storyChapter:true,storyProgrammeId:r.story_programme_id!,
     storySource:{sourceShowId:r.story_show_id!,sourceSlotId:r.story_slot_id!,
      sourceWeekIndex:r.story_week_index!,crowdResponse:r.story_crowd_response!,
      programmeFormat:r.story_format!},
     ...(r.can_story_follow_up===true?{canChooseStoryFollowUp:true}:{}),
     ...(r.story_follow_up_choice!=null?{
      storyFollowUp:r.story_follow_up_choice as StoryFollowUpChoice}:{})
    }:{}),
   ...(r.kind==="NETWORK"&&r.can_reply===true?{canRespond:true}:{}),
   ...(r.kind==="LOCKER_ROOM"&&r.staff_review===true?{staffReview:true}:{}),
   ...(r.kind==="LOCKER_ROOM"&&r.can_partner_reply===true?{canPartnerRespond:true}:{}),
   ...(r.partner_reply_decision!=null?{partnerResponse:{
    decision:r.partner_reply_decision as "INVITE"|"LEAVE",
    outcome:r.partner_reply_outcome as "READY"|"CAUTIOUS"|"DECLINED"}}:{}),
   ...(r.kind==="FREE_AGENT"&&r.can_free_agent_reply===true?{canFreeAgentRespond:true}:{}),
   ...(r.free_agent_decision!=null?{freeAgentResponse:{
    decision:r.free_agent_decision as "INVITE"|"PASS",
    status:r.free_agent_decision==="PASS"?"DECLINED":
     (r.free_agent_offer_status??"INVITED") as "INVITED"|"PENDING"|"ACCEPTED"|"REJECTED"|"WITHDRAWN"}}:{}),
   ...(r.kind==="STAFF"&&r.can_staff_reply===true?{canStaffRespond:true}:{}),
   ...(r.kind==="STAFF"&&r.can_disagree===true?{canDisagree:true}:{}),
   ...(debate?{staffDebate:debate}:{}),
   ...(r.disagreement_decision!=null?{disagreementResponse:{
    decision:r.disagreement_decision as "PRIORITISE_HEALTH"|"REFRESH_PROGRAMME"|"DEFER",
    status:r.disagreement_status as "PENDING"|"ACKNOWLEDGED"|"KEPT"|"BROKEN"|"EXCUSED",
    dueWeekIndex:r.disagreement_due_week_index!}}:{}),
   ...(r.staff_reply_decision!=null?{staffResponse:{
    decision:r.staff_reply_decision as "COMMIT"|"DEFER",
    status:r.staff_reply_status as "PENDING"|"ACKNOWLEDGED"|"KEPT"|"BROKEN"|"EXCUSED",
    dueWeekIndex:r.staff_reply_due_week_index!}}:{}),
   ...(r.content_concern===true?{contentConcern:true}:{}),
   ...(r.reply_decision!=null?{networkResponse:{
    decision:r.reply_decision as "COMMIT_RECOVERY"|"COMMIT_STANDARDS"|"STAND_FIRM",
    status:r.reply_status as "PENDING"|"ACKNOWLEDGED"|"KEPT"|"BROKEN"|"EXCUSED",
    dueWeekIndex:r.reply_due_week_index!}}:{}),
   ...(r.target_person_id?{targetPersonId:r.target_person_id}:{})};
 });
}
export async function readWorldMail(tx:SqlRows,scope:{
 worldId:string;promotionId:string;playerId:string
}):Promise<WorldMail[]>{
 const {worldId,promotionId,playerId}=scope;
 if(![worldId,promotionId,playerId].every(x=>typeof x==="string"&&!!x&&x.length<=200))
  throw new Error("Invalid Backstage World inbox scope");
 return decode(await tx.query<MailRow>(WORLD_MAIL_SQL,[worldId,promotionId,playerId]));
}
/** Opening one actual inbox item writes one idempotent receipt. It cannot
 * mark rival mail as read, fabricate a source or consume World revision.
 */
export async function markWorldMailRead(pool:TransactionPool,scope:{
 worldId:string;promotionId:string;playerId:string;mailId:string
}){
 const {worldId,promotionId,playerId,mailId}=scope;
 if(!/^backstage-world:[a-f0-9]{32}$/.test(mailId)||
  ![worldId,promotionId,playerId].every(x=>typeof x==="string"&&!!x&&x.length<=200))
  throw new Error("Invalid Backstage mail receipt");
 return withSqlClient(pool,async tx=>{
  const messages=await readWorldMail(tx,{worldId,promotionId,playerId});
  const target=messages.find(m=>m.id===mailId);
  if(!target)throw new Error("That message is no longer available to this manager");
  if(target.read)return {readCount:0};
  const added=await tx.query<{attention_id:string}>(String.raw`
   INSERT INTO ppw_player_attention_dismissals
    (world_id,player_id,promotion_id,attention_id)
   VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING attention_id
  `,[worldId,playerId,promotionId,mailId]);
  return {readCount:added.length};
 });
}
||c.fine_amount||'. No real-world claim is made.'
   WHEN 'TAG_BREAKOUT' THEN person.name||' and '||partner.name||' delivered a standout certified tag performance. Give them another outing?'
   WHEN 'MIC_BREAKOUT' THEN person.name||' connected strongly in the last certified promo or interview. Build on that character moment?'
   WHEN 'HEEL_BUZZ' THEN person.name||' delivered a standout segment as a villain. Keep the character in the spotlight?'
   WHEN 'VETERAN_OFFER' THEN partner.name||' and prospect '||person.name||' appeared on the last show. There is an opportunity to work together.'
   ELSE person.name||' and '||partner.name||' had a certified setback as teammates.' END AS body,
  CASE WHEN c.commercial_deal_id IS NULL THEN 'PROGRAMMES' ELSE 'COMMERCIALS' END AS action,
  c.opened_week_index AS created_week_index,c.person_id AS target_person_id,
  CASE WHEN c.kind='MENTOR' THEN partner.name ELSE person.name END AS sender_name
 FROM curveball_window c
 LEFT JOIN ppw_people person ON person.world_id=c.world_id AND person.person_id=c.person_id
 LEFT JOIN ppw_people partner ON partner.world_id=c.world_id AND partner.person_id=c.partner_id
), ${STORY_REACTION_CTES}, message AS (
 SELECT * FROM network UNION ALL SELECT * FROM content_notice
 UNION ALL SELECT * FROM network_followup UNION ALL SELECT * FROM staff
 UNION ALL SELECT * FROM creative_mail
 UNION ALL SELECT * FROM staff_followup
 UNION ALL SELECT * FROM staff_disagreement UNION ALL SELECT * FROM staff_disagreement_answered
 UNION ALL SELECT * FROM staff_dispute_followup
 UNION ALL SELECT * FROM staff_dispute_counterpoint
 UNION ALL SELECT * FROM staff_wrestler_review
 UNION ALL SELECT * FROM scouting UNION ALL SELECT * FROM outreach
 UNION ALL SELECT * FROM partner_mediation UNION ALL SELECT * FROM partner_mediation_setback
 UNION ALL SELECT * FROM partner_mediation_followup
 UNION ALL SELECT * FROM recruitment_result
 UNION ALL SELECT * FROM story_wrestler UNION ALL SELECT * FROM story_creative
 UNION ALL SELECT * FROM curveball_mail
), candidate AS (
 SELECT CASE WHEN message.kind='CURVEBALL' THEN substr(message.evidence,11)
  ELSE 'backstage-world:'||md5(message.evidence) END AS id,
  message.evidence,message.kind,message.sender_key,message.subject,message.body,
  message.action,message.created_week_index,o.seed,
  message.target_person_id,message.sender_name
 FROM message JOIN owner o ON true
)
SELECT c.id,c.kind,c.sender_key,c.subject,c.body,c.action,
 c.created_week_index,c.seed,c.target_person_id,c.sender_name,
 curveball.kind AS curveball_kind,curveball.status AS curveball_status,
 curveball.due_week_index AS curveball_due,
 (curveball.status='PENDING' AND curveball.now<=curveball.due_week_index AND curveball.booking_open) AS curveball_open,
 advice.programme_id AS advice_programme_id,
 (receipt.attention_id IS NOT NULL) AS read,
 (c.evidence LIKE 'story-scene:%' OR c.evidence LIKE 'story-staff:%') AS story_chapter,
 story.programme_id AS story_programme_id,story.show_id AS story_show_id,
 story.slot_id AS story_slot_id,story.week_index AS story_week_index,
 story.crowd_response AS story_crowd_response,
 story.programme_format AS story_format,
 (story.status='ACTIVE' AND story.finale_delivered=false AND NOT (
  coalesce(story.follow_up->>'sourceShowId','')=story.show_id
  AND coalesce(story.follow_up->>'sourceSlotId','')=story.slot_id
 )) AS can_story_follow_up,
 CASE WHEN story.follow_up->>'sourceShowId'=story.show_id AND
  story.follow_up->>'sourceSlotId'=story.slot_id THEN
  story.follow_up->>'choice' ELSE NULL END AS story_follow_up_choice,
 reply.decision AS reply_decision,reply.status AS reply_status,
 reply.due_week_index AS reply_due_week_index,
 staff_reply.decision AS staff_reply_decision,
 staff_reply.status AS staff_reply_status,
 staff_reply.due_week_index AS staff_reply_due_week_index,
 partner_reply.decision AS partner_reply_decision,
 partner_reply.outcome AS partner_reply_outcome,
 (c.kind='LOCKER_ROOM' AND c.evidence LIKE 'partner-mediation:%'
  AND partner_reply.mail_id IS NULL
  AND EXISTS(SELECT 1 FROM ppw_backstage_requests request
   WHERE request.world_id=$1 AND request.promotion_id=$2
    AND 'partner-mediation:'||request.request_id=c.evidence
    AND request.follow_through_week_index IS NULL)) AS can_partner_reply,
 agent_reply.decision AS free_agent_decision,
 agent_offer.status AS free_agent_offer_status,
 (c.evidence LIKE 'staff-dispute:%' AND debate.mail_id IS NULL) AS can_disagree,
 (c.kind='LOCKER_ROOM' AND c.evidence LIKE 'staff-wrestler-review:%') AS staff_review,
 debate.decision AS disagreement_decision,
 debate.status AS disagreement_status,
 debate.due_week_index AS disagreement_due_week_index,
 (c.kind='FREE_AGENT' AND c.evidence LIKE 'free-agent:%'
  AND agent_reply.mail_id IS NULL) AS can_free_agent_reply,
 (c.kind='STAFF' AND c.action IN ('STAFF','PROGRAMMES','CONTRACTS')
  AND c.evidence LIKE 'staff:%'
  AND (advice.programme_id IS NULL OR advice.issue='REPEAT')
  AND staff_reply.mail_id IS NULL
  AND NOT EXISTS (
   SELECT 1 FROM ppw_backstage_staff_replies pending
   WHERE pending.world_id=$1 AND pending.promotion_id=$2
    AND pending.status='PENDING' AND pending.staff_id=c.sender_key)
  AND (c.action<>'CONTRACTS' OR EXISTS (
   SELECT 1 FROM ppw_staff_employments employee
   JOIN owner owner_now ON true
   WHERE employee.world_id=$1 AND employee.promotion_id=$2
    AND employee.status='ACTIVE' AND employee.role='TALENT_MANAGER'
    AND employee.staff_id=c.sender_key
    AND NOT EXISTS(SELECT 1 FROM ppw_staff_continuity_settings consent
      WHERE consent.world_id=$1 AND consent.promotion_id=$2
       AND consent.owner_player_id=$3 AND consent.auto_renew_same_terms=true)
  ))) AS can_staff_reply,
 (c.evidence LIKE 'network-content:%') AS content_concern,
 (c.kind='NETWORK' AND reply.mail_id IS NULL AND
 (c.evidence LIKE 'network-content:%' OR EXISTS(
  SELECT 1 FROM ppw_world_news_items n
  JOIN owner o ON true
  JOIN ppw_commercial_deals d ON d.world_id=n.world_id
   AND d.promotion_id=n.promotion_id AND d.kind='BROADCAST'
   AND d.offer_code=split_part(n.story_key,':',3) AND d.status='ACTIVE'
   AND d.start_week_index<=o.now AND d.end_week_index>=o.now
  WHERE n.world_id=$1 AND n.promotion_id=$2
   AND n.desk='OFFICIAL' AND n.certainty='CONFIRMED'
   AND n.source_kind='EVENT'
   AND (n.story_key LIKE 'broadcast:network:%:warning:%'
    OR n.story_key LIKE 'broadcast:network:%:final-warning:%')
   AND c.id='backstage-world:'||md5('network:'||n.story_key)
 ))) AS can_reply
FROM candidate c
LEFT JOIN curveball_window curveball ON c.kind='CURVEBALL' AND curveball.curveball_id=c.id
LEFT JOIN ppw_backstage_network_replies reply ON reply.world_id=$1
 AND reply.promotion_id=$2 AND reply.mail_id=c.id
LEFT JOIN ppw_backstage_staff_replies staff_reply ON staff_reply.world_id=$1
 AND staff_reply.promotion_id=$2 AND staff_reply.mail_id=c.id
LEFT JOIN ppw_backstage_partner_replies partner_reply
 ON partner_reply.world_id=$1 AND partner_reply.promotion_id=$2
 AND partner_reply.mail_id=c.id
LEFT JOIN ppw_backstage_staff_disagreements debate
 ON debate.world_id=$1 AND debate.promotion_id=$2 AND debate.mail_id=c.id
LEFT JOIN ppw_backstage_free_agent_replies agent_reply
 ON agent_reply.world_id=$1 AND agent_reply.promotion_id=$2 AND agent_reply.mail_id=c.id
LEFT JOIN LATERAL (
 SELECT bid.status FROM ppw_contract_offers bid
 WHERE agent_reply.decision='INVITE'
  AND bid.world_id=$1 AND bid.promotion_id=$2
  AND bid.person_id=agent_reply.person_id
  AND bid.source_contract_id IS NULL
  AND bid.submitted_week_index>=agent_reply.responded_week_index
 ORDER BY bid.submitted_week_index DESC,bid.offer_id DESC LIMIT 1
) agent_offer ON true
/* Resolve Programme identity from the SAME THREE certified stories.
 * Do not parse IDs out of concatenated evidence strings. */
LEFT JOIN LATERAL (
 SELECT s.programme_id,s.show_id,s.slot_id,s.week_index,
  s.crowd_response,p.programme_format,p.status,s.finale_delivered,
  p.creative_intent->'followUp' AS follow_up
 FROM story_scene s JOIN ppw_programmes p ON p.world_id=$1
  AND p.promotion_id=$2 AND p.programme_id=s.programme_id
 WHERE c.evidence='story-scene:'||s.programme_id||':'||
   s.show_id||':'||s.slot_id||':'||s.sender_key
  OR c.evidence='story-staff:'||s.programme_id||':'||
   s.show_id||':'||s.slot_id||':'||c.sender_key
 LIMIT 1
) story ON c.evidence LIKE 'story-%'
LEFT JOIN creative_advice advice ON advice.evidence=c.evidence
LEFT JOIN ppw_player_attention_dismissals receipt ON receipt.world_id=$1
 AND receipt.promotion_id=$2 AND receipt.player_id=$3
 AND receipt.attention_id=c.id
WHERE (c.evidence NOT LIKE 'staff:%' OR staff_reply.status IS DISTINCT FROM 'ACKNOWLEDGED')
ORDER BY coalesce(curveball.status IN ('PENDING','COMMITTED'),false) DESC,c.created_week_index DESC,c.id DESC LIMIT 20
`;
function decode(rows:readonly MailRow[]):WorldMail[]{
 if(rows.length>20)throw new Error("Backstage World inbox source exceeded bound");
 const catalogue=new Map<string,string>();
 const staffProfiles=new Map<string,WorldStaffMember>();
 if(rows.length){
  for(const member of worldStaff(rows[0]!.seed)){
   catalogue.set(member.staffId,member.name);
   staffProfiles.set(member.staffId,member);
  }
 }
 return rows.map(r=>{
  if(!/^backstage-world:[a-f0-9]{32}$/.test(r.id)||
   !["NETWORK","STAFF","SCOUT","FREE_AGENT","LOCKER_ROOM","CURVEBALL"].includes(r.kind)||
   !["COMMERCIALS","CONTRACTS","PROGRAMMES","STAFF","MARKET"].includes(r.action)||
   !Number.isSafeInteger(r.created_week_index)||r.created_week_index<0)
   throw new Error("Invalid certified Backstage World correspondence");
  if(r.partner_reply_decision!=null&&(
    r.kind!=="LOCKER_ROOM"||
    !["INVITE","LEAVE"].includes(r.partner_reply_decision)||
    !["READY","CAUTIOUS","DECLINED"].includes(r.partner_reply_outcome??"")||
    (r.partner_reply_decision==="LEAVE")!==(r.partner_reply_outcome==="DECLINED")))
    throw new Error("Invalid authentic partner decision");
  if(r.kind==="LOCKER_ROOM"&&(!r.target_person_id||!r.sender_name||
    r.sender_key!==r.target_person_id))
    throw new Error("Locker room correspondence requires an actual partner");
  if(r.free_agent_decision!=null&&(
    !["INVITE","PASS"].includes(r.free_agent_decision)||
    r.kind!=="FREE_AGENT"||
    (r.free_agent_offer_status!=null&&
     !["PENDING","ACCEPTED","REJECTED","WITHDRAWN"].includes(r.free_agent_offer_status))))
    throw new Error("Invalid free-agent reply receipt");
  if(r.disagreement_decision!=null&&(
    r.kind!=="STAFF"||
    !["PRIORITISE_HEALTH","REFRESH_PROGRAMME","DEFER"].includes(r.disagreement_decision)||
    !["PENDING","ACKNOWLEDGED","KEPT","BROKEN","EXCUSED"].includes(r.disagreement_status??"")||
    !Number.isSafeInteger(r.disagreement_due_week_index)))
    throw new Error("Invalid staff disagreement response");
  if(r.kind==="FREE_AGENT"&&(!r.target_person_id||!r.sender_name||
   r.sender_key!==r.target_person_id))
   throw new Error("Free-agent outreach requires a verifiable wrestler identity");
  // Only staff-dispute source rows carry the second real staff ID in
  // sender_name. All other types keep their original name/identity contract.
  const doctor=r.kind==="STAFF"&&r.sender_name?
   staffProfiles.get(r.sender_key):undefined;
  const writer=r.kind==="STAFF"&&r.sender_name?
   staffProfiles.get(r.sender_name):undefined;
  const debate=doctor?.role==="MEDICAL"&&writer?.role==="CREATIVE"?
   staffDebateVoices(doctor,writer):undefined;
  if(r.story_chapter===true&&(
   !r.story_programme_id||!r.story_show_id||!r.story_slot_id||
   !Number.isSafeInteger(r.story_week_index)||r.story_week_index!<0||
   !Number.isFinite(r.story_crowd_response)||
   r.story_crowd_response!<0||r.story_crowd_response!>100||
   !["SOLO","RELATIONSHIP","FACTION"].includes(r.story_format??"")||
   (r.story_follow_up_choice!=null&&!validStoryFollowUpChoice(r.story_follow_up_choice))))
   throw Error("Invalid certified story correspondence source");
  const network=r.kind==="NETWORK"?COMMERCIAL_COMPANIES[r.sender_key]?.name:null;
  if(r.staff_reply_decision!=null&&(!["COMMIT","DEFER"].includes(r.staff_reply_decision)||
   !["PENDING","ACKNOWLEDGED","KEPT","BROKEN","EXCUSED"].includes(r.staff_reply_status??"")||
   !Number.isSafeInteger(r.staff_reply_due_week_index)||r.kind!=="STAFF"))
   throw new Error("Invalid staff reply receipt");
  if(r.reply_decision!=null&&(!["COMMIT_RECOVERY","COMMIT_STANDARDS","STAND_FIRM"].includes(r.reply_decision)||
   !["PENDING","ACKNOWLEDGED","KEPT","BROKEN","EXCUSED"].includes(r.reply_status??"")||
   !Number.isSafeInteger(r.reply_due_week_index)||r.kind!=="NETWORK"))
   throw new Error("Invalid broadcaster reply receipt");
  return {id:r.id,kind:r.kind,
   sender:r.kind==="CURVEBALL"?r.sender_name??"Front Office":
    r.kind==="FREE_AGENT"||r.kind==="LOCKER_ROOM"?r.sender_name!:
    network??catalogue.get(r.sender_key)??(r.kind==="NETWORK"?"Your broadcaster":"Staff Office"),
   subject:r.subject,body:r.kind==="STAFF"&&staffProfiles.has(r.sender_key)?
    staffAlertVoice(staffProfiles.get(r.sender_key)!,r.subject,r.body):r.body,
   action:r.action,
   createdWeekIndex:r.created_week_index,read:r.read===true,
   ...(r.curveball_kind&&r.curveball_status&&r.curveball_due!=null?{curveball:{
    kind:r.curveball_kind,status:r.curveball_status,dueWeekIndex:r.curveball_due,
    canRespond:r.curveball_open===true}}:{}),
   ...(r.advice_programme_id?{adviceProgrammeId:r.advice_programme_id}:{}),
    ...(r.story_chapter===true?{
     storyChapter:true,storyProgrammeId:r.story_programme_id!,
     storySource:{sourceShowId:r.story_show_id!,sourceSlotId:r.story_slot_id!,
      sourceWeekIndex:r.story_week_index!,crowdResponse:r.story_crowd_response!,
      programmeFormat:r.story_format!},
     ...(r.can_story_follow_up===true?{canChooseStoryFollowUp:true}:{}),
     ...(r.story_follow_up_choice!=null?{
      storyFollowUp:r.story_follow_up_choice as StoryFollowUpChoice}:{})
    }:{}),
   ...(r.kind==="NETWORK"&&r.can_reply===true?{canRespond:true}:{}),
   ...(r.kind==="LOCKER_ROOM"&&r.staff_review===true?{staffReview:true}:{}),
   ...(r.kind==="LOCKER_ROOM"&&r.can_partner_reply===true?{canPartnerRespond:true}:{}),
   ...(r.partner_reply_decision!=null?{partnerResponse:{
    decision:r.partner_reply_decision as "INVITE"|"LEAVE",
    outcome:r.partner_reply_outcome as "READY"|"CAUTIOUS"|"DECLINED"}}:{}),
   ...(r.kind==="FREE_AGENT"&&r.can_free_agent_reply===true?{canFreeAgentRespond:true}:{}),
   ...(r.free_agent_decision!=null?{freeAgentResponse:{
    decision:r.free_agent_decision as "INVITE"|"PASS",
    status:r.free_agent_decision==="PASS"?"DECLINED":
     (r.free_agent_offer_status??"INVITED") as "INVITED"|"PENDING"|"ACCEPTED"|"REJECTED"|"WITHDRAWN"}}:{}),
   ...(r.kind==="STAFF"&&r.can_staff_reply===true?{canStaffRespond:true}:{}),
   ...(r.kind==="STAFF"&&r.can_disagree===true?{canDisagree:true}:{}),
   ...(debate?{staffDebate:debate}:{}),
   ...(r.disagreement_decision!=null?{disagreementResponse:{
    decision:r.disagreement_decision as "PRIORITISE_HEALTH"|"REFRESH_PROGRAMME"|"DEFER",
    status:r.disagreement_status as "PENDING"|"ACKNOWLEDGED"|"KEPT"|"BROKEN"|"EXCUSED",
    dueWeekIndex:r.disagreement_due_week_index!}}:{}),
   ...(r.staff_reply_decision!=null?{staffResponse:{
    decision:r.staff_reply_decision as "COMMIT"|"DEFER",
    status:r.staff_reply_status as "PENDING"|"ACKNOWLEDGED"|"KEPT"|"BROKEN"|"EXCUSED",
    dueWeekIndex:r.staff_reply_due_week_index!}}:{}),
   ...(r.content_concern===true?{contentConcern:true}:{}),
   ...(r.reply_decision!=null?{networkResponse:{
    decision:r.reply_decision as "COMMIT_RECOVERY"|"COMMIT_STANDARDS"|"STAND_FIRM",
    status:r.reply_status as "PENDING"|"ACKNOWLEDGED"|"KEPT"|"BROKEN"|"EXCUSED",
    dueWeekIndex:r.reply_due_week_index!}}:{}),
   ...(r.target_person_id?{targetPersonId:r.target_person_id}:{})};
 });
}
export async function readWorldMail(tx:SqlRows,scope:{
 worldId:string;promotionId:string;playerId:string
}):Promise<WorldMail[]>{
 const {worldId,promotionId,playerId}=scope;
 if(![worldId,promotionId,playerId].every(x=>typeof x==="string"&&!!x&&x.length<=200))
  throw new Error("Invalid Backstage World inbox scope");
 return decode(await tx.query<MailRow>(WORLD_MAIL_SQL,[worldId,promotionId,playerId]));
}
/** Opening one actual inbox item writes one idempotent receipt. It cannot
 * mark rival mail as read, fabricate a source or consume World revision.
 */
export async function markWorldMailRead(pool:TransactionPool,scope:{
 worldId:string;promotionId:string;playerId:string;mailId:string
}){
 const {worldId,promotionId,playerId,mailId}=scope;
 if(!/^backstage-world:[a-f0-9]{32}$/.test(mailId)||
  ![worldId,promotionId,playerId].every(x=>typeof x==="string"&&!!x&&x.length<=200))
  throw new Error("Invalid Backstage mail receipt");
 return withSqlClient(pool,async tx=>{
  const messages=await readWorldMail(tx,{worldId,promotionId,playerId});
  const target=messages.find(m=>m.id===mailId);
  if(!target)throw new Error("That message is no longer available to this manager");
  if(target.read)return {readCount:0};
  const added=await tx.query<{attention_id:string}>(String.raw`
   INSERT INTO ppw_player_attention_dismissals
    (world_id,player_id,promotion_id,attention_id)
   VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING attention_id
  `,[worldId,playerId,promotionId,mailId]);
  return {readCount:added.length};
 });
}
