import {applyWorldCommand} from "./world-commands.js";
import {premiumOnlyWeekSql} from "./premium-only-week.js";
import type {TransactionPool} from "./transaction.js";
import type {SqlRows} from "./world-operations.js";

export type SharedWeekReadiness={
 promotionId:string;name:string;ready:boolean;submitted:boolean;
 available:boolean;approvedByYou:boolean;approvals:number;
};

export function sharedWeekReadinessSql(world:string,year:string,week:string,player:string){
 return `
  SELECT p.promotion_id AS "promotionId", p.name, m.status='ACTIVE' AS available,
   EXISTS(SELECT FROM ppw_booking_drafts d WHERE d.world_id=p.world_id
    AND d.promotion_id=p.promotion_id AND d.year=${year} AND d.week=${week}
    AND (d.booking_class='REGULAR' OR (d.booking_class='PREMIUM' AND ${premiumOnlyWeekSql("p",year,week)}))
    AND (d.status='SUBMITTED' OR (d.status='DRAFT' AND d.lock_ready_fingerprint IS NOT NULL))) AS ready,
   EXISTS(SELECT FROM ppw_booking_drafts d WHERE d.world_id=p.world_id
    AND d.promotion_id=p.promotion_id AND d.year=${year} AND d.week=${week}
    AND d.status='SUBMITTED') AS submitted,
   EXISTS(SELECT FROM ppw_shared_dark_week_consents a WHERE a.world_id=p.world_id
    AND a.promotion_id=p.promotion_id AND a.year=${year} AND a.week=${week}
    AND a.player_id=${player}) AS "approvedByYou",
   (SELECT count(DISTINCT a.player_id)::integer FROM ppw_shared_dark_week_consents a
    JOIN ppw_promotion_controls voter ON voter.world_id=a.world_id AND voter.player_id=a.player_id
     AND voter.active
    JOIN ppw_promotions controlled ON controlled.world_id=voter.world_id
     AND controlled.promotion_id=voter.promotion_id AND controlled.lifecycle='ACTIVE'
    JOIN ppw_memberships member ON member.world_id=a.world_id AND member.player_id=a.player_id
     AND member.status='ACTIVE'
    WHERE a.world_id=p.world_id AND a.promotion_id=p.promotion_id
     AND a.year=${year} AND a.week=${week}) AS approvals
  FROM ppw_promotion_controls c
  JOIN ppw_promotions p ON p.world_id=c.world_id AND p.promotion_id=c.promotion_id AND p.lifecycle='ACTIVE'
  JOIN ppw_memberships m ON m.world_id=c.world_id AND m.player_id=c.player_id
  WHERE c.world_id=${world} AND c.active ORDER BY p.promotion_id LIMIT 3`;
}

export async function setSharedDarkWeekConsent(pool:TransactionPool,input:{
 worldId:string;promotionId:string;playerId:string;targetPromotionId:string;
 expectedRevision:number;requestId:string;approve:boolean;
}){
 const {worldId,promotionId,playerId,targetPromotionId,approve}=input;
 return applyWorldCommand(pool,{...input,commandType:"SET_SHARED_DARK_WEEK_CONSENT",
  requiresOpenWeek:true,execute:async tx=>{
   const [world]=await tx.query<{year:number;week:number;authorized:boolean}>(`
    SELECT w.year,w.week,EXISTS(
     SELECT FROM ppw_promotion_controls c JOIN ppw_memberships m
      ON m.world_id=c.world_id AND m.player_id=c.player_id AND m.status='ACTIVE'
     JOIN ppw_promotions p ON p.world_id=c.world_id AND p.promotion_id=c.promotion_id
      AND p.lifecycle='ACTIVE'
     WHERE c.world_id=w.world_id AND c.promotion_id=$2 AND c.player_id=$3 AND c.active
    ) AS authorized FROM ppw_worlds w WHERE w.world_id=$1`,[worldId,promotionId,playerId]);
   if(!world?.authorized)throw Error("Only your active promotion can approve a dark week");
   const {year,week}=world;
   const managers=await tx.query<SharedWeekReadiness>(
    sharedWeekReadinessSql("$1","$2","$3","$4"),[worldId,year,week,playerId]);
   const target=managers.find(p=>p.promotionId===targetPromotionId);
   if(managers.length!==2||!target)throw Error("Dark weeks require two human-managed promotions");
   if(approve){
    if(target.ready||target.submitted)throw Error("A confirmed show must be kept");
    await tx.query(`
     INSERT INTO ppw_shared_dark_week_consents(world_id,year,week,promotion_id,player_id)
     VALUES($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING`,[worldId,year,week,targetPromotionId,playerId]);
   }else{
    await tx.query(`
     DELETE FROM ppw_shared_dark_week_consents
     WHERE world_id=$1 AND year=$2 AND week=$3 AND promotion_id=$4 AND player_id=$5`,
     [worldId,year,week,targetPromotionId,playerId]);
   }
   return {year,week,promotionId:targetPromotionId,approved:approve};
  }
 });
}

/** Called only by the explicit operator's lock command, inside its transaction.
 * Zero dates are charged and no draft is rewritten. A saved show takes priority
 * if a manager confirms it after the approvals were recorded. */
export async function prepareManualWeekContinuity(tx:SqlRows,worldId:string,year:number,week:number){
 const owners=await tx.query<SharedWeekReadiness&{player_id:string;has_draft:boolean;delegated:boolean}>(`
  SELECT manager.*,c.player_id,
   EXISTS(SELECT FROM ppw_booking_drafts d WHERE d.world_id=$1
    AND d.promotion_id=manager."promotionId" AND d.year=$2 AND d.week=$3
    AND d.status IN ('DRAFT','SUBMITTED')) AS has_draft,
   EXISTS(SELECT FROM ppw_staff_continuity_settings s
    WHERE s.world_id=$1 AND s.promotion_id=manager."promotionId"
     AND s.owner_player_id=c.player_id AND s.allow_unfinished_fallback) AS delegated
  FROM (${sharedWeekReadinessSql("$1","$2","$3","NULL::text")}) manager
  JOIN ppw_promotion_controls c ON c.world_id=$1 AND c.promotion_id=manager."promotionId" AND c.active`,
  [worldId,year,week]);
 if(!owners.length||!owners.some(owner=>owner.available))
  throw Error("The World needs an active human controller to advance");
 const shared=owners.length===2&&owners[0]!.player_id!==owners[1]!.player_id;
 const dark=owners.filter(owner=>!owner.ready&&!owner.submitted&&(
  shared?owner.approvals===2:owners.length===1&&owner.available&&!owner.has_draft));
 if(owners.some(owner=>!owner.ready&&!dark.includes(owner)&&
  !(owner.available&&owner.delegated&&!owner.has_draft))){
  throw Error("A manager has an unfinished current-week show. Review the card, staff cover or dark week approvals before advancing.");
 }
 if(!dark.length)return;
 const remaining=await tx.query(`
  SELECT 1 FROM ppw_promotions p WHERE p.world_id=$1 AND p.lifecycle='ACTIVE'
   AND NOT(p.promotion_id=ANY($2::text[])) LIMIT 1`,[worldId,dark.map(owner=>owner.promotionId)]);
 if(!remaining.length)throw Error("The week needs at least one promotion in the running order");
 const event=shared?"SHARED_DARK_WEEK":"SOLO_PLAYTEST_DARK_WEEK";
 await tx.query(`
  WITH marked AS (
   INSERT INTO ppw_playtest_dark_weeks(world_id,year,week,promotion_id,operator_player_id)
   SELECT $1,$2,$3,x."promotionId",x.player_id
   FROM jsonb_to_recordset($4::jsonb) AS x("promotionId" text,player_id text)
   ON CONFLICT DO NOTHING RETURNING promotion_id
  )
  INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
  SELECT $1,$2,$3,$5,jsonb_build_object('promotionId',promotion_id,'noShowBooked',true)
  FROM marked`,[worldId,year,week,JSON.stringify(dark),event]);
}
