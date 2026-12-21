/** Canonical settlement for MPR14 M3.8 higher-stakes singles stipulations:
 * - LOSER_LEAVES_TOWN: 12-week promotion exile + modest morale dip + vacate remaining reigns
 * - CAREER_ON_THE_LINE: retire at-risk veteran (`RETIRED`), vacate reigns, end tag memberships,
 *   record WRESTLER_RETIRED ledger event, and publish retired staff candidacy
 * - MASK_VS_MASK: record unmasking and switch masked gimmick/persona to unmasked style
 * - HAIR_VS_HAIR: record presentation-only shaved-head outcome
 * Also closes active promotion exiles when an exiled wrestler returns via SURPRISE_RETURN.
 */
import type {SqlRows} from "./world-operations.js";
import type {CompletedShowReceipt} from "../domain/completed-show-receipt.js";
import type {BookableMatch} from "../domain/bookable-match.js";
import type {AuthoredSegment} from "../simulation/legacy/show-segments.js";
import {
 LOSER_LEAVES_TOWN_WEEKS,MASKED_GIMMICK_IDS,stakesTriggeredForLoser,
} from "../domain/match-stakes.js";
import {publishRetiredStaffCandidates} from "./retired-staff-succession.js";

const NON_DECISIVE_FINISHES=new Set([
 "TIME_LIMIT_DRAW","DOUBLE_COUNT_OUT","DOUBLE_DISQUALIFICATION","NO_CONTEST","INJURY_STOPPAGE",
]);

export async function settleCertifiedMatchStakes(
 tx:SqlRows,
 receipt:CompletedShowReceipt,
 bookedMatches:readonly {slotId:string;payload:BookableMatch}[],
 bookedSegments:readonly {slotId:string;segment:AuthoredSegment}[],
){
 const weekIndex=(receipt.year-1)*52+receipt.week-1;
 // 1. Close active Loser Leaves Town exile if an exiled wrestler returned via SURPRISE_RETURN.
 const returners=bookedSegments.flatMap(({slotId,segment})=>{
  const done=receipt.segments.find(s=>s.slotId===slotId);
  if(!done||done.outcome!=="HAPPENS"||segment.scene?.purpose!=="SURPRISE_RETURN")return [];
  const personId=segment.kind==="RESCUE"?segment.actorIds[1]:segment.actorIds[0];
  return personId?[personId]:[];
 });
 if(returners.length){
  await tx.query(`
   UPDATE ppw_rivalry_exiles
   SET returned_show_id=$3,returned_week_index=$4,early_return=(until_week_index>=$4)
   WHERE world_id=$1 AND promotion_id=$2 AND person_id=ANY($5::text[])
    AND returned_show_id IS NULL`,
   [receipt.worldId,receipt.promotionId,receipt.showId,weekIndex,returners]);
 }

 // 2. Settle higher-stakes singles matches.
 const stakesMatches=bookedMatches.filter(m=>m.payload.matchStakes!==undefined);
 if(!stakesMatches.length)return;
 const retiredIds:string[]=[];
 for(const {slotId,payload} of stakesMatches){
  const stakes=payload.matchStakes!;
  const done=receipt.matches.find(m=>m.matchId===slotId);
  if(!done||payload.sides.length!==2)continue;
  const decisive=done.actualWinnerSide!==null&&!NON_DECISIVE_FINISHES.has(done.actualFinish);
  const loserSide=done.actualWinnerSide==="A"?"B":done.actualWinnerSide==="B"?"A":null;
  if(!stakesTriggeredForLoser(stakes,loserSide,decisive))continue;
  const loserId=payload.sides.find(s=>s.sideId===loserSide)?.participants[0]?.personId;
  if(!loserId)continue;

  if(stakes.kind==="LOSER_LEAVES_TOWN"){
   await tx.query(`
    INSERT INTO ppw_rivalry_exiles(
     world_id,promotion_id,person_id,show_id,slot_id,exiled_week_index,until_week_index)
    VALUES($1,$2,$3,$4,$5,$6,$7)
    ON CONFLICT (world_id,promotion_id,show_id,slot_id) DO NOTHING`,
    [receipt.worldId,receipt.promotionId,loserId,receipt.showId,slotId,
     weekIndex,weekIndex+LOSER_LEAVES_TOWN_WEEKS]);
   await tx.query(`
    UPDATE ppw_people SET morale=greatest(0,morale-3)
    WHERE world_id=$1 AND person_id=$2 AND morale IS NOT NULL AND status<>'RETIRED'`,
    [receipt.worldId,loserId]);
   await tx.query(`
    WITH ended AS (
     UPDATE ppw_championship_reigns r SET status='ENDED',ended_week_index=$4,end_reason='PROMOTION_DECISION'
     WHERE r.world_id=$1 AND r.promotion_id=$2 AND r.status='ACTIVE'
      AND (r.person_id=$3 OR EXISTS(SELECT 1 FROM ppw_tag_team_members tm
       WHERE tm.world_id=r.world_id AND tm.team_id=r.team_id AND tm.person_id=$3 AND tm.active))
     RETURNING r.promotion_id,r.championship_id,r.reign_id
    ), vacant AS (
     UPDATE ppw_championships c SET current_reign_id=NULL
     FROM ended e
     WHERE c.world_id=$1 AND c.promotion_id=e.promotion_id
      AND c.championship_id=e.championship_id AND c.current_reign_id=e.reign_id
     RETURNING e.*
    )
    INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
    SELECT $1,$5,$6,'CHAMPIONSHIP_VACATED',jsonb_build_object(
     'promotionId',promotion_id,'championshipId',championship_id,'reignId',reign_id,'reason','PROMOTION_DECISION')
    FROM vacant`,
    [receipt.worldId,receipt.promotionId,loserId,weekIndex,receipt.year,receipt.week]);
  }else if(stakes.kind==="CAREER_ON_THE_LINE"){
   const retired=await tx.query<{person_id:string;name:string;biological_age:number|null;wear:number|null;popularity:number|null;recognition:number|null}>(`
    UPDATE ppw_people SET status='RETIRED'
    WHERE world_id=$1 AND person_id=$2 AND status<>'RETIRED'
    RETURNING person_id,name,biological_age,wear,popularity,recognition`,
    [receipt.worldId,loserId]);
   await tx.query(`
    INSERT INTO ppw_wrestler_stake_outcomes(world_id,person_id,promotion_id,show_id,slot_id,kind,week_index)
    VALUES($1,$2,$3,$4,$5,'CAREER_RETIRED',$6)
    ON CONFLICT (world_id,show_id,slot_id) DO NOTHING`,
    [receipt.worldId,loserId,receipt.promotionId,receipt.showId,slotId,weekIndex]);
   if(retired.length){
    const p=retired[0]!;
    retiredIds.push(p.person_id);
    await tx.query(`
     WITH ended AS (
      UPDATE ppw_championship_reigns r SET status='ENDED',ended_week_index=$3,end_reason='RETIRED'
      WHERE r.world_id=$1 AND r.status='ACTIVE'
       AND (r.person_id=$2 OR EXISTS(SELECT 1 FROM ppw_tag_team_members tm
        WHERE tm.world_id=r.world_id AND tm.team_id=r.team_id AND tm.person_id=$2 AND tm.active))
      RETURNING r.promotion_id,r.championship_id,r.reign_id
     ), vacant AS (
      UPDATE ppw_championships c SET current_reign_id=NULL
      FROM ended e
      WHERE c.world_id=$1 AND c.promotion_id=e.promotion_id
       AND c.championship_id=e.championship_id AND c.current_reign_id=e.reign_id
      RETURNING e.*
     )
     INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
     SELECT $1,$4,$5,'CHAMPIONSHIP_VACATED',jsonb_build_object(
      'promotionId',promotion_id,'championshipId',championship_id,'reignId',reign_id,'reason','RETIRED')
     FROM vacant`,
     [receipt.worldId,loserId,weekIndex,receipt.year,receipt.week]);
    await tx.query(`UPDATE ppw_tag_team_members SET active=false
     WHERE world_id=$1 AND person_id=$2 AND active`,[receipt.worldId,loserId]);
    await tx.query(`
     INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
     VALUES($1,$2,$3,'WRESTLER_RETIRED',jsonb_build_object(
      'personId',$4::text,'name',$5::text,
      'age',round(coalesce($6::double precision,40)::numeric,1),
      'wear',coalesce($7::double precision,50),
      'reason','career match loss','showId',$8::text,'slotId',$9::text,
      'significance',CASE WHEN greatest(coalesce($10::double precision,0),coalesce($11::double precision,0))>=75
       THEN 'MAJOR' ELSE 'NOTABLE' END))`,
     [receipt.worldId,receipt.year,receipt.week,p.person_id,p.name,
      p.biological_age,p.wear,receipt.showId,slotId,p.popularity,p.recognition]);
   }
  }else if(stakes.kind==="MASK_VS_MASK"){
   await tx.query(`
    INSERT INTO ppw_wrestler_stake_outcomes(world_id,person_id,promotion_id,show_id,slot_id,kind,week_index)
    VALUES($1,$2,$3,$4,$5,'UNMASKED',$6)
    ON CONFLICT (world_id,show_id,slot_id) DO NOTHING`,
    [receipt.worldId,loserId,receipt.promotionId,receipt.showId,slotId,weekIndex]);
   await tx.query(`
    UPDATE ppw_people SET portable_gimmick_id='HIGH_FLYING_DAREDEVIL'
    WHERE world_id=$1 AND person_id=$2 AND portable_gimmick_id=ANY($3::text[])`,
    [receipt.worldId,loserId,[...MASKED_GIMMICK_IDS]]);
   await tx.query(`
    UPDATE ppw_portable_personas
    SET persona=jsonb_set(persona,'{gimmickId}','"HIGH_FLYING_DAREDEVIL"'::jsonb,false)
    WHERE world_id=$1 AND person_id=$2 AND persona->>'gimmickId'=ANY($3::text[])`,
    [receipt.worldId,loserId,[...MASKED_GIMMICK_IDS]]);
  }else if(stakes.kind==="HAIR_VS_HAIR"){
   await tx.query(`
    INSERT INTO ppw_wrestler_stake_outcomes(world_id,person_id,promotion_id,show_id,slot_id,kind,week_index)
    VALUES($1,$2,$3,$4,$5,'SHAVED_HEAD',$6)
    ON CONFLICT (world_id,show_id,slot_id) DO NOTHING`,
    [receipt.worldId,loserId,receipt.promotionId,receipt.showId,slotId,weekIndex]);
  }
 }
 if(retiredIds.length)await publishRetiredStaffCandidates(tx,receipt.worldId,retiredIds,weekIndex);
}
