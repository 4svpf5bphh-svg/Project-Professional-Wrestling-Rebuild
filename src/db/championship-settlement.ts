/** Atomic title consequences of *verified, canonical* completed singles.
 * Never trusts a request-side "title changed" flag. The booked result (or
 * authorised medical/interference outcome) controls the winner side.
 */
import {validateInterimContest,type InterimContestKind} from "../domain/interim-championship.js";
import {activeInterimJoin,closeInterimTitleCycle,reignPeopleSql} from "./interim-championships.js";
import {redeemTitleOpportunity} from "./tournament-title-opportunity.js";
import {isNoWinnerMatchFinish} from "../simulation/legacy/match-finishes.js";
import type {SqlRows} from "./world-operations.js";
import {isDecisiveChampionshipFinish} from "../domain/championship-finish.js";
import type {CompletedShowReceipt} from "../domain/completed-show-receipt.js";
export interface BookedSinglesTitle{
 slotId:string;championshipId:string;participants:readonly string[];
 championshipContest?:InterimContestKind;
 titleOpportunityId?:string;
 titleOpportunityAfterSlotId?:string;
}
export async function settleCanonicalSinglesTitleContests(
 tx:SqlRows,receipt:CompletedShowReceipt,bookings:readonly BookedSinglesTitle[],
):Promise<{contests:number;transfers:number}>{
 if(bookings.length>16||new Set(bookings.map(x=>x.championshipId)).size!==bookings.length)
  throw new Error("Cannot defend a championship twice at one show");
 const completed=new Map(receipt.matches.map(m=>[m.matchId,m]));
 let transfers=0;
 for(const booking of bookings){
  const bout=completed.get(booking.slotId);
  if(!bout||!booking.championshipId||
    ![2,3,4].includes(booking.participants.length)||
    new Set(booking.participants).size!==booking.participants.length)
   throw new Error("Missing verified title bout or invalid opponents");
  const winnerSide=bout.actualWinnerSide;
  const winnerIndex=winnerSide?.length===1?winnerSide.charCodeAt(0)-65:-1;
  if(winnerSide===null?
   (booking.participants.length!==2||
    !isNoWinnerMatchFinish(bout.actualFinish)&&bout.actualFinish!=="INJURY_STOPPAGE"):
   (winnerIndex<0||winnerIndex>=booking.participants.length||isNoWinnerMatchFinish(bout.actualFinish)))
   throw new Error("Title result does not match the booked sides");
  const kind=booking.championshipContest;
  const weekIndex=(receipt.year-1)*52+receipt.week-1;
  const title=await tx.query<{
   division:string;reign_id:string|null;person_id:string|null;
   reign_status:string|null;holder_type:string|null;lineal_people:string[];interim_people:string[];
   cycle_open:boolean;unify_by_week_index:number|null;interim_defences:number|null;
  }>(`
   SELECT c.division,
    CASE WHEN $4='INTERIM' THEN interim.reign_id ELSE r.reign_id END AS reign_id,
    CASE WHEN $4='INTERIM' THEN interim.person_id ELSE r.person_id END AS person_id,
    CASE WHEN $4='INTERIM' THEN interim.status ELSE r.status END AS reign_status,
    CASE WHEN $4='INTERIM' THEN interim.holder_type ELSE r.holder_type END AS holder_type,
    ${reignPeopleSql("r")} AS lineal_people,${reignPeopleSql("interim")} AS interim_people,
    (cycle.opened_week_index IS NOT NULL) AS cycle_open,cycle.unify_by_week_index,interim.defenses AS interim_defences
   FROM ppw_championships c
    LEFT JOIN ppw_championship_reigns r ON r.world_id=c.world_id
     AND r.promotion_id=c.promotion_id
     AND r.championship_id=c.championship_id
     AND r.reign_id=c.current_reign_id
   ${activeInterimJoin}
   WHERE c.world_id=$1 AND c.promotion_id=$2
    AND c.championship_id=$3 AND c.status='ACTIVE'
   FOR UPDATE OF c`,
   [receipt.worldId,receipt.promotionId,booking.championshipId,kind??"LINEAL"]);
  const state=title[0];
  const hasChampion=state?.reign_id!=null;
  if(title.length!==1||!state||state.division!=="SINGLES"||
   (hasChampion&&(state.holder_type!=="PERSON"||
    state.reign_status!=="ACTIVE"||!state.person_id||
    !booking.participants.includes(state.person_id)))||
   (!hasChampion&&(state.holder_type!==null||state.reign_status!==null||
    state.person_id!==null)))
   throw new Error("A singles title bout needs its champion or a vacant belt");
  validateInterimContest({lineal:state.lineal_people,interim:state.interim_people,
   cycleOpen:state.cycle_open,unifyByWeekIndex:state.unify_by_week_index},
   booking.participants.map(person=>[person]),kind,weekIndex);
  if(booking.titleOpportunityId){
   const preceding=booking.titleOpportunityAfterSlotId;
   if(preceding&&completed.get(preceding)?.position!==bout.position-1)
    throw new Error("The cash-in must follow its authorised certified bout");
   const challenger=booking.participants.find(person=>person!==state.person_id);
   if(kind||!state.person_id||!challenger||booking.participants.length!==2)
    throw new Error("A title opportunity requires its winner and the reigning champion");
   await redeemTitleOpportunity(tx,receipt,weekIndex,{id:booking.titleOpportunityId,
    challengerId:challenger,championshipId:booking.championshipId},booking.slotId);
  }
  const winner=booking.participants[winnerIndex]??null;
  // A legitimate special match ending (ladder retrieval, I Quit, etc.)
  // is as decisive as a clean pin. Successful concealed cheating is a
  // recorded win; only the non-decisive outcomes block a title transfer.
  const transfer=winner!==null&&(!hasChampion||winner!==state.person_id)&&
   isDecisiveChampionshipFinish(bout.actualFinish);
  if(transfer){
   if(hasChampion){
    const ended=await tx.query<{reign_id:string}>(`
     UPDATE ppw_championship_reigns SET status='ENDED',
       ended_week_index=$5 WHERE world_id=$1 AND promotion_id=$2
       AND championship_id=$3 AND reign_id=$4 AND status='ACTIVE'
     RETURNING reign_id`,
     [receipt.worldId,receipt.promotionId,booking.championshipId,
      state.reign_id,(receipt.year-1)*52+receipt.week-1]);
    if(ended.length!==1)throw new Error("Championship was already transferred");
   }
   const nextId=receipt.showId+":"+booking.slotId+":new-reign";
   await tx.query(`
    INSERT INTO ppw_championship_reigns(
     world_id,promotion_id,championship_id,reign_id,holder_type,person_id,status,start_week_index,reign_kind)
    VALUES($1,$2,$3,$4,'PERSON',$5,'ACTIVE',$6,$7)`,
    [receipt.worldId,receipt.promotionId,booking.championshipId,nextId,
     winner,weekIndex,kind==="INTERIM"?"INTERIM":"LINEAL"]);
   await tx.query(kind==="INTERIM"?`
     UPDATE ppw_interim_title_cycles SET interim_reign_id=$4
     WHERE world_id=$1 AND promotion_id=$2 AND championship_id=$3 AND closed_week_index IS NULL`:`
     UPDATE ppw_championships SET current_reign_id=$4
     WHERE world_id=$1 AND promotion_id=$2 AND championship_id=$3`,
     [receipt.worldId,receipt.promotionId,booking.championshipId,nextId]);
   transfers++;
  }else{
   // A successful defense is credited to the holder, not a losing
   // champion retaining the title through DQ or injury.
   if(hasChampion&&winner===state.person_id){
    await tx.query(`
     UPDATE ppw_championship_reigns SET defenses=defenses+1
      WHERE world_id=$1 AND promotion_id=$2
       AND championship_id=$3 AND reign_id=$4`,
     [receipt.worldId,receipt.promotionId,booking.championshipId,state.reign_id]);
   }
  }
  const unified=kind==="UNIFICATION"&&winner!==null&&isDecisiveChampionshipFinish(bout.actualFinish);
  if(unified){
   await closeInterimTitleCycle(tx,{...receipt,championshipId:booking.championshipId},weekIndex,"UNIFIED");
  }
  await tx.query(`
   INSERT INTO ppw_championship_contests(
    world_id,promotion_id,championship_id,show_id,slot_id,
    prior_reign_id,winner_person_id,title_changed,contest_kind,unification_defences)
   VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
   [receipt.worldId,receipt.promotionId,booking.championshipId,
    receipt.showId,booking.slotId,state.reign_id,winner,transfer,kind??"LINEAL",
    unified?Math.min(3,state.interim_defences??0):null]);
 }
 if(bookings.length)await tx.query(`
    INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
    VALUES($1,$2,$3,'SINGLES_TITLE_CONTESTS_SETTLED',
     jsonb_build_object('showId',$4::text,'contests',$5::integer,'transfers',$6::integer))`,
   [receipt.worldId,receipt.year,receipt.week,receipt.showId,bookings.length,transfers]);
 return {contests:bookings.length,transfers};
}
