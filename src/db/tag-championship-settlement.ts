/** A real 2v2 contest can transfer only to an ACTIVE canonical World team.
 * This is called after evidence-verified completed results, in that exact
 * World-locked transaction. No winners or team identities are guessed.
 */
import {validateInterimContest,type InterimContestKind} from "../domain/interim-championship.js";
import {activeInterimJoin,closeInterimTitleCycle,reignPeopleSql} from "./interim-championships.js";
import {isNoWinnerMatchFinish} from "../simulation/legacy/match-finishes.js";
import {findTagPair,restoreTagPair} from "./tag-team-workspace.js";
import type {SqlRows} from "./world-operations.js";
import {isDecisiveChampionshipFinish} from "../domain/championship-finish.js";
import type {CompletedShowReceipt} from "../domain/completed-show-receipt.js";
export interface BookedTagTitle{
 slotId:string;championshipId:string;
 championshipContest?:InterimContestKind;
 sides:readonly {sideId:string;personIds:readonly string[]}[];
}
const sorted=(ids:readonly string[])=>[...ids].sort().join("\u0000");
export async function settleCanonicalTagTitleContests(
 tx:SqlRows,receipt:CompletedShowReceipt,bookings:readonly BookedTagTitle[],
):Promise<{contests:number;transfers:number}>{
 if(bookings.length>16||new Set(bookings.map(x=>x.championshipId)).size!==bookings.length)
  throw new Error("Duplicate tag title defenses on a show");
 const completed=new Map(receipt.matches.map(m=>[m.matchId,m]));
 const participants=[...new Set(bookings.flatMap(b=>b.sides.flatMap(x=>x.personIds)))];
 const matches=bookings.map(b=>{
  const bout=completed.get(b.slotId);
  if(!b.championshipId||!b.slotId||!bout||
    (bout.actualWinnerSide===null?
     b.sides.length!==2||!isNoWinnerMatchFinish(bout.actualFinish)&&bout.actualFinish!=="INJURY_STOPPAGE":
     !b.sides.some(side=>side.sideId===bout.actualWinnerSide)||isNoWinnerMatchFinish(bout.actualFinish))||
    b.sides.length<2||b.sides.length>6||
    b.sides.some((side,index)=>side.sideId!==String.fromCharCode(65+index))||
    b.sides.some(s=>s.personIds.length!==2)||
    new Set(b.sides.flatMap(x=>x.personIds)).size!==b.sides.length*2)
   throw new Error("Invalid resolved tag title bout");
  return {booking:b,bout};
 });
 if(!matches.length)return {contests:0,transfers:0};
 const realTeams=await tx.query<{team_id:string;members:string[]}>(`
  SELECT t.team_id,array_agg(m.person_id ORDER BY m.person_id) AS members
  FROM ppw_tag_teams t
  JOIN ppw_tag_team_members m ON m.world_id=t.world_id
   AND m.team_id=t.team_id AND m.active
  WHERE t.world_id=$1 AND t.status='ACTIVE'
    AND m.person_id=ANY($2::text[])
  GROUP BY t.team_id
  HAVING count(*)=2
  ORDER BY t.team_id LIMIT 513`,[receipt.worldId,participants]);
 if(realTeams.length>512)throw new Error("Active team lookup exceeds bound");
 const byPeople=new Map<string,string[]>();
 for(const team of realTeams){
  const key=sorted(team.members);
  const matches=byPeople.get(key)??[];
  matches.push(team.team_id);byPeople.set(key,matches);
 }
 let transfers=0;
 for(const {booking,bout} of matches){
  // A booked tag bout is valid without pre-forming both teams. The losing
  // challengers need not establish a portable tag identity just to compete.
  const ids=booking.sides.map(s=>{
   const found=byPeople.get(sorted(s.personIds))??[];
   if(found.length>1)throw new Error("Ambiguous active World tag team");
   return found[0]??null;
  });
  if(ids[0]!==null&&ids[0]===ids[1])
   throw new Error("A tag team cannot challenge itself");
  const kind=booking.championshipContest;
  const weekIndex=(receipt.year-1)*52+receipt.week-1;
  const state=await tx.query<{division:string;reign_id:string|null;
    team_id:string|null;status:string|null;holder_type:string|null;lineal_people:string[];interim_people:string[];
    cycle_open:boolean;unify_by_week_index:number|null;interim_defences:number|null}>(`
   SELECT c.division,
    CASE WHEN $4='INTERIM' THEN interim.reign_id ELSE r.reign_id END AS reign_id,
    CASE WHEN $4='INTERIM' THEN interim.team_id ELSE r.team_id END AS team_id,
    CASE WHEN $4='INTERIM' THEN interim.status ELSE r.status END AS status,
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
   FOR UPDATE OF c`,[receipt.worldId,receipt.promotionId,booking.championshipId,kind??"LINEAL"]);
  const current=state[0];
  const hasChampion=current?.reign_id!=null;
  if(state.length!==1||!current||current.division!=="TAG"||
   (hasChampion&&(current.status!=="ACTIVE"||
    current.holder_type!=="TEAM"||!current.team_id||
    !ids.includes(current.team_id)))||
   (!hasChampion&&(current.status!==null||current.holder_type!==null||
    current.team_id!==null)))
   throw new Error("A tag title bout needs its champions or a vacant belt");
  validateInterimContest({lineal:current.lineal_people,interim:current.interim_people,
   cycleOpen:current.cycle_open,unifyByWeekIndex:current.unify_by_week_index},
   booking.sides.map(side=>side.personIds),kind,weekIndex);
  const winningSide=booking.sides.findIndex(s=>s.sideId===bout.actualWinnerSide);
  let winner=ids[winningSide]??null;
  const transfer=winningSide>=0&&(!hasChampion||winner!==current.team_id)&&
    isDecisiveChampionshipFinish(bout.actualFinish);
  if(transfer&&!winner){
   // A verified decisive winner becomes a portable championship team only
   // on capturing the title. Never create teams for losers, DQs or protected
   // outcomes. Serialised in the same World transaction.
   const people=booking.sides[winningSide]!.personIds;
   const previous=await findTagPair(tx,receipt.worldId,people);
   if(previous){
    if(previous.status!=="DISBANDED")throw new Error("Tag title pair identity did not match the booked side");
    await restoreTagPair(tx,receipt.worldId,previous.team_id,previous.name,receipt.promotionId);
    winner=previous.team_id;
   }else{
    const profiles=await tx.query<{person_id:string;name:string}>(`
     SELECT person_id,name FROM ppw_people WHERE world_id=$1
       AND person_id=ANY($2::text[]) ORDER BY person_id`,
     [receipt.worldId,people]);
    if(profiles.length!==2||profiles.some(p=>!p.name))
     throw new Error("Tag champions require two verified World wrestlers");
    const teamId=(receipt.showId+":"+booking.slotId+":title-pair").slice(0,195);
    const teamName=profiles.map(p=>p.name).join(" & ").slice(0,70);
    await tx.query(`
     INSERT INTO ppw_tag_teams(world_id,team_id,name,status,
       naming_promotion_id,formed_week_index)
     VALUES($1,$2,$3,'ACTIVE',$4,$5)`,
     [receipt.worldId,teamId,teamName,receipt.promotionId,
      (receipt.year-1)*52+receipt.week-1]);
    await tx.query(`
     INSERT INTO ppw_tag_team_members(world_id,team_id,person_id)
     SELECT $1,$2,x FROM unnest($3::text[]) x`,
     [receipt.worldId,teamId,people]);
    winner=teamId;
   }
  }
  // A non-title-changing result can give the match to a two-person
  // challenger pair that has not formed a portable World tag team.
  // Record the real winning wrestlers without inventing a team or
  // incorrectly crediting the defending champion with the victory.
  const winnerPair=winner===null&&winningSide>=0?
   [...booking.sides[winningSide]!.personIds].sort():null;
  if(transfer&&!winner)
   throw new Error("A title transfer requires a verified active World tag team");
  if(transfer){
   if(hasChampion){
    const updated=await tx.query<{reign_id:string}>(`
    UPDATE ppw_championship_reigns SET status='ENDED',
      ended_week_index=$5
    WHERE world_id=$1 AND promotion_id=$2 AND championship_id=$3
      AND reign_id=$4 AND status='ACTIVE'
    RETURNING reign_id`,[receipt.worldId,receipt.promotionId,
     booking.championshipId,current.reign_id,(receipt.year-1)*52+receipt.week-1]);
    if(updated.length!==1)throw new Error("Tag title reign was already ended");
   }
   const nextReign=receipt.showId+":"+booking.slotId+":tag-reign";
   await tx.query(`
    INSERT INTO ppw_championship_reigns(
     world_id,promotion_id,championship_id,reign_id,holder_type,
     team_id,status,start_week_index,reign_kind)
    VALUES($1,$2,$3,$4,'TEAM',$5,'ACTIVE',$6,$7)`,
    [receipt.worldId,receipt.promotionId,booking.championshipId,
     nextReign,winner,weekIndex,kind==="INTERIM"?"INTERIM":"LINEAL"]);
   await tx.query(kind==="INTERIM"?`
    UPDATE ppw_interim_title_cycles SET interim_reign_id=$4
    WHERE world_id=$1 AND promotion_id=$2 AND championship_id=$3 AND closed_week_index IS NULL`:`
    UPDATE ppw_championships SET current_reign_id=$4
    WHERE world_id=$1 AND promotion_id=$2 AND championship_id=$3`,
    [receipt.worldId,receipt.promotionId,booking.championshipId,nextReign]);
   transfers++;
  }else if(hasChampion&&winner===current.team_id){
   await tx.query(`
    UPDATE ppw_championship_reigns SET defenses=defenses+1
    WHERE world_id=$1 AND promotion_id=$2 AND championship_id=$3
      AND reign_id=$4`,[receipt.worldId,receipt.promotionId,
     booking.championshipId,current.reign_id]);
  }
  const unified=kind==="UNIFICATION"&&winner!==null&&isDecisiveChampionshipFinish(bout.actualFinish);
  if(unified){
   await closeInterimTitleCycle(tx,{...receipt,championshipId:booking.championshipId},weekIndex,"UNIFIED");
  }
  await tx.query(`
   INSERT INTO ppw_championship_contests(world_id,promotion_id,
    championship_id,show_id,slot_id,prior_reign_id,
    winner_team_id,winning_pair_person_ids,title_changed,contest_kind,unification_defences)
   VALUES($1,$2,$3,$4,$5,$6,$7,$8::text[],$9,$10,$11)`,
   [receipt.worldId,receipt.promotionId,booking.championshipId,
    receipt.showId,booking.slotId,current.reign_id,
    winner,winnerPair,transfer,kind??"LINEAL",
    unified?Math.min(3,current.interim_defences??0):null]);
 }
 await tx.query(`
  INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
  VALUES($1,$2,$3,'TAG_TITLE_CONTESTS_SETTLED',
  jsonb_build_object('showId',$4::text,'contests',$5::integer,'transfers',$6::integer))`,
  [receipt.worldId,receipt.year,receipt.week,receipt.showId,matches.length,transfers]);
 return {contests:matches.length,transfers};
}
