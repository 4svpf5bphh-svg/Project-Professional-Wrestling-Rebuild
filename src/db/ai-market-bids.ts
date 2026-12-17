import {contractRole,suggestedContractRole,type ContractRole} from "../domain/contract-roles.js";
import {createHash} from "node:crypto";
import {canAcceptTerms,marketWeeklyValue,limitedRecruitmentRates,maxPurchasedDates,minimumExclusiveWeeklyGuarantee,
 OUTSIDE_APPROACH_WEEKS,type ExistingCommitment,type OfferTerms,type PersonEconomics} from "../domain/contract-economics.js";
import {marketOfferScore} from "../domain/market-offer-score.js";
import type {Philosophy} from "../domain/promotion-house-style.js";
import {aiPromotionIdentity} from "../domain/ai-promotion-strategy.js";
import {ORIGINAL_ROSTER_TARGET,type PromotionTier} from "../domain/living-career.js";
import {strategicRosterNeed,strategicTalentFit} from "./living-world-promotions.js";
import type {SqlRows} from "./world-operations.js";
import {weekDateRangeSql} from "./week-date-sql.js";

interface Club extends Record<string,unknown> {
 promotion_id:string;tier:PromotionTier;reach:number;cash:number;weekly_room:number;
 acceptance_threshold:number;booking_philosophy:Philosophy|null;home_market_id:string|null;
 cadence:number;upcoming_capacity:number;size:number;women:number;top:number;risk:number;craft:number;stars:number;
 pending:number;reserved:number;reserved_bonus:number;
 coverage:readonly [string,"MEN"|"WOMEN",number][];
}
interface Candidate extends Record<string,unknown> {
 person_id:string;booking_division:"MEN"|"WOMEN";profile:PersonEconomics;
 relationships:Record<string,[boolean,number]>|null;
 commitments:(ExistingCommitment&{promotionId:string;home?:string;hasRenewal?:boolean})[];legend_members:string[]|null;
}
const newBidInterval=4;
const incumbentRenewalWindow=8;
const poachPopularity:Readonly<Record<PromotionTier,number>>={
 LOCAL:52,INDEPENDENT:57,RISING:62,NATIONAL:67,GLOBAL:74
};
const meanWeeklyCost=(offer:OfferTerms)=>offer.weeklyGuarantee+
 offer.appearanceFee*offer.dateEntitlement/offer.termWeeks;

function affordable(club:Club,terms:OfferTerms,replacing?:OfferTerms){
 const extra=meanWeeklyCost(terms);
 const committed=club.reserved-(replacing?meanWeeklyCost(replacing):0)+extra;
 const bonus=club.reserved_bonus-(replacing?.signingBonus??0)+terms.signingBonus;
 return committed<=club.weekly_room*.24&&bonus+4*committed<=club.cash*.12;
}

/** Open the next week's offers from roster and certified accounts alone.
 * The planner never selects human terms, private cards or rival wages. */
export async function queueAiMarketBids(tx:SqlRows,worldId:string,index:number,seed:string,opening=false){
 const week=index+1;
 const clubs=await tx.query<Club>(`
  WITH staffing AS (
   SELECT promotion_id,sum(weekly_salary) AS cost FROM ppw_staff_employments
    WHERE world_id=$1 AND status='ACTIVE' AND $2 BETWEEN start_week_index AND expires_week_index
    GROUP BY promotion_id
  ), service AS MATERIALIZED (
   SELECT c.promotion_id,c.person_id,c.role_expectation,c.weekly_guarantee,c.appearance_fee,c.family,
    c.remaining_dates,c.start_week_index,c.expires_week_index,p.manager_only,p.booking_division,p.popularity
   FROM ppw_contracts c JOIN ppw_people p USING(world_id,person_id)
   WHERE c.world_id=$1 AND c.status='SIGNED' AND p.status IN ('ACTIVE','INJURED')
    AND c.start_week_index<=$2+4 AND c.expires_week_index>=$2
  ), role_weeks AS (
   SELECT promotion_id,role_expectation,booking_division,
    sum(CASE WHEN family='EXCLUSIVE' THEN 1.0
     ELSE least(1.0,coalesce(remaining_dates,0)::numeric/greatest(1,expires_week_index-$2+1)) END) AS dates_per_week
   FROM service WHERE NOT manager_only AND expires_week_index >= $2+4 AND booking_division IN ('MEN','WOMEN')
   GROUP BY 1,2,3
  ), role_coverage AS (
   SELECT promotion_id,jsonb_agg(jsonb_build_array(role_expectation,booking_division,dates_per_week)
     ORDER BY role_expectation,booking_division) AS coverage FROM role_weeks GROUP BY promotion_id
  ), rosters AS (
   SELECT c.promotion_id,
    greatest(sum(c.weekly_guarantee+c.appearance_fee::numeric*coalesce(c.remaining_dates,0)/
     greatest(1,c.expires_week_index-$2)) FILTER(WHERE $2+1 BETWEEN c.start_week_index AND c.expires_week_index),
     sum(c.weekly_guarantee+c.appearance_fee::numeric*coalesce(c.remaining_dates,0)/
     greatest(1,c.expires_week_index-$2+1)) FILTER(WHERE $2 BETWEEN c.start_week_index AND c.expires_week_index),
     sum(c.weekly_guarantee+c.appearance_fee::numeric*coalesce(c.remaining_dates,0)/
      greatest(1,c.expires_week_index-$2+1)) FILTER(WHERE $2+4 BETWEEN c.start_week_index AND c.expires_week_index)) AS cost,
    sum(CASE WHEN NOT c.manager_only AND c.expires_week_index>=$2+4 THEN
     CASE WHEN c.family='EXCLUSIVE' THEN 1.0
      ELSE least(1.3,coalesce(c.remaining_dates,0)::numeric/greatest(1,c.expires_week_index-$2+1))
     END ELSE 0 END) AS upcoming_capacity,
    count(DISTINCT c.person_id) FILTER(WHERE c.expires_week_index>=$2+4 AND NOT c.manager_only AND
     (c.family='EXCLUSIVE' OR c.remaining_dates>0))::integer AS size,
    count(DISTINCT c.person_id) FILTER(WHERE c.expires_week_index>=$2+4 AND c.booking_division='WOMEN' AND
     (c.family='EXCLUSIVE' OR c.remaining_dates>0))::integer AS women,
    max(c.popularity) FILTER(WHERE c.expires_week_index>=$2+4 AND NOT c.manager_only AND
     (c.family='EXCLUSIVE' OR c.remaining_dates>0)) AS top
   FROM service c GROUP BY c.promotion_id
  ), venues AS (
   -- At resolution only the latest three weeks roll forward. Forecast the
   -- fourth from regular service, never another windfall from a past PPV.
   SELECT e.promotion_id,sum(e.incremental_cash)/6.0 AS contribution,
    (coalesce(sum(e.incremental_cash) FILTER(WHERE ${weekDateRangeSql("e","$2-3","$2-1")}),0)
     +coalesce(sum(e.incremental_cash) FILTER(WHERE d.booking_class='REGULAR'),0)/6.0)/4.0 AS rolling
   FROM ppw_show_economics e JOIN ppw_booking_drafts d ON d.world_id=e.world_id AND d.draft_id=e.show_id
   WHERE e.world_id=$1 AND ${weekDateRangeSql("e","$2-6","$2-1")}
   GROUP BY e.promotion_id
  ), pending AS (
   SELECT promotion_id,count(*)::integer AS total,
    sum((terms->>'weeklyGuarantee')::numeric+(terms->>'appearanceFee')::numeric*
     (terms->>'dateEntitlement')::numeric/greatest(1,(terms->>'termWeeks')::integer)) AS reserved,
    sum((terms->>'signingBonus')::numeric) AS bonus
   FROM ppw_contract_offers WHERE world_id=$1 AND status='PENDING' AND ai_bid
   GROUP BY promotion_id
  )
  SELECT p.promotion_id,p.tier,p.media_reach AS reach,p.cash::float8 AS cash,
   w.offer_acceptance_threshold AS acceptance_threshold,p.booking_philosophy,p.home_market_id,
   (p.weekly_media_income+p.weekly_sponsor_income-p.weekly_fixed_overhead-
    coalesce(s.cost,0)-coalesce(r.cost,0)+coalesce(least(
     venues.contribution*CASE WHEN venues.contribution>0 THEN .65 ELSE 1 END,
     venues.rolling*CASE WHEN venues.rolling>0 THEN .55 ELSE 1 END),0))::float8 AS weekly_room,
   coalesce(p.event_cadence_weeks,2) AS cadence,coalesce(r.upcoming_capacity,0)::float8 AS upcoming_capacity,
   coalesce(r.size,0) AS size,coalesce(r.women,0) AS women,coalesce(r.top,0) AS top,
   coalesce(pending.total,0) AS pending,coalesce(pending.reserved,0)::float8 AS reserved,
   coalesce(pending.bonus,0)::float8 AS reserved_bonus,coalesce(role_coverage.coverage,'[]') AS coverage,
   p.ai_risk_tolerance AS risk,p.ai_match_quality_preference AS craft,p.ai_star_preference AS stars
  FROM ppw_promotions p JOIN ppw_worlds w USING(world_id)
  LEFT JOIN rosters r USING(promotion_id) LEFT JOIN staffing s USING(promotion_id)
  LEFT JOIN venues USING(promotion_id) LEFT JOIN pending USING(promotion_id) LEFT JOIN role_coverage USING(promotion_id)
  WHERE p.world_id=$1 AND p.management_mode='AI' AND p.lifecycle='ACTIVE'
   AND p.financial_distress='HEALTHY' AND p.last_weekly_net IS NOT NULL
   AND (p.runway_weeks IS NULL OR p.runway_weeks>=28)
   AND p.cash>12*p.weekly_fixed_overhead AND p.media_reach IS NOT NULL
   AND p.ai_risk_tolerance IS NOT NULL AND p.ai_match_quality_preference IS NOT NULL
   AND p.ai_star_preference IS NOT NULL
   AND NOT EXISTS(SELECT 1 FROM ppw_promotion_controls c
    WHERE c.world_id=p.world_id AND c.promotion_id=p.promotion_id AND c.active)
  ORDER BY p.promotion_id LIMIT 129`,[worldId,week]);
 if(clubs.length>128)throw new Error("AI market promotion limit exceeded");
 const eligible=clubs.filter(club=>club.weekly_room>1000);
 if(!eligible.length)return 0;
 // Finalists see their own offer and the deadline only. They can stand or
 // revise within their planned reserve before the human window opens.
 const finals=await tx.query<{offer_id:string;promotion_id:string;terms:OfferTerms}>(`
  SELECT offer_id,promotion_id,terms FROM ppw_contract_offers
  WHERE world_id=$1 AND ai_bid AND status='PENDING' AND final_week_index=$2
   AND NOT final_terms_revised AND promotion_id=ANY($3::text[])
  ORDER BY promotion_id,offer_id`,[worldId,week,eligible.map(club=>club.promotion_id)]);
 const revisions=finals.flatMap(offer=>{
  const club=eligible.find(candidate=>candidate.promotion_id===offer.promotion_id)!;
  const key=offer.terms.family==="EXCLUSIVE"?"weeklyGuarantee":"appearanceFee";
  const terms={...offer.terms,[key]:Math.round(offer.terms[key]*1.08)};
  if(terms[key]<=offer.terms[key]||!affordable(club,terms,offer.terms))return [];
  // Pending already contains each original package. Reserve just the delta
  // before considering the next finalist for this company.
  club.reserved+=meanWeeklyCost(terms)-meanWeeklyCost(offer.terms);
  return [{offer_id:offer.offer_id,terms}];
 });
 if(revisions.length)await tx.query(`
  UPDATE ppw_contract_offers o SET terms=r.terms,final_terms_revised=true
  FROM jsonb_to_recordset($2::jsonb) r(offer_id text,terms jsonb)
  WHERE o.world_id=$1 AND o.offer_id=r.offer_id
 `,[worldId,JSON.stringify(revisions)]);
 const understaffed=(club:Club)=>club.upcoming_capacity<(club.tier==="LOCAL"?6:club.tier==="INDEPENDENT"?10:15)/Math.max(1,club.cadence);
 const ready=eligible.filter(p=>p.pending===0&&(week%newBidInterval===0||understaffed(p)));
 if(!ready.length)return 0;
 const candidates=await tx.query<Candidate>(`
  WITH pool AS (
   SELECT p.*,
    CASE WHEN p.career_stage='SPECIAL_ATTRACTION' THEN 'ATTRACTION'
     WHEN p.popularity*.6+p.recognition*.4>=85 THEN 'HEADLINE'
     WHEN p.popularity*.6+p.recognition*.4>=72 THEN 'FEATURE'
     WHEN p.career_stage='PROSPECT' AND p.popularity*.6+p.recognition*.4<55 THEN 'PROSPECT'
     WHEN p.popularity*.6+p.recognition*.4>=56 THEN 'MID'
     WHEN p.popularity*.6+p.recognition*.4<38 AND p.match_craft>=48 THEN 'ENHANCEMENT'
     ELSE 'SUPPORT' END AS scouting_band,
    NOT EXISTS(SELECT 1 FROM ppw_signed_service_windows s
     WHERE s.world_id=p.world_id AND s.person_id=p.person_id AND s.status='SIGNED'
      AND s.expires_week_index>=$2) AS is_free_agent
   FROM ppw_people p
   WHERE p.world_id=$1 AND p.status='ACTIVE' AND NOT p.manager_only AND p.booking_division IN ('MEN','WOMEN')
    AND p.recognition IS NOT NULL AND p.popularity IS NOT NULL AND p.in_ring_quality IS NOT NULL
    AND p.match_craft IS NOT NULL AND p.presentation IS NOT NULL AND p.stamina IS NOT NULL
    AND p.fatigue IS NOT NULL AND p.morale IS NOT NULL AND p.career_stage IS NOT NULL
    AND p.contract_priorities IS NOT NULL
    AND NOT EXISTS(SELECT 1 FROM ppw_contract_offers final
     WHERE final.world_id=p.world_id AND final.person_id=p.person_id AND final.final_week_index=$2)
    AND NOT EXISTS(SELECT 1 FROM ppw_world_legend_unlocks legend
     WHERE legend.world_id=p.world_id AND p.person_id=ANY(legend.person_ids)
      AND legend.ai_eligible_from_week_index>$2)
    AND NOT EXISTS(SELECT 1 FROM ppw_signed_service_windows c
     WHERE c.world_id=p.world_id AND c.person_id=p.person_id AND c.status='SIGNED' AND c.family='EXCLUSIVE'
      AND c.expires_week_index>=$2+$3)
  ), prospects AS (
   SELECT person_id,row_number() OVER(PARTITION BY booking_division,scouting_band
    ORDER BY (in_ring_quality+match_craft+presentation)*.27+coalesce(stamina,50)*.10-
    coalesce(fatigue,0)*.18+coalesce(momentum,50)*.07 DESC,person_id) AS shortlist_rank
   FROM pool WHERE is_free_agent
  ), shortlist_ids AS (
   (SELECT person_id FROM pool
    ORDER BY .3*popularity+.22*recognition+.25*match_craft+.23*presentation+
     coalesce(momentum,50)*.065 DESC,person_id LIMIT 120)
   UNION
   (SELECT person_id FROM prospects WHERE shortlist_rank<=8)
  ), shortlist AS (
   SELECT p.* FROM pool p JOIN shortlist_ids s USING(person_id)
  )
  SELECT p.person_id,p.booking_division,legend.person_ids AS legend_members,
   jsonb_build_object('recognition',p.recognition,'popularity',p.popularity,
    'inRingQuality',p.in_ring_quality,'matchCraft',p.match_craft,'presentation',p.presentation,
    'stamina',p.stamina,'fatigue',p.fatigue,'weeklyServiceCapacity',p.weekly_service_capacity,
    'careerStage',p.career_stage,'morale',p.morale,'priorities',p.contract_priorities,
    'merchandiseLeverage',p.merchandise_leverage) AS profile,
   coalesce(service.windows,'[]') AS commitments,
   (SELECT jsonb_object_agg(rel.promotion_id,jsonb_build_array(rel.prior,
     CASE WHEN rel.annual IS NULL THEN coalesce(rel.trust,50)
      ELSE round(((coalesce(rel.trust,50)+rel.annual)/2)::numeric,1) END))
    FROM (
     SELECT promotion_id,bool_or(prior) AS prior,max(trust) AS trust,max(annual) AS annual FROM (
      SELECT promotion_id,true AS prior,NULL::float8 AS trust,NULL::float8 AS annual FROM ppw_contracts
       WHERE world_id=$1 AND person_id=p.person_id AND promotion_id=ANY($4::text[])
      UNION ALL SELECT promotion_id,false,trust,NULL FROM ppw_backstage_promotion_trust
       WHERE world_id=$1 AND person_id=p.person_id AND promotion_id=ANY($4::text[])
      UNION ALL SELECT promotion_id,false,NULL,trust FROM ppw_promotion_talent_trust
       WHERE world_id=$1 AND person_id=p.person_id AND promotion_id=ANY($4::text[])
     ) facts GROUP BY promotion_id
    ) rel) AS relationships
  FROM shortlist p
  LEFT JOIN LATERAL (
   SELECT person_ids FROM ppw_world_legend_unlocks legend
   WHERE legend.world_id=p.world_id AND p.person_id=ANY(legend.person_ids)
   ORDER BY legend.legend_id LIMIT 1
  ) legend ON true
  LEFT JOIN LATERAL (
   SELECT jsonb_agg(jsonb_build_object('contractId',c.contract_id,'promotionId',c.promotion_id,
    'home',CASE WHEN c.family='EXCLUSIVE' THEN employer.home_market_id END,
    'family',c.family,'status',c.status,'remainingDates',c.remaining_dates,
    'startWeekIndex',c.start_week_index,'expiresWeekIndex',c.expires_week_index,
    'hasRenewal',EXISTS(SELECT 1 FROM ppw_contract_renewal_proposals rp
     WHERE rp.world_id=c.world_id AND rp.contract_id=c.contract_id
      AND rp.status IN ('PENDING','ACCEPTED'))) ORDER BY c.expires_week_index,c.contract_id) AS windows
   FROM ppw_signed_service_windows c JOIN ppw_promotions employer USING(world_id,promotion_id) WHERE c.world_id=p.world_id AND c.person_id=p.person_id
    AND c.status='SIGNED' AND c.expires_week_index>=$2
  ) service ON true
 `,[worldId,week,OUTSIDE_APPROACH_WEEKS,ready.map(c=>c.promotion_id)]);
 const firstStart=week+(opening?0:1);
 const bids:{offer_id:string;person_id:string;promotion_id:string;source_contract_id:string|null;terms:OfferTerms;ai_bundle_id:string|null}[]=[];
 const byId=new Map(candidates.map(p=>[p.person_id,p]));
 for(const club of ready){
  if(opening&&bids.length>=2)break;
  const target=ORIGINAL_ROSTER_TARGET[club.tier];
  const roster={size:club.size,target,women:club.women,topPopularity:club.top};
  const identity=aiPromotionIdentity({riskTolerance:club.risk,matchQualityPreference:club.craft,starPreference:club.stars});
  const weeklyBudgetCap=club.weekly_room*.24;
  const coverage=new Map<string,number>();
  for(const [signed,division,capacity] of club.coverage){
   const role=contractRole(signed);
   if(!role)continue;
   const key=division+":"+role;
   coverage.set(key,(coverage.get(key)??0)+capacity*club.cadence);
  }
  const opportunity:Record<ContractRole,number>={
   MAIN_EVENT:2.2,UPPER_CARD:2.1,MID_CARD:3,LOWER_CARD:2.4,
   ENHANCEMENT_TALENT:1.25,DEVELOPMENTAL:1.35,SPECIAL_ATTRACTION:.38,
  };
  const possible=candidates.flatMap(candidate=>{
   if(opening&&candidate.commitments.length)return [];
   const p=candidate.profile;
   const legacy={person_id:candidate.person_id,booking_division:candidate.booking_division,
    career_stage:p.careerStage,recognition:p.recognition,popularity:p.popularity,
    in_ring_quality:p.inRingQuality,match_craft:p.matchCraft,presentation:p.presentation,
    contract_priorities:p.priorities};
   const own=candidate.commitments.filter(c=>c.promotionId===club.promotion_id&&c.family!=="ONE_OFF");
   if(own.some(c=>c.hasRenewal))return [];
   const incumbent=own.at(-1);
   // Do not waste a market bid slot on an already-signed wrestler whose deal
   // is not nearing expiry or already has an arranged renewal.
   if(incumbent&&incumbent.expiresWeekIndex>week+incumbentRenewalWindow)return [];
   const short=understaffed(club);
   const role=suggestedContractRole({draw:p.popularity*.6+p.recognition*.4,craft:p.matchCraft,stage:p.careerStage});
   const bookedCapacity=coverage.get(candidate.booking_division+":"+role)??0;
   const desired=opportunity[role]*(candidate.booking_division==="WOMEN"?.64:1);
   const gap=Math.max(0,1-bookedCapacity/desired);
   const featureCoverage=(coverage.get(candidate.booking_division+":MAIN_EVENT")??0)+
    (coverage.get(candidate.booking_division+":UPPER_CARD")??0);
   const stableFeature=featureCoverage>=(candidate.booking_division==="WOMEN"?1:1.6);
   const capacityFit=role==="SPECIAL_ATTRACTION"?12:role==="MAIN_EVENT"?19:
    role==="ENHANCEMENT_TALENT"&&stableFeature?40:role==="LOWER_CARD"&&stableFeature?32:22;
   const rosterGap=gap*capacityFit;
   const supporting=role==="MID_CARD"||role==="LOWER_CARD"||role==="ENHANCEMENT_TALENT"||role==="DEVELOPMENTAL";
   const need=strategicRosterNeed(legacy,roster);
   if(need<0&&!incumbent&&!short&&!(supporting&&gap>.68&&club.size<target))return [];
   if(candidate.commitments.some(term=>term.family==="EXCLUSIVE")&&
    p.popularity<poachPopularity[club.tier]&&!incumbent)return [];

   let price:number;
   try{price=marketWeeklyValue(p);}catch{return [];}
   const freeAgentBonus=candidate.commitments.length===0?4:0;
   const depthFit=supporting&&candidate.commitments.length===0?
    Math.max(0,75-p.popularity)*(short?.36:gap*.21)+
    ((p.matchCraft+p.stamina)/2-55)*.14:0;
   return [{candidate,price,score:strategicTalentFit(legacy,identity)+Math.max(0,need)+(incumbent?8:freeAgentBonus)+depthFit+rosterGap+
    (p.merchandiseLeverage??0)*5,incumbent,role}];
  }).sort((a,b)=>b.score-a.score||a.candidate.person_id.localeCompare(b.candidate.person_id));
  function packageFor(candidate:Candidate,incumbent:Candidate["commitments"][number]|undefined,bundleId:string|null){
   try{
    const p=candidate.profile,price=marketWeeklyValue(p);
    const expiring=candidate.commitments.reduce((end,c)=>Math.max(end,c.expiresWeekIndex),firstStart-1);
    const start=incumbent?incumbent.expiresWeekIndex+1:Math.max(firstStart,expiring+1);
    const draw=p.popularity*.6+p.recognition*.4;
    const role=suggestedContractRole({draw,craft:p.matchCraft,stage:p.careerStage});
    const external=candidate.commitments.length>0&&!incumbent;
    const exclusive:OfferTerms={family:"EXCLUSIVE",roleExpectation:role,
     creativeControl:external&&p.priorities.role>=24&&p.popularity>=78?"CONSULTATION":"NONE",
     startWeekIndex:start,termWeeks:26,dateEntitlement:26,
     weeklyGuarantee:Math.max(minimumExclusiveWeeklyGuarantee(price),Math.round(price*(external ? .91 : .81))),
     appearanceFee:0,signingBonus:0};
    const exclusiveCompetitive:OfferTerms={...exclusive,
     creativeControl:external&&p.popularity>=74?"CONSULTATION":exclusive.creativeControl,
     weeklyGuarantee:Math.max(minimumExclusiveWeeklyGuarantee(price),Math.round(price*(external ? 1.04 : .96))),
     signingBonus:Math.round(price*1.5)};
    const limitedStart=incumbent?start:candidate.commitments.filter(c=>c.family==="EXCLUSIVE")
     .reduce((available,c)=>Math.max(available,c.expiresWeekIndex+1),firstStart);
    const maxDates=maxPurchasedDates(p,limitedStart,26,candidate.commitments,week);
    const dates=Math.min(role==="SPECIAL_ATTRACTION"?5:
     role==="ENHANCEMENT_TALENT"?Math.ceil(13/Math.max(1,club.cadence)):
     understaffed(club)?
     Math.ceil(26/Math.max(1,club.cadence)*.78):12,maxDates);
    const rate=role==="ENHANCEMENT_TALENT"?.77:role==="DEVELOPMENTAL"?.85:1;
    const limited:OfferTerms={...exclusive,family:"LIMITED_NON_EXCLUSIVE",startWeekIndex:limitedStart,dateEntitlement:dates,
     ...limitedRecruitmentRates(price,role,false)};
    const limitedCompetitive:OfferTerms={...limited,dateEntitlement:Math.min(dates,maxDates),
     ...limitedRecruitmentRates(price,role,true),
     signingBonus:external?Math.round(price):0};
    const id="ai-market:"+createHash("sha256").update(JSON.stringify(
     [club.promotion_id,candidate.person_id,week])).digest("hex").slice(0,32);
    const offerExclusive=!bundleId&&club.tier!=="LOCAL"&&
     p.popularity>=Math.max(68,poachPopularity[club.tier])&&
     (Boolean(incumbent)||start<=week+OUTSIDE_APPROACH_WEEKS+1);
    const oneOff:OfferTerms={...limited,family:"ONE_OFF",termWeeks:1,dateEntitlement:1,
     roleExpectation:suggestedContractRole({draw,craft:p.matchCraft,stage:p.careerStage,oneOff:true}),
     creativeControl:"NONE",weeklyGuarantee:0,appearanceFee:Math.round(price*.83),signingBonus:0};
    const packages=offerExclusive?[exclusive,exclusiveCompetitive,limited,limitedCompetitive]:
     !incumbent&&!bundleId&&(role==="SPECIAL_ATTRACTION"||role==="ENHANCEMENT_TALENT")?
      [limited,oneOff,limitedCompetitive]:[limited,limitedCompetitive];
    // A rotation slot need not carry a full season of guaranteed pay.
    // Trade a smaller call on availability for a stronger per-show fee.
    const support=["ENHANCEMENT_TALENT","DEVELOPMENTAL","LOWER_CARD","MID_CARD"].includes(role);
    if(support&&dates>1){
     packages.push({...limited,dateEntitlement:Math.ceil(dates*.6),
      weeklyGuarantee:Math.round(price*.16*rate),appearanceFee:Math.round(price*1.15)});
    }
    const active=candidate.commitments.find(c=>c.family==="EXCLUSIVE"&&c.startWeekIndex<=week);
    const [prior,trust]=candidate.relationships?.[club.promotion_id]??[false,50];
    const ranked=packages.flatMap(terms=>{
     if(!terms.dateEntitlement||terms.startWeekIndex>week+52||!affordable(club,terms)||
      canAcceptTerms(p,terms,candidate.commitments,week))return [];
     const score=marketOfferScore(p,terms,{personId:candidate.person_id,promotionId:club.promotion_id,
      seed,decisionWeek:week,aiBidId:id,tier:club.tier,mediaReach:club.reach,trust,prior,renewal:!!incumbent,
      philosophy:club.booking_philosophy,activeExclusive:!!active,
      sameCircuit:active?.home!=null&&active.home===club.home_market_id});
     const surplus=score-club.acceptance_threshold;
     if(surplus<0)return [];
     // A close contest is within three points. Do not chase excess utility
     // once the offer is credible. Pay for usable dates and exclusive rights.
     const service=terms.family==="EXCLUSIVE"?1.35:Math.min(1,terms.dateEntitlement/Math.max(1,dates));
     const share=(meanWeeklyCost(terms)+terms.signingBonus/terms.termWeeks)/weeklyBudgetCap;
     const value=service*6+Math.min(3,surplus)-share*9;
     return [{terms,value}];
    }).sort((a,b)=>b.value-a.value);
    const best=ranked[0];
    return best?{offer_id:id,person_id:candidate.person_id,promotion_id:club.promotion_id,
     source_contract_id:incumbent?.contractId??null,terms:best.terms,ai_bundle_id:bundleId,value:best.value}:null;
   }catch(error){
    if(!(error instanceof Error)||error.message!=="Original wrestler contract economics not imported")throw error;
    return null;
   }
  }
  // Keep the auction bounded while giving candidates from the distinct
  // openings a chance to be evaluated before the strong general shortlist.
  const bestByBand=new Map<string,(typeof possible)[number]>();
  const affordableByBand=new Map<string,(typeof possible)[number]>();
  for(const entry of possible){
   const key=entry.candidate.booking_division+":"+entry.role;
   if(!bestByBand.has(key))bestByBand.set(key,entry);
   if(!entry.candidate.commitments.length&&entry.price<(affordableByBand.get(key)?.price??Infinity))
    affordableByBand.set(key,entry);
  }
  const shortlist=[...new Set([...possible.slice(0,24),...bestByBand.values(),...affordableByBand.values()])].sort((a,b)=>b.score-a.score||
   a.candidate.person_id.localeCompare(b.candidate.person_id));
  let selected:typeof bids=[];
  let highest=-Infinity;
  for(const {candidate,incumbent,score} of shortlist){
   const members=candidate.legend_members??[candidate.person_id];
   const team=members.length>1;
   if(members.length>2||team&&(club.size+2>target||members.some(id=>!byId.has(id)||byId.get(id)!.commitments.length>0)))
    continue;
   const bundleId=team?"ai-team:"+createHash("sha256").update(JSON.stringify(
    [club.promotion_id,[...members].sort(),week])).digest("hex").slice(0,32):null;
   const packages=members.map(id=>packageFor(byId.get(id)!,team?undefined:incumbent,bundleId));
   if(packages.some(p=>!p))continue;
   const offers=packages.filter(p=>p!==null);
   const total=offers.reduce((sum,bid)=>sum+meanWeeklyCost(bid.terms),0);
   const totalBonus=offers.reduce((sum,bid)=>sum+bid.terms.signingBonus,0);
   if(total>club.weekly_room*.24||totalBonus+total*4>club.cash*.12)continue;
   const value=score+offers.reduce((sum,offer)=>sum+offer.value,0)/offers.length;
   if(value>highest){
    highest=value;
    selected=offers.map(({value,...bid})=>bid);
   }
  }
  bids.push(...selected);
 }
 if(!bids.length)return 0;
 const inserted=await tx.query(`
  INSERT INTO ppw_contract_offers(world_id,offer_id,person_id,promotion_id,
   source_contract_id,submitted_week_index,terms,ai_bid,ai_bundle_id)
  SELECT $1,offer_id,person_id,promotion_id,source_contract_id,$2,terms,true,ai_bundle_id
  FROM jsonb_to_recordset($3::jsonb)
   AS bid(offer_id text,person_id text,promotion_id text,source_contract_id text,terms jsonb,ai_bundle_id text)
  ON CONFLICT DO NOTHING RETURNING offer_id
 `,[worldId,week,JSON.stringify(bids)]);
 return inserted.length;
}
