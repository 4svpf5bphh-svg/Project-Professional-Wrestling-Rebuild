/** Tournament fixtures use ordinary cards and one canonical World result. */
import {TITLE_OPPORTUNITY_WEEKS} from "./tournament-title-opportunity.js";
import type {SqlRows} from "./world-operations.js";
import type {CompletedShowReceipt} from "../domain/completed-show-receipt.js";
import type {BookableMatch} from "../domain/bookable-match.js";
import {readCanonicalMatchLayout} from "../domain/match-sides.js";
import {isNoWinnerMatchFinish} from "../simulation/legacy/match-finishes.js";
import {isTournamentBlockBout,roundRobinStandings,tournamentAdvancement,tournamentFinalBoutNo,type TournamentFormat,
 type TournamentSize} from "../domain/tournament-bracket.js";

type Scope={worldId:string;promotionId:string;showId:string};
type Match={slotId:string;payload:BookableMatch};
type Fixture={
 tournament_id:string;bout_no:number;person_a:string|null;person_b:string|null;
 team_a:string|null;team_b:string|null;people_a:string[]|null;people_b:string[]|null;
 show_id:string|null;slot_id:string|null;resolved_week_index:number|null;
 status:string;championship_id:string|null;interim_prize_opened_week:number|null;interim_prize_valid:boolean;contract_prize:boolean;entrants_count:TournamentSize;
 format:TournamentFormat;round_no:number|null;earlier_open:boolean;
};
const fixtureProjection=(settling=false)=>`
 SELECT b.tournament_id,b.bout_no,b.person_a,b.person_b,b.team_a,b.team_b,
  b.show_id,b.slot_id,b.resolved_week_index,b.round_no,
  t.status,t.championship_id,t.entrants_count,t.format,t.interim_prize_opened_week,t.contract_prize,
  EXISTS(SELECT FROM ppw_interim_title_cycles i WHERE
   (i.world_id,i.promotion_id,i.championship_id,i.opened_week_index)=
   (t.world_id,t.promotion_id,t.championship_id,t.interim_prize_opened_week)
   AND i.closed_week_index IS NULL AND i.interim_reign_id IS NULL) AS interim_prize_valid,
  CASE WHEN b.team_a IS NOT NULL THEN ARRAY(
   SELECT member.person_id FROM ppw_tag_team_members member
   WHERE member.world_id=b.world_id AND member.team_id=b.team_a ${settling?"":"AND member.active"}
   ORDER BY member.person_id LIMIT 3) END AS people_a,
  CASE WHEN b.team_b IS NOT NULL THEN ARRAY(
   SELECT member.person_id FROM ppw_tag_team_members member
   WHERE member.world_id=b.world_id AND member.team_id=b.team_b ${settling?"":"AND member.active"}
   ORDER BY member.person_id LIMIT 3) END AS people_b,
  b.round_no IS NOT NULL AND EXISTS(
   SELECT FROM ppw_tournament_bouts earlier
   WHERE earlier.world_id=b.world_id AND earlier.promotion_id=b.promotion_id
    AND earlier.tournament_id=b.tournament_id AND earlier.round_no<b.round_no
    AND earlier.resolved_week_index IS NULL) AS earlier_open
`;
const fixtureTables=`FROM ppw_tournament_bouts b JOIN ppw_tournaments t
 USING(world_id,promotion_id,tournament_id)`;
const fixtureScope=`WHERE b.world_id=$1 AND b.promotion_id=$2`;

function verifiedSides(bout:Fixture,payload:unknown){
 const layout=readCanonicalMatchLayout(payload);
 const tag=bout.format==="TAG_ELIMINATION";
 const a=tag?bout.people_a:bout.person_a?[bout.person_a]:null;
 const b=tag?bout.people_b:bout.person_b?[bout.person_b]:null;
 if(!a||!b||a.length!==(tag?2:1)||b.length!==a.length||
  layout.sides.length!==2||layout.family!==(tag?"TEAMS":"INDIVIDUAL")||
  layout.sides.some(side=>side.participants.length!==a.length))
  throw new Error("Tournament booking must use its actual available pair or teams");
 const exact=(ids:readonly string[])=>layout.sides.find(side=>
  side.participants.every(p=>ids.includes(p.personId)))?.sideId;
 const sideA=exact(a),sideB=exact(b);
 if(!sideA||!sideB||sideA===sideB)throw new Error("Tournament booking must use its actual available pair or teams");
 return new Map([[sideA,tag?bout.team_a!:bout.person_a!],
  [sideB,tag?bout.team_b!:bout.person_b!]]);
}

function validateReservation(scope:Scope,bout:Fixture|undefined,payload:BookableMatch){
 if(!bout||bout.status!=="ACTIVE"||bout.resolved_week_index!==null||
  bout.show_id!==null&&bout.show_id!==scope.showId||bout.earlier_open)
  throw new Error("Tournament fixture is not yet open for this card");
 verifiedSides(bout,payload);
 const block=isTournamentBlockBout(bout.format,bout.bout_no);
 if(payload.tournamentFormat!==undefined&&payload.tournamentFormat!==bout.format)
  throw new Error("Tournament format differs from the certified draw");
 const final=!block&&bout.bout_no===tournamentFinalBoutNo(bout.entrants_count,bout.format);
 const interimPrize=final&&bout.interim_prize_valid;
 const titlePrize=final&&!bout.contract_prize&&(bout.interim_prize_opened_week===null||interimPrize)?
  bout.championship_id??undefined:undefined;
 if(payload.championshipId!==titlePrize||payload.championshipContest!==(interimPrize?"INTERIM":undefined)||
  (isNoWinnerMatchFinish(payload.plannedFinish)&&(!block||payload.plannedFinish!=="TIME_LIMIT_DRAW")))
  throw new Error("Tournament booking must use its allowed finish and championship prize");
}

export async function verifyProposedTournamentFixture(tx:SqlRows,scope:Scope,payload:BookableMatch){
 const rows=await tx.query<Fixture>(`${fixtureProjection()} ${fixtureTables} ${fixtureScope}
  AND b.tournament_id=$3 AND b.bout_no=$4`,
 [scope.worldId,scope.promotionId,payload.tournamentId,payload.tournamentBoutNo]);
 validateReservation(scope,rows[0],payload);
}

export async function reserveBookedTournamentBouts(tx:SqlRows,scope:Scope,matches:readonly Match[]){
 const tagged=matches.filter(m=>m.payload.tournamentId!==undefined);
 if(tagged.length>4)throw new Error("At most four tournament bouts can be booked on one show");
 const tournamentIds=[...new Set(tagged.map(m=>m.payload.tournamentId!))];
 const rows=await tx.query<Fixture>(`${fixtureProjection()} ${fixtureTables} ${fixtureScope}
  AND (b.show_id=$3 OR b.tournament_id=ANY($4::text[]))
  ORDER BY b.tournament_id,b.bout_no LIMIT 21 FOR UPDATE OF b`,
  [scope.worldId,scope.promotionId,scope.showId,tournamentIds]);
 if(rows.length>20)throw new Error("Tournament save exceeds safe fixture limit");
 const seen=new Set<string>();
 for(const match of tagged){
  const p=match.payload,key=p.tournamentId+":"+p.tournamentBoutNo;
  if(seen.has(key))throw new Error("A tournament bout may appear only once on a card");
  seen.add(key);
  validateReservation(scope,rows.find(b=>b.tournament_id===p.tournamentId&&b.bout_no===p.tournamentBoutNo),p);
 }
 if(!rows.some(b=>b.show_id===scope.showId)&&!tagged.length)return;
 await tx.query(`UPDATE ppw_tournament_bouts SET show_id=NULL,slot_id=NULL
  WHERE world_id=$1 AND promotion_id=$2 AND show_id=$3 AND resolved_week_index IS NULL`,
  [scope.worldId,scope.promotionId,scope.showId]);
 if(!tagged.length)return;
 const reserved=await tx.query<{bout_no:number}>(`
  UPDATE ppw_tournament_bouts b SET show_id=$3,slot_id=x.slot_id
  FROM jsonb_to_recordset($4::jsonb) x(tournament_id text,bout_no smallint,slot_id text)
  WHERE b.world_id=$1 AND b.promotion_id=$2
   AND b.tournament_id=x.tournament_id AND b.bout_no=x.bout_no
   AND b.show_id IS NULL AND b.resolved_week_index IS NULL
  RETURNING b.bout_no`,
  [scope.worldId,scope.promotionId,scope.showId,JSON.stringify(tagged.map(m=>({
   tournament_id:m.payload.tournamentId,bout_no:m.payload.tournamentBoutNo,slot_id:m.slotId
  })))]);
 if(reserved.length!==tagged.length)throw new Error("Tournament fixture already reserved for another show");
}

/** Runs after canonical title settlement in the same transaction. */
export async function settleCertifiedTournamentBouts(tx:SqlRows,receipt:CompletedShowReceipt){
 const params=[receipt.worldId,receipt.promotionId,receipt.showId] as const;
 const rows=await tx.query<Fixture&{payload:unknown;seed_order:string[]|null}>(`
  ${fixtureProjection(true)},s.payload,t.seed_order ${fixtureTables}
  JOIN ppw_card_slots s ON s.world_id=b.world_id
   AND s.draft_id=b.show_id AND s.slot_id=b.slot_id AND s.kind='MATCH'
  ${fixtureScope} AND b.show_id=$3 AND t.status='ACTIVE' AND b.resolved_week_index IS NULL
  ORDER BY b.bout_no LIMIT 5`,[...params]);
 if(!rows.length)return {settled:0};
 if(rows.length>4)throw new Error("Too many certified tournament matches");
 const week=(receipt.year-1)*52+receipt.week-1;
 const replays:{boutNo:number;slotId:string}[]=[];
 const outcomes=rows.flatMap(bout=>{
  const result=receipt.matches.find(m=>m.matchId===bout.slot_id);
  if(!result)throw new Error("Tournament fixture missing certified match result");
  const sides=verifiedSides(bout,bout.payload);
  const winner=result.actualWinnerSide===null?null:sides.get(result.actualWinnerSide);
  const noContest=winner===null&&result.actualFinish==="INJURY_STOPPAGE";
  const block=isTournamentBlockBout(bout.format,bout.bout_no);
  if(noContest&&!block){
   replays.push({boutNo:bout.bout_no,slotId:bout.slot_id!});
   return [];
  }
  if(winner===undefined||winner===null&&(!block||!(noContest||result.actualFinish==="TIME_LIMIT_DRAW")))
   throw new Error("Tournament fixture missing its certified decision");
  return [{tournament_id:bout.tournament_id,bout_no:bout.bout_no,
   person:bout.format==="TAG_ELIMINATION"?null:winner,
   team:bout.format==="TAG_ELIMINATION"?winner:null,no_contest:noContest}];
 });
 if(replays.length)await tx.query(`
  WITH archived AS (
   INSERT INTO ppw_tournament_inconclusive_bouts(world_id,promotion_id,tournament_id,bout_no,show_id,slot_id)
   SELECT $1,$2,$4,p."boutNo",$3,p."slotId"
   FROM jsonb_to_recordset($5::jsonb) p("boutNo" smallint,"slotId" text)
   RETURNING bout_no
  )
  UPDATE ppw_tournament_bouts b SET show_id=NULL,slot_id=NULL FROM archived
  WHERE (b.world_id,b.promotion_id,b.tournament_id,b.bout_no)=($1,$2,$4,archived.bout_no)
   AND b.show_id=$3 AND b.resolved_week_index IS NULL`,[...params,rows[0]!.tournament_id,JSON.stringify(replays)]);
 const updated=await tx.query<{bout_no:number}>(`
  UPDATE ppw_tournament_bouts b SET winner_person_id=x.person,winner_team_id=x.team,
   resolved_week_index=$4,no_contest=x.no_contest
  FROM jsonb_to_recordset($5::jsonb) x(tournament_id text,bout_no smallint,
   person text,team text,no_contest boolean)
  WHERE b.world_id=$1 AND b.promotion_id=$2 AND b.show_id=$3
   AND b.tournament_id=x.tournament_id AND b.bout_no=x.bout_no AND b.resolved_week_index IS NULL
  RETURNING b.bout_no`,[...params,week,JSON.stringify(outcomes)]);
 if(updated.length!==outcomes.length)throw new Error("Tournament result already certified");

 const format=rows[0]!.format;
 const block=format==="ROUND_ROBIN"||format==="TWO_BLOCKS"&&rows[0]!.bout_no<=12;
 const tournamentId=rows[0]!.tournament_id;
 if(rows.some(row=>row.tournament_id!==tournamentId))
  throw new Error("A show cannot settle fixtures for two active tournaments");
 if(block){
  const fixtures=await tx.query<{person_a:string;person_b:string;winner_person_id:string|null;
   resolved_week_index:number|null;no_contest:boolean}>(`
   SELECT person_a,person_b,winner_person_id,resolved_week_index,no_contest
   FROM ppw_tournament_bouts WHERE world_id=$1 AND promotion_id=$2 AND tournament_id=$3
   AND ($4::boolean=false OR bout_no<=12)
   ORDER BY bout_no LIMIT 16`,[receipt.worldId,receipt.promotionId,tournamentId,format==="TWO_BLOCKS"]);
  const seeding=rows[0]!.seed_order??[];
  if(fixtures.length!==(format==="TWO_BLOCKS"?12:seeding.length*(seeding.length-1)/2))
   throw new Error("Missing round-robin fixtures");
  if(fixtures.every(f=>f.resolved_week_index!==null)){
   const results=fixtures.map(f=>({
    a:f.person_a,b:f.person_b,winner:f.winner_person_id,complete:true,noContest:f.no_contest
   }));
   if(format==="TWO_BLOCKS"){
    const a=roundRobinStandings(seeding.slice(0,4),results.slice(0,6));
    const b=roundRobinStandings(seeding.slice(4),results.slice(6));
    await tx.query(`
     UPDATE ppw_tournament_bouts fixture SET person_a=pair.a,person_b=pair.b
     FROM unnest($4::smallint[],$5::text[],$6::text[]) pair(bout,a,b)
     WHERE (fixture.world_id,fixture.promotion_id,fixture.tournament_id,fixture.bout_no)=($1,$2,$3,pair.bout)
      AND fixture.person_a IS NULL`,
     [receipt.worldId,receipt.promotionId,tournamentId,[13,14],[a[0]!.id,b[0]!.id],[b[1]!.id,a[1]!.id]]);
    return {settled:rows.length};
   }
   const champion=roundRobinStandings(seeding,results)[0]!;
   await completeTournament(tx,receipt,tournamentId,champion.id,null,rows.at(-1)!.bout_no);
  }
  return {settled:rows.length};
 }
 const final=outcomes.find(f=>f.bout_no===tournamentFinalBoutNo(rows[0]!.entrants_count,format));
 if(final){
  await completeTournament(tx,receipt,tournamentId,final.person,final.team,final.bout_no);
 }else{
  await tx.query(`
   UPDATE ppw_tournament_bouts next SET person_a=a.winner_person_id,
    person_b=b.winner_person_id,team_a=a.winner_team_id,team_b=b.winner_team_id
   FROM unnest($4::smallint[],$5::smallint[],$6::smallint[])
    AS path(first_bout,second_bout,next_bout),ppw_tournaments t,
    ppw_tournament_bouts a,ppw_tournament_bouts b
   WHERE next.world_id=$1 AND next.promotion_id=$2 AND next.tournament_id=$3
    AND next.bout_no=path.next_bout AND next.person_a IS NULL AND next.team_a IS NULL
    AND (t.world_id,t.promotion_id,t.tournament_id)=(next.world_id,next.promotion_id,next.tournament_id)
    AND t.status='ACTIVE'
    AND (a.world_id,a.promotion_id,a.tournament_id)=(next.world_id,next.promotion_id,next.tournament_id)
    AND a.bout_no=path.first_bout AND a.resolved_week_index IS NOT NULL
    AND (b.world_id,b.promotion_id,b.tournament_id)=(next.world_id,next.promotion_id,next.tournament_id)
    AND b.bout_no=path.second_bout AND b.resolved_week_index IS NOT NULL`,
    [receipt.worldId,receipt.promotionId,tournamentId,
     ...(format==="TWO_BLOCKS"?[[13],[14],[15]]:[0,1,2].map(position=>
      tournamentAdvancement(rows[0]!.entrants_count).map(path=>path[position])))]);
 }
 return {settled:rows.length};
}

async function completeTournament(tx:SqlRows,scope:Scope,tournamentId:string,
 person:string|null,team:string|null,bout:number){
 const done=await tx.query<{tournament_id:string}>(`
  UPDATE ppw_tournaments t SET status='COMPLETE',winner_person_id=$4,
   winner_team_id=$5,completion_bout_no=$6,
   opportunity_expires_week=CASE WHEN t.contract_prize THEN final.resolved_week_index+${TITLE_OPPORTUNITY_WEEKS} END,
   edition_prestige=CASE WHEN t.annual_series_id IS NOT NULL THEN
    least(100,coalesce((SELECT earlier.edition_prestige FROM ppw_tournaments earlier
     WHERE earlier.world_id=t.world_id AND earlier.promotion_id=t.promotion_id
      AND earlier.annual_series_id=t.annual_series_id AND earlier.edition_year<t.edition_year
      AND earlier.edition_prestige IS NOT NULL ORDER BY earlier.edition_year DESC LIMIT 1),20)
     +CASE WHEN fact.rating_stars>=4 THEN 2.5 WHEN fact.rating_stars>=3 THEN 1.5 ELSE 0.5 END) END
  FROM ppw_tournament_bouts final
  LEFT JOIN ppw_completed_match_report_facts fact
   ON (fact.world_id,fact.show_id,fact.match_id)=(final.world_id,final.show_id,final.slot_id)
  WHERE (t.world_id,t.promotion_id,t.tournament_id)=($1,$2,$3) AND t.status='ACTIVE'
   AND (final.world_id,final.promotion_id,final.tournament_id,final.bout_no)=($1,$2,$3,$6)
  RETURNING t.tournament_id`,[scope.worldId,scope.promotionId,tournamentId,person,team,bout]);
 if(done.length!==1)throw new Error("Tournament winner not recorded");
}
