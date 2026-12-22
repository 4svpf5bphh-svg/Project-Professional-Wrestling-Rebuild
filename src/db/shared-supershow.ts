import {readWarRule,supershowWarRule,warRuleSql} from "./territory-war.js";
import {incidentRestrictedSql} from "./backstage-incident-availability.js";
import {randomUUID} from "node:crypto";
import {withSqlClient} from "./postgres.js";
import type {TransactionPool} from "./transaction.js";
import {applyWorldCommand} from "./world-commands.js";
import type {SqlRows} from "./world-operations.js";
import {exactHumanPartnershipSql,jointFinalConsentSql,lockActivePartner,partnerLabel,partnershipActorSql,readHumanPartners,type PartnerScope} from "./human-promotion-partners.js";
import {championshipRuleError,type HeritageRule} from "../domain/championship-heritage-rule.js";
import {normalizeBookableMatch,type BookableMatch} from "../domain/bookable-match.js";
import {buildCreativeConcerns,creativeDecisionScore,type CreativeContract,type MatchCreativeReceipt} from "../domain/match-creative-consent.js";
import {originalShowSettlement,originalTicketYield,type ShowTier,type TicketStrategy} from "../domain/legacy-show-economics.js";
import {eventProductionBudget} from "../domain/event-financial-preview.js";
import {preparedDraftFingerprint} from "../domain/prepared-show.js";
import {snapshotPreparedShowDemand} from "./prepared-show-demand.js";
import {inspectWeekConflicts,type WeekConflictReport} from "./week-conflicts.js";

type Side="A"|"B";
type Terms={year:number;week:number;day:number;name:string;venueId:string;budget:number;ticketStrategy:TicketStrategy};
type Joint={
 show_id:string;promotion_a:string;promotion_b:string;manager_a:string;manager_b:string;
 year:number;week:number;day:number;venue_id:string;name:string;ticket_strategy:TicketStrategy;budget:number;
 capacity_production_budget:boolean;terms_version:number;approved_a:boolean;approved_b:boolean;running_order:string[];
 card_version:number;confirmed_a:number|null;confirmed_b:number|null;
 status:"NEGOTIATING"|"CANCELLED"|"SUBMITTED"|"CERTIFIED";cancellation_reason:string|null;prestige:number;
};
type JointFinish=Pick<BookableMatch,"plannedFinish"|"scriptedWinnerSide">;
type JointMatch={match:BookableMatch;titlePromotionId:string|null;creativeStatus?:"APPROVED"|"DECLINED"|"NOT_REQUESTED";creativeWeek?:number;
 finishCounter?:JointFinish};
type JointSlot={slot_id:string;side:Side;allocation:number;private_match:JointMatch|null;
 shared_match:JointMatch|null;partner_approved:boolean};
const jointColumns=`j.show_id,j.promotion_a,j.promotion_b,j.manager_a,j.manager_b,j.year,j.week,j.day,
 j.venue_id,j.name,j.ticket_strategy,j.budget::double precision,j.capacity_production_budget,j.terms_version,j.approved_a,j.approved_b,
 j.running_order,j.card_version,j.confirmed_a,j.confirmed_b,j.status,j.cancellation_reason,j.prestige::double precision`;
const validId=(x:unknown):x is string=>typeof x==="string"&&x.trim().length>0&&x.length<=200;
const int=(x:unknown,min:number,max:number)=>Number.isSafeInteger(x)&&Number(x)>=min&&Number(x)<=max;
const weekIndex=(year:number,week:number)=>(year-1)*52+week-1;
const termsFrom=(x:Record<string,unknown>,current:number):Terms=>{
 const name=typeof x.name==="string"?x.name.trim():"";
 const {year,week,day,venueId,budget,ticketStrategy}=x;
 if(!int(year,1,100000)||!int(week,1,52)||!int(day,1,7)||!validId(venueId)||
  name.length<3||name.length>80||!int(budget,1,100000000)||
  !["ACCESSIBLE","STANDARD","PREMIUM","PRESTIGE"].includes(String(ticketStrategy)))
  throw Error("Set a name, premium date, available venue and maximum event cost");
 const proposed=weekIndex(Number(year),Number(week));
 if(proposed<current||proposed>current+6)throw Error("Choose a date in the next six booking weeks");
 return {year:Number(year),week:Number(week),day:Number(day),venueId,name,budget:Number(budget),
  ticketStrategy:ticketStrategy as TicketStrategy};
};
function sideOf(j:Joint,promotionId:string):Side{
 return j.promotion_a===promotionId?"A":"B";
}

async function jointSlots(tx:SqlRows,world:string,show:string,side?:Side){
 return tx.query<JointSlot>(`
  SELECT slot_id,side,allocation,CASE WHEN $3::text IS NULL OR side=$3 THEN private_match END AS private_match,
   shared_match,partner_approved FROM ppw_shared_supershow_slots
  WHERE world_id=$1 AND show_id=$2 AND ($3 IS NULL OR side=$3 OR shared_match IS NOT NULL)
  ORDER BY side,allocation LIMIT 8`,[world,show,side??null]);
}

export async function readSharedSupershow(pool:TransactionPool,scope:PartnerScope){
 return withSqlClient(pool,async tx=>{
  const {own,partner:selected,partners,others}=await readHumanPartners(tx,scope);
  const [j]=await tx.query<Joint&{venue_name:string;war_rule:{stipulation:string;winner:string}|null}>(`
   SELECT ${jointColumns},v.name AS venue_name,
    CASE WHEN j.status='NEGOTIATING' THEN ${warRuleSql("j.world_id","j.promotion_a","j.promotion_b")} END AS war_rule FROM ppw_shared_supershows j
   JOIN ppw_venues v ON v.world_id=j.world_id AND v.venue_id=j.venue_id
   WHERE j.world_id=$1 AND j.year BETWEEN $2 AND $2+1
    AND ${partnershipActorSql("j","$3","$4")}
    AND ($5::text IS NULL OR $5 IN (j.promotion_a,j.promotion_b))
    AND ${exactHumanPartnershipSql("j",`j.status='NEGOTIATING' AND NOT ${jointFinalConsentSql("j")}`)}
   ORDER BY (j.status<>'CANCELLED') DESC,j.year DESC,j.week DESC LIMIT 1`,
   [scope.worldId,Math.floor(own.week_index/52)+1,scope.promotionId,scope.playerId,scope.partnerPromotionId??null]);
  const partner=j?others.find(r=>r.promotion_id===(j.promotion_a===own.promotion_id?j.promotion_b:j.promotion_a)):selected;
  const result={revision:own.revision,weekIndex:own.week_index,open:own.open,
   own:partnerLabel(own),partner:partner?partnerLabel(partner):null,partners:partners.map(partnerLabel),
   partnerAvailable:partner?.available===true};
  if(!j)return {...result,event:null};
  const side=sideOf(j,scope.promotionId);
  const slots=await jointSlots(tx,scope.worldId,j.show_id,side);
  const people=[...new Set(slots.flatMap(s=>[s.private_match,s.shared_match].flatMap(m=>
   m?.match.participants.map(p=>p.personId)??[])))];
  const labels=people.length?await tx.query<{person_id:string;name:string}>(`
   SELECT person_id,name FROM ppw_people WHERE world_id=$1 AND person_id=ANY($2::text[])`,
   [scope.worldId,people]):[];
  return {...result,event:{id:j.show_id,warRule:readWarRule(j.war_rule),termsVersion:j.terms_version,cardVersion:j.card_version,
   status:j.status,cancellationReason:j.cancellation_reason,prestige:j.prestige,year:j.year,week:j.week,day:j.day,name:j.name,
   venueId:j.venue_id,venueName:j.venue_name,ticketStrategy:j.ticket_strategy,budget:j.budget,side,approvedYou:side==="A"?j.approved_a:j.approved_b,
   approvedPartner:side==="A"?j.approved_b:j.approved_a,confirmedYou:(side==="A"?j.confirmed_a:j.confirmed_b)===j.card_version,
   confirmedPartner:(side==="A"?j.confirmed_b:j.confirmed_a)===j.card_version,
   order:j.running_order,slots:slots.map(({private_match,shared_match,...slot})=>{
    const project=(script:JointMatch|null)=>script?{...script,match:{
     matchType:script.match.matchType,stipulation:script.match.stipulation,participants:script.match.participants.map(p=>({personId:p.personId})),
     scriptedWinnerSide:script.match.scriptedWinnerSide,plannedFinish:script.match.plannedFinish,
     plannedLengthMinutes:script.match.plannedLengthMinutes,championshipId:script.match.championshipId,
     tempo:script.match.tempo,directive:script.match.directive,afterBell:script.match.afterBell
    }}:null;
    return {...slot,private_match:project(private_match),shared_match:project(shared_match)};
   }),labels,
   forecast:slots.some(s=>s.shared_match)?await sharedAffordability(tx,scope.worldId,j,slots.filter(s=>s.shared_match)):null}};
 });
}

export async function sharedVenueChoices(pool:TransactionPool,scope:PartnerScope,search:string){
 if(search.length>80)throw Error("Invalid venue search");
 return withSqlClient(pool,async tx=>{
  const {own,partner}=await readHumanPartners(tx,scope);
  if(!partner)return [];
  return tx.query<{venueId:string;name:string;cost:number;capacity:number}>(`
   SELECT v.venue_id AS "venueId",v.name,v.weekly_hire_cost::double precision AS cost,v.capacity
   FROM ppw_venues v WHERE v.world_id=$1 AND v.status='ACTIVE'
    AND position(lower($4) in lower(v.name))>0 AND v.weekly_hire_cost IS NOT NULL
    AND EXISTS(SELECT 1 FROM ppw_promotion_market_states p WHERE p.world_id=v.world_id
     AND p.market_id=v.market_id AND p.promotion_id=$2)
    AND EXISTS(SELECT 1 FROM ppw_promotion_market_states p WHERE p.world_id=v.world_id
     AND p.market_id=v.market_id AND p.promotion_id=$3)
   ORDER BY v.weekly_hire_cost,v.venue_id LIMIT 30`,[scope.worldId,own.promotion_id,partner.promotion_id,search]);
 });
}

export async function sharedTitleChoices(pool:TransactionPool,scope:PartnerScope,lender:string){
 return withSqlClient(pool,async tx=>{
  const {own,partner}=await readHumanPartners(tx,scope);
  if(!partner||![own.promotion_id,partner.promotion_id].includes(lender))return [];
  return tx.query<{id:string;name:string;division:"SINGLES"|"TAG"}>(`
   SELECT championship_id AS id,name,division FROM ppw_championships WHERE world_id=$1 AND promotion_id=$2
    AND status='ACTIVE' AND division IN ('SINGLES','TAG') ORDER BY division,name,championship_id LIMIT 30`,[scope.worldId,lender]);
 });
}

type Contract={person_id:string;name:string;contract_id:string;promotion_id:string;booking_division:string;
 appearance_fee:number;creative_control:CreativeContract["creativeControl"];role_expectation:string;
 morale:number|null;fatigue:number|null;contract_priorities:CreativeContract["priorities"]};
async function contractMatches(tx:SqlRows,world:string,j:Joint,matches:readonly BookableMatch[]){
 const people=matches.flatMap(match=>match.participants);
 const rows=await tx.query<Contract>(`
  SELECT s.person_id,s.name,s.booking_division,s.morale,s.fatigue,s.contract_priorities,
   c.contract_id,c.promotion_id,c.appearance_fee::double precision,c.creative_control,c.role_expectation
  FROM ppw_people s JOIN LATERAL (
   SELECT c.* FROM ppw_contracts c WHERE c.world_id=s.world_id AND c.person_id=s.person_id
    AND c.founding_home_contract_id IS NULL
    AND c.promotion_id=ANY($2::text[]) AND c.status='SIGNED' AND $3 BETWEEN c.start_week_index AND c.expires_week_index
    AND (c.family='EXCLUSIVE' OR c.remaining_dates>0)
    AND NOT EXISTS(SELECT 1 FROM ppw_contracts other WHERE other.world_id=c.world_id
     AND other.person_id=c.person_id AND other.status='SIGNED' AND other.family='EXCLUSIVE'
     AND other.promotion_id<>c.promotion_id AND $3 BETWEEN other.start_week_index AND other.expires_week_index)
   ORDER BY CASE WHEN c.contract_id=ANY($5::text[]) THEN 0 ELSE 1 END,
    (c.family='EXCLUSIVE') DESC,c.start_week_index DESC,c.contract_id LIMIT 1
  ) c ON true
  WHERE s.world_id=$1 AND s.person_id=ANY($4::text[]) AND s.status='ACTIVE'
    AND NOT ${incidentRestrictedSql("s.world_id","s.person_id","$3")}
   AND NOT EXISTS(SELECT 1 FROM ppw_medical_absences med WHERE med.world_id=s.world_id
    AND med.person_id=s.person_id AND med.status='ACTIVE' AND med.injured_week_index<$3 AND med.cleared_week_index>$3)`,
  [world,[j.promotion_a,j.promotion_b],weekIndex(j.year,j.week),people.map(p=>p.personId),
   people.map(p=>p.contractId)]);
 return rows;
}
type Title={promotion_id:string;championship_id:string;division:"SINGLES"|"TAG";booking_division:string|null;holder:string|null;team_id:string|null;champion_people:string[];current_reign_id:string|null;heritage_rule:HeritageRule|null};
async function sharedTitlesForScripts(tx:SqlRows,world:string,scripts:readonly JointMatch[]){
 const wanted=scripts.filter(s=>s.match.championshipId);
 if(!wanted.length)return [];
 return tx.query<Title>(`
  SELECT c.promotion_id,c.championship_id,c.division,c.booking_division,r.person_id AS holder,r.team_id,c.current_reign_id,c.heritage_rule,
   ARRAY(SELECT person_id FROM ppw_tag_team_members m WHERE m.world_id=c.world_id AND m.team_id=r.team_id AND m.active ORDER BY person_id) AS champion_people
  FROM unnest($2::text[],$3::text[]) requested(promotion_id,championship_id)
  JOIN ppw_championships c ON c.world_id=$1 AND c.promotion_id=requested.promotion_id
   AND c.championship_id=requested.championship_id AND c.status='ACTIVE' AND c.division IN ('SINGLES','TAG')
  LEFT JOIN ppw_championship_reigns r ON r.world_id=c.world_id AND r.promotion_id=c.promotion_id
   AND r.championship_id=c.championship_id AND r.reign_id=c.current_reign_id AND r.status='ACTIVE'
  WHERE NOT EXISTS(SELECT FROM ppw_interim_title_cycles i WHERE
   (i.world_id,i.promotion_id,i.championship_id)=(c.world_id,c.promotion_id,c.championship_id)
   AND i.closed_week_index IS NULL)`,
  [world,wanted.map(s=>s.titlePromotionId),wanted.map(s=>s.match.championshipId)]);
}
function sharedTitleIsValid(script:JointMatch,contracts:readonly Contract[],titles:readonly Title[]){
 const {match,titlePromotionId}=script;
 if(!match.championshipId)return true;
 const title=titles.find(t=>t.promotion_id===titlePromotionId&&t.championship_id===match.championshipId);
 if(!title||title.division!==match.matchType||championshipRuleError(title.heritage_rule,match)||
  title.booking_division&&contracts.some(c=>c.booking_division!==title.booking_division))return false;
 if(title.current_reign_id){
  if(title.division==="SINGLES"){
   if(!title.holder||!contracts.some(c=>c.person_id===title.holder))return false;
  }else{
   const champions=[...title.champion_people].sort().join("|");
   if(!title.team_id||title.champion_people.length!==2||
    !match.sides.some(side=>side.participants.map(p=>p.personId).sort().join("|")===champions))return false;
  }
 }
 const winning=match.sides.find(s=>s.sideId===match.scriptedWinnerSide)?.participants;
 return !winning||winning.every(p=>contracts.some(c=>c.person_id===p.personId&&c.promotion_id===titlePromotionId));
}

type SharedConsent=Pick<MatchCreativeReceipt,keyof MatchCreativeReceipt>&{score:number;decidedWeekIndex:number;titleOwner:string;eventWeek:number};
/** Use the ordinary exact-match signatures and decision rule. A joint event
 * has no canonical draft until admission. Keep its pending decisions scoped
 * to the exact show, slot, contract, title owner and date; never re-score at Lock.
 */
async function sharedCreativeReceipts(tx:SqlRows,world:string,j:Joint,
 slots:readonly {slotId:string;script:JointMatch}[],contracts:readonly Contract[],requestWeek?:number){
 const creative=contracts.map(c=>({promotionId:j.promotion_a,contractId:c.contract_id,
  personId:c.person_id,name:c.name,creativeControl:c.creative_control,roleExpectation:c.role_expectation,
  morale:c.morale,fatigue:c.fatigue,priorities:c.contract_priorities}));
 const eventWeek=weekIndex(j.year,j.week);
 const concerns=slots.flatMap(({slotId,script})=>buildCreativeConcerns(j.show_id,j.promotion_a,
  [{slotId,payload:script.match}],creative).filter(x=>x.requiresConsent).map(x=>({
   ...x,titleOwner:script.titlePromotionId??"",eventWeek
  })));
 if(!concerns.length)return {ready:true,receipts:[] as SharedConsent[]};
 const keys=concerns.map(x=>({slot_id:x.slotId,person_id:x.personId,contract_id:x.contractId,
  signature:x.signature,title_owner:x.titleOwner,event_week:x.eventWeek}));
 const read=()=>tx.query<SharedConsent>(`
  SELECT c.show_id AS "showId",c.slot_id AS "slotId",c.person_id AS "personId",c.contract_id AS "contractId",
   c.signature,c.decision,c.score,c.decided_week_index AS "decidedWeekIndex",
   c.title_owner AS "titleOwner",c.event_week AS "eventWeek"
  FROM ppw_shared_creative_consents c JOIN jsonb_to_recordset($3::jsonb)
   x(slot_id text,person_id text,contract_id text,signature text,title_owner text,event_week integer)
   USING(slot_id,person_id,contract_id,signature,title_owner,event_week)
  WHERE c.world_id=$1 AND c.show_id=$2`,[world,j.show_id,JSON.stringify(keys)]);
 let receipts=await read();
 if(requestWeek!==undefined&&receipts.length<concerns.length){
  const proposed=concerns.flatMap((x,i)=>{
   if(receipts.some(r=>r.slotId===x.slotId&&r.personId===x.personId&&r.contractId===x.contractId&&
    r.signature===x.signature&&r.titleOwner===x.titleOwner&&r.eventWeek===x.eventWeek))return [];
   const score=creativeDecisionScore(creative.find(c=>c.contractId===x.contractId)!,x.reason);
   return [{...keys[i]!,score,decision:score>=55?"APPROVED":"DECLINED",decided_week_index:requestWeek}];
  });
  await tx.query(`INSERT INTO ppw_shared_creative_consents
   (world_id,show_id,slot_id,person_id,contract_id,signature,title_owner,event_week,score,decision,decided_week_index)
   SELECT $1,$2,x.slot_id,x.person_id,x.contract_id,x.signature,x.title_owner,x.event_week,x.score,x.decision,x.decided_week_index
   FROM jsonb_to_recordset($3::jsonb) x(slot_id text,person_id text,contract_id text,signature text,
    title_owner text,event_week integer,score integer,decision text,decided_week_index integer)
   ON CONFLICT DO NOTHING`,[world,j.show_id,JSON.stringify(proposed)]);
  receipts=await read();
 }
 return {ready:receipts.length===concerns.length&&receipts.every(x=>x.decision==="APPROVED"),receipts};
}

export async function changeSharedSupershow(pool:TransactionPool,scope:PartnerScope&{
 requestId:string;expectedRevision:number;action:unknown;
}){
 if(!scope.action||typeof scope.action!=="object"||Array.isArray(scope.action))throw Error("Invalid supershow action");
 const x=scope.action as Record<string,unknown>,world=scope.worldId;
 return applyWorldCommand(pool,{...scope,requiresOpenWeek:true,commandType:"CHANGE_SHARED_SUPERSHOW",
  execute:async tx=>{
   const {own,partner:selected,partners}=await readHumanPartners(tx,scope);
   const [existing]=x.kind==="PROPOSE"?[]:await tx.query<Joint>(`
    SELECT ${jointColumns} FROM ppw_shared_supershows j WHERE j.world_id=$1 AND j.show_id=$2 AND j.terms_version=$3
     AND j.status='NEGOTIATING' AND ${partnershipActorSql("j","$4","$5")}`,
    [world,x.showId,x.termsVersion,scope.promotionId,scope.playerId]);
   const partner=x.kind==="PROPOSE"?selected:
    partners.find(p=>existing&&p.promotion_id===(existing.promotion_a===own.promotion_id?existing.promotion_b:existing.promotion_a));
   if(!partner||(scope.partnerPromotionId&&partner.promotion_id!==scope.partnerPromotionId))
    throw Error("Choose an active human partner");
   await lockActivePartner(tx,scope,partner);
   const aFirst=own.promotion_id<partner.promotion_id;
   const [a,b]=aFirst?[own,partner]:[partner,own];
   const side=aFirst?"A":"B";
   if(x.kind==="PROPOSE"||x.kind==="COUNTER"){
    const terms=termsFrom(x,own.week_index);
    const venues=await tx.query(`SELECT v.venue_id FROM ppw_venues v JOIN ppw_worlds w USING(world_id)
     WHERE v.world_id=$1 AND v.venue_id=$2 AND v.status='ACTIVE' AND w.show_economics_enabled
      AND v.weekly_hire_cost IS NOT NULL AND v.weekly_hire_cost<=$3
      AND (SELECT count(*) FROM ppw_promotion_market_states m WHERE m.world_id=v.world_id
       AND m.market_id=v.market_id AND m.promotion_id=ANY($4::text[]))=2`,
     [world,terms.venueId,terms.budget,[a.promotion_id,b.promotion_id]]);
    if(venues.length!==1)throw Error("Choose an active venue both promotions can use within the agreed budget");
    if(x.kind==="PROPOSE"){
     const id="shared-"+randomUUID();
     const added=await tx.query(`INSERT INTO ppw_shared_supershows(world_id,show_id,promotion_a,promotion_b,
      manager_a,manager_b,year,week,day,venue_id,name,ticket_strategy,budget,approved_a,approved_b,status,capacity_production_budget)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,NOT $14,'NEGOTIATING',true)
      ON CONFLICT DO NOTHING RETURNING show_id`,[world,id,a.promotion_id,b.promotion_id,a.player_id,b.player_id,
      terms.year,terms.week,terms.day,terms.venueId,terms.name,terms.ticketStrategy,terms.budget,aFirst]);
     if(!added.length)throw Error("There is already a shared supershow for this year");
     return {showId:id};
    }
    const edited=await tx.query(`UPDATE ppw_shared_supershows j SET
      year=$4,week=$5,day=$6,venue_id=$7,name=$8,ticket_strategy=$9,budget=$10,
      terms_version=terms_version+1,card_version=card_version+1,capacity_production_budget=true,
      confirmed_a=NULL,confirmed_b=NULL,approved_a=$11,approved_b=NOT $11
     WHERE j.world_id=$1 AND j.show_id=$2 AND j.terms_version=$3 AND j.status='NEGOTIATING'
      AND ${exactHumanPartnershipSql("j")}
      AND j.year=$4 RETURNING show_id`,
     [world,x.showId,x.termsVersion,terms.year,terms.week,terms.day,terms.venueId,terms.name,terms.ticketStrategy,terms.budget,aFirst]);
    if(!edited.length)throw Error("Terms changed or the proposed date is outside this supershow year");
    return {showId:x.showId};
   }
   const j=existing;
   if(!j||weekIndex(j.year,j.week)<own.week_index)throw Error("The supershow terms or deadline changed");
   const key=[world,j.show_id];
   if(x.kind==="CANCEL"){
    await tx.query(`UPDATE ppw_shared_supershows SET status='CANCELLED',cancellation_reason='CONSENT_WITHDRAWN'
     WHERE world_id=$1 AND show_id=$2`,key);
    return {showId:j.show_id};
   }
   if(x.kind==="APPROVE_TERMS"){
    await tx.query(`UPDATE ppw_shared_supershows SET approved_a=approved_a OR $3,approved_b=approved_b OR NOT $3
     WHERE world_id=$1 AND show_id=$2`,[...key,aFirst]);
    return {showId:j.show_id};
   }
   if(!j.approved_a||!j.approved_b)throw Error("Both managers must first accept the event terms");
   if(x.cardVersion!==j.card_version)throw Error("The shared card changed. Review it before continuing");
   if(x.kind==="SCRIPT"){
    if(!int(x.allocation,1,4)||!x.match||typeof x.match!=="object")throw Error("Choose one of your four slots");
    const raw=x.match as Record<string,unknown>;
    const rawPeople=Array.isArray(raw.participants)?raw.participants:[];
    const tag=raw.matchType==="TAG",size=tag?4:2;
    if(rawPeople.length!==size||rawPeople.some(p=>!p||!validId(p.personId))||
     new Set(rawPeople.map(p=>p.personId)).size!==size)throw Error("Choose distinct wrestlers for both sides");
    if(raw.matchType!==undefined&&!["SINGLES","TAG"].includes(String(raw.matchType)))throw Error("Choose singles or tag team");
    const participants=rawPeople.map(p=>({personId:p.personId,contractId:p.personId}));
    const half=size/2;
    if(raw.interference||raw.tournamentId)throw Error("Book the supershow outside existing tournaments or run-ins");
    // The only special rules here are the ones the Territory War winner chose.
    const ruled=raw.stipulation!==undefined&&raw.stipulation!=="STANDARD";
    if(ruled&&raw.stipulation!==(await supershowWarRule(tx,world,[j.promotion_a,j.promotion_b]))?.stipulation)throw Error("Choose one of your listed match rules");
    const draft=normalizeBookableMatch({...(ruled&&{stipulation:raw.stipulation}),participants,sides:[
     {sideId:"A",participants:participants.slice(0,half)},{sideId:"B",participants:participants.slice(half)}
    ],matchType:tag?"TAG":"SINGLES",family:tag?"TEAMS":"INDIVIDUAL",
     scriptedWinner:raw.scriptedWinner,scriptedWinnerSide:raw.scriptedWinnerSide,
     plannedFinish:raw.plannedFinish,plannedLengthMinutes:raw.plannedLengthMinutes,
     championshipId:raw.championshipId,tempo:raw.tempo,directive:raw.directive,afterBell:raw.afterBell});
    const rights=await contractMatches(tx,world,j,[draft]);
    if(rights.length!==size||new Set(rights.map(c=>c.booking_division)).size!==1||
     !rights.some(c=>c.promotion_id===scope.promotionId))
     throw Error("Book eligible wrestlers from your roster, with an optional partner opponent");
    const match=normalizeBookableMatch({...draft,
     participants:draft.participants.map(p=>({...p,contractId:rights.find(c=>c.person_id===p.personId)!.contract_id})),
     sides:draft.sides.map(s=>({...s,participants:s.participants.map(p=>({...p,
      contractId:rights.find(c=>c.person_id===p.personId)!.contract_id}))}))});
    const titlePromotionId=match.championshipId&&validId(x.titlePromotionId)?x.titlePromotionId:null;
    if(match.championshipId&&(!titlePromotionId||![j.promotion_a,j.promotion_b].includes(titlePromotionId)))
     throw Error("Choose the title's promotion");
    const script:JointMatch={match,titlePromotionId};
    const slotId=side+String(x.allocation);
    if(!sharedTitleIsValid(script,rights,await sharedTitlesForScripts(tx,world,[script])))throw Error("The title or proposed winner is ineligible");
    const shared=x.share===true;
    if(shared){
     const consent=await sharedCreativeReceipts(tx,world,j,[{slotId,script}],rights,own.week_index);
     script.creativeStatus=consent.ready?"APPROVED":"DECLINED";
     script.creativeWeek=weekIndex(j.year,j.week);
    }else script.creativeStatus="NOT_REQUESTED";
    await tx.query(`INSERT INTO ppw_shared_supershow_slots(world_id,show_id,slot_id,side,allocation,private_match,shared_match,partner_approved)
     VALUES($1,$2,$3,$4,$5,$6::jsonb,CASE WHEN $7 THEN $6::jsonb END,false)
     ON CONFLICT(world_id,show_id,slot_id) DO UPDATE SET private_match=EXCLUDED.private_match,
      shared_match=CASE WHEN $7 THEN EXCLUDED.shared_match ELSE ppw_shared_supershow_slots.shared_match END,
      partner_approved=CASE WHEN $7 THEN false ELSE ppw_shared_supershow_slots.partner_approved END`,
     [...key,slotId,side,x.allocation,JSON.stringify(script),shared]);
    if(shared)await tx.query(`UPDATE ppw_shared_supershows SET card_version=card_version+1,
     running_order=CASE WHEN $3=ANY(running_order) THEN running_order ELSE array_append(running_order,$3) END
     WHERE world_id=$1 AND show_id=$2`,[...key,slotId]);
    return {showId:j.show_id,slotId};
   }
   if(x.kind==="REMOVE"){
    const removed=await tx.query(`DELETE FROM ppw_shared_supershow_slots WHERE world_id=$1 AND show_id=$2
     AND slot_id=$3 AND side=$4 RETURNING slot_id`,[...key,x.slotId,side]);
    if(!removed.length)throw Error("Choose one of your allocated slots");
    await tx.query(`UPDATE ppw_shared_supershows SET card_version=card_version+1,
     running_order=array_remove(running_order,$3) WHERE world_id=$1 AND show_id=$2`,[...key,x.slotId]);
    return {showId:j.show_id};
   }
   if(x.kind==="APPROVE_SLOT"){
    const approved=await tx.query(`UPDATE ppw_shared_supershow_slots SET partner_approved=true
     WHERE world_id=$1 AND show_id=$2 AND slot_id=$3 AND side<>$4 AND shared_match IS NOT NULL
      AND NOT (shared_match ? 'finishCounter')
     RETURNING slot_id`,[...key,x.slotId,side]);
    if(!approved.length)throw Error("Choose an exact shared match from the other manager");
    return {showId:j.show_id};
   }
   if(x.kind==="COUNTER_FINISH"||x.kind==="ACCEPT_FINISH_COUNTER"||x.kind==="DECLINE_FINISH_COUNTER"){
    const slot=(await jointSlots(tx,world,j.show_id,side)).find(s=>s.slot_id===x.slotId);
    if(!slot?.shared_match)throw Error("Choose a shared match");
    const {finishCounter,...shared}=slot.shared_match;
    const propose=x.kind==="COUNTER_FINISH";
    if(propose?slot.side===side:slot.side!==side||!finishCounter)
     throw Error("The other manager proposes the finish. The match author answers it.");
    let next:JointMatch;
    if(propose){
     if(typeof x.plannedFinish!=="string"||![null,"A","B"].includes(x.scriptedWinnerSide as string|null))
      throw Error("Choose the finish and winning side");
     const draft=normalizeBookableMatch({...shared.match,scriptedWinner:undefined,
      plannedFinish:x.plannedFinish,scriptedWinnerSide:x.scriptedWinnerSide});
     const rights=await contractMatches(tx,world,j,[draft]);
     if(!sharedTitleIsValid({...shared,match:draft},rights,await sharedTitlesForScripts(tx,world,[shared])))
      throw Error("The counteroffer is incompatible with the championship");
     next={...shared,finishCounter:{plannedFinish:draft.plannedFinish,scriptedWinnerSide:draft.scriptedWinnerSide}};
    }else if(x.kind==="ACCEPT_FINISH_COUNTER"){
     const match=normalizeBookableMatch({...shared.match,...finishCounter,scriptedWinner:undefined});
     const rights=await contractMatches(tx,world,j,[match]);
     if(rights.length!==match.participants.length||
      !sharedTitleIsValid({...shared,match},rights,await sharedTitlesForScripts(tx,world,[shared])))
      throw Error("Talent or championship rights changed. Share a revised match.");
     const consent=await sharedCreativeReceipts(tx,world,j,[{slotId:slot.slot_id,script:{...shared,match}}],rights,own.week_index);
     next={...shared,match,creativeStatus:consent.ready?"APPROVED":"DECLINED",creativeWeek:weekIndex(j.year,j.week)};
    }else next=shared;
    const agreed=x.kind==="ACCEPT_FINISH_COUNTER";
    await tx.query(`UPDATE ppw_shared_supershow_slots SET shared_match=$4::jsonb,partner_approved=$5,
     private_match=CASE WHEN $5 THEN $4::jsonb ELSE private_match END
     WHERE world_id=$1 AND show_id=$2 AND slot_id=$3`,
     [...key,slot.slot_id,JSON.stringify(next),agreed]);
    await tx.query("UPDATE ppw_shared_supershows SET card_version=card_version+1 WHERE world_id=$1 AND show_id=$2",key);
    return {showId:j.show_id};
   }
   if(x.kind==="ORDER"){
    if(!Array.isArray(x.order)||x.order.length!==j.running_order.length||
      new Set(x.order).size!==x.order.length||x.order.some(id=>!j.running_order.includes(id)))
     throw Error("Include every shared match in the running order");
    await tx.query(`UPDATE ppw_shared_supershows SET card_version=card_version+1,
     running_order=$3 WHERE world_id=$1 AND show_id=$2`,[...key,x.order]);
    return {showId:j.show_id};
   }
   if(x.kind==="CONFIRM"){
    const slots=(await jointSlots(tx,world,j.show_id)).filter(s=>s.shared_match);
    if(slots.length<2||new Set(slots.map(s=>s.side)).size!==2||slots.some(s=>!s.partner_approved))
     throw Error("Share at least one match each and approve every partner match before confirming the card");
    const rule=await supershowWarRule(tx,world,[j.promotion_a,j.promotion_b]);
    if(rule&&slots.find(s=>s.slot_id===j.running_order.at(-1))?.shared_match?.match.stipulation!==rule.stipulation)
     throw Error("The Territory War winner has set the main event rules");
    const people=slots.flatMap(s=>s.shared_match!.match.participants.map(p=>p.personId));
    if(new Set(people).size!==people.length)throw Error("A wrestler can work only one supershow match");
    const titles=slots.flatMap(s=>s.shared_match!.match.championshipId?
     [s.shared_match!.titlePromotionId+":"+s.shared_match!.match.championshipId]:[]);
    if(new Set(titles).size!==titles.length)throw Error("Each title may be contested once");
    const sharedSlots=slots.map(s=>({slotId:s.slot_id,script:s.shared_match!}));
    const rights=await contractMatches(tx,world,j,sharedSlots.map(s=>s.script.match));
    if(rights.length!==people.length||sharedSlots.some(s=>s.script.match.participants.some(p=>
     !rights.some(c=>c.person_id===p.personId&&c.contract_id===p.contractId))))
     throw Error("A booked wrestler no longer has the agreed contract rights");
    if(!(await sharedCreativeReceipts(tx,world,j,sharedSlots,rights)).ready)
     throw Error("Request all required wrestler approvals by sharing the exact match again; a refusal requires a different script");
    const forecast=await sharedAffordability(tx,world,j,slots);
    if(!forecast.affordable)throw Error("The agreed budget or one promotion’s funds cannot cover the forecast");
    await tx.query(`UPDATE ppw_shared_supershows SET
     confirmed_a=CASE WHEN $3 THEN card_version ELSE confirmed_a END,
     confirmed_b=CASE WHEN $3 THEN confirmed_b ELSE card_version END
     WHERE world_id=$1 AND show_id=$2`,[...key,aFirst]);
    return {showId:j.show_id,forecast};
   }
   if(x.kind==="UNCONFIRM"){
    await tx.query(`UPDATE ppw_shared_supershows SET
     confirmed_a=CASE WHEN $3 THEN NULL ELSE confirmed_a END,
     confirmed_b=CASE WHEN $3 THEN confirmed_b ELSE NULL END WHERE world_id=$1 AND show_id=$2`,[...key,aFirst]);
    return {showId:j.show_id};
   }
   throw Error("Choose a supershow action");
  }});
}

async function sharedAffordability(tx:SqlRows,world:string,j:Joint,slots:JointSlot[]){
 const people=slots.flatMap(s=>s.shared_match!.match.participants.map(p=>p.contractId));
 const rows=await tx.query<{promotion_id:string;cash:number;tier:ShowTier;support:number;home_market_id:string;
  hire:number;market_id:string;capacity:number;spending_index:number;fees:number}>(`
  SELECT p.promotion_id,p.cash::double precision,p.tier,p.home_market_id,
   (coalesce(p.weekly_media_income,0)+coalesce(p.weekly_sponsor_income,0))::double precision AS support,
   v.weekly_hire_cost::double precision AS hire,v.market_id,v.capacity,m.spending_index,
   coalesce((SELECT sum(c.appearance_fee) FROM ppw_contracts c WHERE c.world_id=p.world_id
    AND c.promotion_id=p.promotion_id AND c.contract_id=ANY($5::text[])),0)::double precision AS fees
  FROM ppw_promotions p JOIN ppw_venues v ON v.world_id=p.world_id AND v.venue_id=$2 AND v.status='ACTIVE'
  JOIN ppw_markets m ON m.world_id=v.world_id AND m.market_id=v.market_id
  WHERE p.world_id=$1 AND p.promotion_id IN ($3,$4)`,[world,j.venue_id,j.promotion_a,j.promotion_b,people]);
 const a=rows.find(r=>r.promotion_id===j.promotion_a),b=rows.find(r=>r.promotion_id===j.promotion_b);
 if(!a||!b)return {affordable:false,sharedCost:0,totalCost:0};
 const upperGate=Math.round(a.capacity*originalTicketYield(j.ticket_strategy,a.spending_index));
 const production=eventProductionBudget(a.tier,"MAJOR",a.hire,upperGate,a.support,undefined,
  j.capacity_production_budget?a.capacity:undefined);
 const expenses=originalShowSettlement({seed:0,showId:j.show_id,expectedDemand:100,
  competitionFactor:1,capacity:a.capacity,ticketYield:1,venueCost:a.hire,tier:a.tier,eventType:"MAJOR",
  participants:people.length,away:a.market_id!==a.home_market_id,appearanceFees:0});
 const sharedCost=a.hire+production+expenses.travelCost;
 const totalCost=sharedCost+a.fees+b.fees;
 return {affordable:totalCost<=j.budget&&a.cash>=Math.ceil(sharedCost/2)+a.fees&&
  b.cash>=Math.floor(sharedCost/2)+b.fees,sharedCost,totalCost,ownHalf:Math.ceil(sharedCost/2)};
}

export async function prepareSharedSupershow(tx:SqlRows,world:string,normal:WeekConflictReport){
 const [j]=await tx.query<Joint&{controllers_valid:boolean;reserved:boolean;market_id:string}>(`
  SELECT ${jointColumns},${exactHumanPartnershipSql("j")} AS controllers_valid,v.market_id,
   EXISTS(SELECT 1 FROM ppw_booking_drafts d WHERE d.world_id=j.world_id AND d.year=j.year AND d.week=j.week
    AND d.promotion_id IN (j.promotion_a,j.promotion_b) AND d.status='SUBMITTED'
    AND (d.booking_class='PREMIUM' OR d.show_day=j.day))
   OR EXISTS(SELECT 1 FROM ppw_playtest_dark_weeks off WHERE off.world_id=j.world_id AND off.year=j.year
     AND off.week=j.week AND off.promotion_id IN (j.promotion_a,j.promotion_b))
   OR EXISTS(SELECT 1 FROM ppw_commercial_deals deal WHERE deal.world_id=j.world_id
    AND deal.promotion_id IN (j.promotion_a,j.promotion_b) AND deal.kind='BROADCAST' AND deal.status='ACTIVE'
    AND deal.airing_day=j.day AND ((j.year-1)*52+j.week-1) BETWEEN deal.start_week_index AND deal.end_week_index) AS reserved
  FROM ppw_shared_supershows j JOIN ppw_venues v ON v.world_id=j.world_id AND v.venue_id=j.venue_id
  WHERE j.world_id=$1 AND j.year=$2 AND j.week=$3 AND j.status='NEGOTIATING'`,[world,normal.year,normal.week]);
 if(!j)return normal;
 const key=[world,j.show_id];
 async function cancel(reason:string){
  await tx.query(`WITH cancelled AS (UPDATE ppw_shared_supershows SET status='CANCELLED',cancellation_reason=$3
   WHERE world_id=$1 AND show_id=$2 RETURNING show_id)
   UPDATE ppw_booking_drafts SET status='CANCELLED' WHERE world_id=$1 AND draft_id=(SELECT show_id FROM cancelled)`,
   [...key,reason]);
  return normal;
 }
 if(!j.controllers_valid||!j.approved_a||!j.approved_b||j.confirmed_a!==j.card_version||j.confirmed_b!==j.card_version)
  return cancel("MISSING_FINAL_CONSENT");
 if(j.reserved)return cancel("ORDINARY_SCHEDULE_TAKES_PRIORITY");
 const slots=(await jointSlots(tx,world,j.show_id)).filter(s=>s.shared_match);
 if(!(await sharedAffordability(tx,world,j,slots)).affordable)return cancel("UNAFFORDABLE");
 const matches=slots.map(slot=>slot.shared_match!);
 const rights=await contractMatches(tx,world,j,matches.map(s=>s.match));
 const titles=await sharedTitlesForScripts(tx,world,matches);
 for(const slot of slots){
  const script=slot.shared_match!;
  const contracts=rights.filter(c=>script.match.participants.some(p=>p.personId===c.person_id));
  if(contracts.length!==script.match.participants.length||script.match.participants.some(p=>
   !contracts.some(c=>c.person_id===p.personId&&c.contract_id===p.contractId))||
   !sharedTitleIsValid(script,contracts,titles))
   return cancel("TALENT_OR_TITLE_UNAVAILABLE");
 }
 const consent=await sharedCreativeReceipts(tx,world,j,slots.map(s=>({slotId:s.slot_id,script:s.shared_match!})),rights);
 if(!consent.ready)return cancel("TALENT_OR_TITLE_UNAVAILABLE");
 // The optional event enters the ordinary canonical card pipeline only here.
 // An invalid or conflicted event releases its claim before any fees or dates.
 await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,show_day,venue_id,
  market_id,event_type,ticket_strategy,event_importance,show_name,booking_class)
  VALUES($1,$2,$3,$4,$5,$6,$7,$8,'MAJOR',$9,87,$10,'PREMIUM')`,
  [...key,j.promotion_a,j.year,j.week,j.day,j.venue_id,j.market_id,j.ticket_strategy,j.name]);
 if(consent.receipts.length)await tx.query(`INSERT INTO ppw_match_creative_consents
  (world_id,show_id,slot_id,person_id,contract_id,signature,decision,score,decided_week_index)
  SELECT $1,$2,x."slotId",x."personId",x."contractId",x.signature,x.decision,x.score,x."decidedWeekIndex"
  FROM jsonb_to_recordset($3::jsonb) x("slotId" text,"personId" text,"contractId" text,
   signature text,decision text,score integer,"decidedWeekIndex" integer)
  ON CONFLICT DO NOTHING`,[world,j.show_id,JSON.stringify(consent.receipts)]);
 const scripts=slots.map(s=>({slot_id:s.slot_id,position:j.running_order.indexOf(s.slot_id),kind:"MATCH" as const,
  payload:{...s.shared_match!.match,titlePromotionId:s.shared_match!.titlePromotionId}}));
 let snapshot;
 try{snapshot=await snapshotPreparedShowDemand(tx,world,j.promotion_a,j.show_id,scripts);
  if(!j.capacity_production_budget)delete snapshot.capacityProductionBudget;
 }
 catch(error){
  if(error instanceof Error&&/Prepared show needs|Original book|drawing-power/.test(error.message))
   return cancel("VENUE_OR_MARKET_UNAVAILABLE");
  throw error;
 }
 await tx.query(`WITH card AS (INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
  SELECT $1,$2,x.slot_id,x.position,'MATCH',x.payload FROM jsonb_to_recordset($3::jsonb)
   x(slot_id text,position integer,payload jsonb) RETURNING slot_id),
  admitted AS (UPDATE ppw_shared_supershows SET status='SUBMITTED' WHERE world_id=$1 AND show_id=$2)
  UPDATE ppw_booking_drafts SET status='SUBMITTED',booking_expected_demand=$4,booking_ticket_yield=$5,
   booking_snapshot_fingerprint=$6,capacity_production_budget=$7 WHERE world_id=$1 AND draft_id=$2`,
  [...key,JSON.stringify(scripts),snapshot.expectedDemand,snapshot.ticketYield,preparedDraftFingerprint({
   worldId:world,showId:j.show_id,promotionId:j.promotion_a,year:j.year,week:j.week,
   day:j.day,venueId:j.venue_id,slots:scripts,commercial:snapshot
  }),j.capacity_production_budget]);
 const combined=await inspectWeekConflicts(tx,world);
 if(!combined.provisionalClear)return cancel("RESOURCE_OR_WRESTLER_CONFLICT");
 return combined;
}

export function jointContractRightSql(contract:string,promotion:string,show:string){
 return `(${contract}.founding_home_contract_id IS NULL AND EXISTS(SELECT 1 FROM ppw_shared_supershows j WHERE j.world_id=${contract}.world_id AND j.show_id=${show}
  AND j.status IN ('SUBMITTED','CERTIFIED') AND j.promotion_a=${promotion}
  AND j.promotion_b=${contract}.promotion_id))`;
}
