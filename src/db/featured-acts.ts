import {weekDateRangeSql} from "./week-date-sql.js";
import {deliverFeaturedAct,featuredActQuote,featuredActRoom,
 type FeaturedActOption} from "../domain/featured-act.js";
import type {MerchandisePerformer} from "../domain/merchandise.js";
import type {TransactionPool} from "./transaction.js";
import {applyWorldCommand} from "./world-commands.js";
import type {SqlRows} from "./world-operations.js";
import {crowdFollowingSql} from "./crowd-following.js";

export const featuredActEligibility=(world:string,promotion:string,person:string,week:string)=>`
 ${person}.status='ACTIVE' AND NOT ${person}.manager_only
 AND EXISTS(SELECT FROM ppw_contracts c WHERE c.world_id=${world} AND c.promotion_id=${promotion}
  AND c.person_id=${person}.person_id AND c.status='SIGNED'
  AND ${week} BETWEEN c.start_week_index AND c.expires_week_index)
 AND NOT EXISTS(SELECT FROM ppw_medical_absences m WHERE m.world_id=${world}
  AND m.person_id=${person}.person_id AND m.injured_week_index<=${week} AND m.cleared_week_index>${week})
`;

export const featuredPerformerSql=(p:string,fan:string,week:string)=>`jsonb_build_object(
 'personId',${p}.person_id,'overness',coalesce(${p}.overness,coalesce(${p}.popularity,50)*.55+coalesce(${p}.momentum,50)*.45),
 'recognition',coalesce(${p}.recognition,50),'gimmickReception',coalesce(${p}.gimmick_reception,50),
 'momentum',coalesce(${p}.momentum,50),'recentFollowing',${crowdFollowingSql(fan,week)})`;

type FeaturedEvidence={personId:string;name:string;exposure:number;performer:MerchandisePerformer;repeats?:number};

export function recentFeaturedRepeatsSql(world:string,promotion:string,person:string,week:string){
 return `(SELECT count(*)::integer FROM ppw_ledger_events receipt
  WHERE receipt.world_id=${world} AND receipt.event_type='PROMOTION_RECURRING_FINANCES'
   AND receipt.payload->>'promotionId'=${promotion}
   AND receipt.payload#>>'{featuredAct,personId}'=${person}
   AND receipt.payload#>>'{featuredAct,status}'='DELIVERED'
   AND ${weekDateRangeSql("receipt",`(${week})-3`,`(${week})-1`)})`;
}

/** Same options for the owner and AI: at most five recently certified sellers
 * and only the reachable, paid attendance from their own promotion's receipts. */
export const featuredCandidatesSql=(world:string,promotion:string,week:string,includeRepeats=false)=>`
 SELECT person.person_id AS "personId",person.name,recent.exposure,
  ${featuredPerformerSql("person","fan",week)} AS performer
  ${includeRepeats?`,${recentFeaturedRepeatsSql(world,promotion,"person.person_id",week)} AS repeats`:""}
 FROM (
  SELECT seller->>'personId' AS person_id,
   max((receipt.payload->>'merchandiseExposure')::integer) AS exposure,
   sum((seller->>'amount')::integer) AS sales
  FROM ppw_ledger_events receipt
  CROSS JOIN LATERAL jsonb_array_elements(receipt.payload->'merchandiseSellers') seller
  WHERE receipt.world_id=${world} AND receipt.event_type='SHOW_EVENT_ECONOMICS'
   AND receipt.payload->>'promotionId'=${promotion} AND ${week}>0
   AND (receipt.year,receipt.week)=((${week}-1)/52+1,(${week}-1)%52+1)
   AND receipt.payload ? 'merchandiseExposure'
  GROUP BY seller->>'personId'
 ) recent JOIN ppw_people person ON person.world_id=${world} AND person.person_id=recent.person_id
 LEFT JOIN ppw_crowd_following fan ON (fan.world_id,fan.promotion_id,fan.person_id,fan.context)
  =(${world},${promotion},person.person_id,'MATCH')
 WHERE recent.exposure>=4 AND ${featuredActEligibility(world,promotion,"person",week)}
 ORDER BY recent.sales DESC,person.person_id LIMIT 5
`;

export function featuredActOptions(evidence:readonly Omit<FeaturedEvidence,"performer">[]):FeaturedActOption[]{
 return evidence.map(({personId,name,exposure})=>({personId,name,...featuredActQuote(exposure)}));
}

export async function setFeaturedAct(pool:TransactionPool,input:{
 worldId:string;promotionId:string;playerId:string;requestId:string;expectedRevision:number;
 personId:string|null;
}){
 if(input.personId!==null&&(typeof input.personId!=="string"||!input.personId||input.personId.length>200))
  throw Error("Choose a featured wrestler");
 return applyWorldCommand(pool,{...input,requiresOpenWeek:true,commandType:"SET_FEATURED_ACT",
  execute:async tx=>{
   const [promotion]=await tx.query<{week:number;cash:number;reserve:number;overhead:number;
    options:FeaturedEvidence[]}>(`
    SELECT clock.week,p.cash::float8,coalesce(plan.cash_reserve,0)::float8 AS reserve,
     p.weekly_fixed_overhead::float8 AS overhead,
     coalesce((SELECT jsonb_agg(to_jsonb(option)) FROM (
      ${featuredCandidatesSql("p.world_id","p.promotion_id","clock.week")}) option),'[]') AS options
    FROM ppw_promotions p
    JOIN ppw_worlds w ON w.world_id=p.world_id AND w.show_economics_enabled
    CROSS JOIN LATERAL (SELECT (w.year-1)*52+w.week-1 AS week) clock
    JOIN ppw_promotion_controls c ON (c.world_id,c.promotion_id)=(p.world_id,p.promotion_id)
     AND c.player_id=$2 AND c.active
    JOIN ppw_memberships m ON (m.world_id,m.player_id)=(c.world_id,c.player_id)
    LEFT JOIN ppw_promotion_spending_plans plan ON (plan.world_id,plan.promotion_id)=(p.world_id,p.promotion_id)
    WHERE p.world_id=$1 AND p.promotion_id=$3 AND p.lifecycle='ACTIVE' AND m.status='ACTIVE'
     AND p.weekly_media_income IS NOT NULL AND p.weekly_sponsor_income IS NOT NULL AND p.weekly_fixed_overhead IS NOT NULL
   `,[input.worldId,input.playerId,input.promotionId]);
   if(!promotion)throw Error("Only your active promotion can plan a featured act");
   const option=featuredActOptions(promotion.options).find(act=>act.personId===input.personId);
   if(input.personId!==null&&(!option||option.cost>featuredActRoom(promotion.cash,promotion.reserve,promotion.overhead)))
    throw Error("Choose a recent seller and leave enough cash for your operating reserve");
   await tx.query(`
    UPDATE ppw_promotions SET featured_act_person_id=$3,
     featured_act_week_index=$4,featured_act_contacts=$5
    WHERE world_id=$1 AND promotion_id=$2`,
    [input.worldId,input.promotionId,option?.personId??null,option?promotion.week:null,option?.contacts??null]);
   return {weekIndex:promotion.week,commitment:option??null};
  }});
}

/** Decide for next week from the completed week's results. The AI sees the
 * same options and open-week medical/financial state a manager would see. */
export async function prepareAiFeaturedActs(tx:SqlRows,worldId:string,weekIndex:number){
 const ai=await tx.query<{promotion_id:string;cash:number;reserve:number;overhead:number;
  reach:number;options:FeaturedEvidence[]}>(`
  SELECT p.promotion_id,p.cash::float8,coalesce(plan.cash_reserve,0)::float8 AS reserve,
   p.weekly_fixed_overhead::float8 AS overhead,p.media_reach AS reach,
   coalesce((SELECT jsonb_agg(to_jsonb(option)) FROM (
    ${featuredCandidatesSql("p.world_id","p.promotion_id","$2::integer",true)}) option),'[]') AS options
  FROM ppw_promotions p JOIN ppw_worlds w ON w.world_id=p.world_id AND w.show_economics_enabled
  LEFT JOIN ppw_promotion_spending_plans plan ON (plan.world_id,plan.promotion_id)=(p.world_id,p.promotion_id)
  WHERE p.world_id=$1 AND p.lifecycle='ACTIVE' AND p.management_mode='AI'
   AND p.financial_distress IS DISTINCT FROM 'DISTRESSED' AND p.financial_distress IS DISTINCT FROM 'CRISIS'
   AND p.weekly_media_income IS NOT NULL AND p.weekly_sponsor_income IS NOT NULL AND p.weekly_fixed_overhead IS NOT NULL
   AND p.media_reach IS NOT NULL AND p.featured_act_week_index IS DISTINCT FROM $2
   AND NOT EXISTS(SELECT FROM ppw_promotion_controls c JOIN ppw_memberships m ON (m.world_id,m.player_id)=(c.world_id,c.player_id)
    WHERE c.world_id=p.world_id AND c.promotion_id=p.promotion_id AND c.active AND m.status='ACTIVE')
  ORDER BY p.promotion_id LIMIT 128`,[worldId,weekIndex]);
 const decisions=ai.flatMap(promotion=>{
  const room=featuredActRoom(promotion.cash,promotion.reserve,promotion.overhead);
  const best=promotion.options.map(option=>deliverFeaturedAct({
   personId:option.personId,contacts:featuredActQuote(option.exposure).contacts
  },promotion.reach,option.performer,option.repeats).receipt)
   .filter(option=>option.net>0&&option.cost<=room)
   .sort((a,b)=>b.net-a.net||a.personId.localeCompare(b.personId))[0];
  return best?[{promotion_id:promotion.promotion_id,person_id:best.personId,contacts:best.contacts}]:[];
 });
 if(decisions.length)await tx.query(`
  UPDATE ppw_promotions p SET featured_act_person_id=choice.person_id,
   featured_act_week_index=$2,featured_act_contacts=choice.contacts
  FROM jsonb_to_recordset($3::jsonb) AS choice(promotion_id text,person_id text,contacts integer)
  WHERE p.world_id=$1 AND p.promotion_id=choice.promotion_id`,
  [worldId,weekIndex,JSON.stringify(decisions)]);
}
