import {activeInterimJoin,reignPeopleSql} from "./interim-championships.js";
import type {SqlRows} from "./world-operations.js";
/** Private manager tournament hub. First-class signed entrants, genuine
 * vacancies, and a three-match bracket; no background ticks or new World.
 */
import {createHash,randomUUID} from "node:crypto";
import type {TransactionPool} from "./transaction.js";
import {withSqlClient} from "./postgres.js";
import {applyWorldCommand} from "./world-commands.js";
import {competitionFixtures,roundRobinStandings,TOURNAMENT_FORMATS,
 type TournamentFormat,type TournamentSize} from "../domain/tournament-bracket.js";
import {tournamentHeritage,tournamentSeriesKey,type TournamentHistoryRow} from "../domain/tournament-heritage.js";

type Scope={worldId:string;promotionId:string;playerId:string};
export type CreateTournamentInput=Scope&{
 requestId:string;expectedRevision:number;name:string;
 division:"MEN"|"WOMEN";entrants:readonly string[];
 championshipId?:string|null;format?:TournamentFormat;interimPrize?:true;annual?:true;contractPrize?:true;
};
const valid=(x:unknown):x is string=>typeof x==="string"&&
 x.trim().length>0&&x.length<=200;
const RECENT_DRAWS_WITH_FIXTURES=5;

export async function readTournamentWorkspace(pool:TransactionPool,scope:Scope,selectedId?:string){
 if(![scope.worldId,scope.promotionId,scope.playerId].every(valid)||selectedId!==undefined&&!valid(selectedId))
  throw new Error("Invalid tournament manager");
 return withSqlClient(pool,async tx=>{
  const owners=await tx.query<{year:number;week:number;revision:string;
   can_edit:boolean}>(`
   SELECT w.year,w.week,w.revision::text,
    (w.phase='OPEN' AND w.next_lock_at>clock_timestamp()) AS can_edit
   FROM ppw_worlds w JOIN ppw_promotion_controls ctrl
    ON ctrl.world_id=w.world_id AND ctrl.promotion_id=$2
    AND ctrl.player_id=$3 AND ctrl.active
   JOIN ppw_memberships member ON member.world_id=w.world_id
    AND member.player_id=ctrl.player_id AND member.status='ACTIVE'
   JOIN ppw_promotions promo ON promo.world_id=w.world_id
    AND promo.promotion_id=ctrl.promotion_id AND promo.lifecycle='ACTIVE'
   WHERE w.world_id=$1`,[scope.worldId,scope.promotionId,scope.playerId]);
  if(owners.length!==1)throw new Error("Tournament workspace access denied");
  const owner=owners[0]!,index=(owner.year-1)*52+owner.week-1;
  const tournaments=await tx.query<{
   tournament_id:string;name:string;division:"MEN"|"WOMEN";
   status:"ACTIVE"|"COMPLETE"|"CANCELLED";entrants_count:TournamentSize;championship_id:string|null;
   format:TournamentFormat;seed_order:string[]|null;winner_team_id:string|null;
   prize_holder_id:string|null;prize_holder_name:string|null;prize_used:boolean;opportunity_holder_id:string|null;opportunity_holder_name:string|null;
   championship_name:string|null;winner_person_id:string|null;interim_prize_opened_week:number|null;
   winner_name:string|null;created_week_index:number;annual_series_id:string|null;
   edition_year:number|null;edition_prestige:number|null;contract_prize:boolean;opportunity_expires_week:number|null;
   final_resolved_week_index:number|null;final_rating_stars:number|null;
  }>(`
   WITH recent AS MATERIALIZED (
    SELECT * FROM ppw_tournaments WHERE world_id=$1 AND promotion_id=$2
    ORDER BY CASE WHEN status='ACTIVE' THEN 0 ELSE 1 END,created_week_index DESC,tournament_id
    LIMIT 21
   )
   SELECT t.tournament_id,t.name,t.division,t.status,t.entrants_count,t.format,t.seed_order,t.interim_prize_opened_week,
    t.winner_team_id,t.annual_series_id,t.edition_year,t.edition_prestige::double precision,
    t.contract_prize,t.opportunity_expires_week,coalesce(t.opportunity_holder_id,t.winner_person_id) AS opportunity_holder_id,
    coalesce(recipient.name,p.name) AS opportunity_holder_name,
    CASE WHEN cycle.opened_week_index IS NULL THEN reign.person_id END AS prize_holder_id,
    holder.name AS prize_holder_name,
    CASE WHEN t.contract_prize THEN t.opportunity_redeemed_show_id IS NOT NULL ELSE EXISTS(SELECT FROM ppw_championship_contests contest
     JOIN ppw_completed_shows event ON event.world_id=contest.world_id AND event.show_id=contest.show_id
     JOIN ppw_individual_field_career_effects entrant ON entrant.world_id=event.world_id
      AND entrant.show_id=event.show_id AND entrant.match_id=contest.slot_id
      AND entrant.person_id=t.winner_person_id
     WHERE t.format='ROUND_ROBIN' AND contest.world_id=t.world_id AND contest.promotion_id=t.promotion_id
      AND contest.championship_id=t.championship_id
      AND (event.year,event.week)>(last.resolved_week_index/52+1,last.resolved_week_index%52+1)
    ) END AS prize_used,
    t.championship_id,c.name AS championship_name,
    t.winner_person_id,COALESCE(p.name,team.name) AS winner_name,t.created_week_index,
    last.resolved_week_index AS final_resolved_week_index,
    fact.rating_stars::double precision AS final_rating_stars
   FROM recent t
   LEFT JOIN ppw_tournament_bouts last ON last.world_id=t.world_id
    AND last.promotion_id=t.promotion_id AND last.tournament_id=t.tournament_id
    AND last.bout_no=coalesce(t.completion_bout_no,CASE WHEN t.format<>'ROUND_ROBIN' THEN t.entrants_count-1 END)
   LEFT JOIN ppw_completed_match_report_facts fact ON fact.world_id=last.world_id
    AND fact.show_id=last.show_id AND fact.match_id=last.slot_id
   LEFT JOIN ppw_championships c ON c.world_id=t.world_id
    AND c.promotion_id=t.promotion_id AND c.championship_id=t.championship_id
   LEFT JOIN ppw_championship_reigns reign ON reign.world_id=c.world_id
    AND reign.promotion_id=c.promotion_id AND reign.championship_id=c.championship_id
    AND reign.reign_id=c.current_reign_id AND c.status='ACTIVE'
   LEFT JOIN ppw_people holder ON holder.world_id=reign.world_id AND holder.person_id=reign.person_id
   ${activeInterimJoin}
   LEFT JOIN ppw_tag_teams team ON team.world_id=t.world_id AND team.team_id=t.winner_team_id
   LEFT JOIN ppw_people p ON p.world_id=t.world_id
    AND p.person_id=t.winner_person_id
   LEFT JOIN ppw_people recipient ON (recipient.world_id,recipient.person_id)=(t.world_id,t.opportunity_holder_id)
   ORDER BY CASE WHEN t.status='ACTIVE' THEN 0 ELSE 1 END,
    t.created_week_index DESC,t.tournament_id`,
   [scope.worldId,scope.promotionId]);
  const visible=tournaments.slice(0,20);
  // Older editions contribute to the visible record book without transferring
  // their seeds, prize state or full brackets. Only 12 series are presented.
  type Edition=[id:string,name:string,division:"MEN"|"WOMEN",status:TournamentHistoryRow["status"],
   size:TournamentSize,format:TournamentFormat,created:number,winner:string|null,displayName:string|null,
   completed:number|null,stars:number|null,seriesId:string|null];
  const older=tournaments.length>20?await tx.query<{edition:Edition}>(`
   WITH past AS (
    SELECT t.* FROM ppw_tournaments t WHERE t.world_id=$1 AND t.promotion_id=$2
    ORDER BY CASE WHEN t.status='ACTIVE' THEN 0 ELSE 1 END,t.created_week_index DESC,t.tournament_id
    LIMIT 181 OFFSET 20
   )
   SELECT jsonb_build_array(t.tournament_id,t.name,t.division,t.status,t.entrants_count,
    t.format,t.created_week_index,coalesce(t.winner_person_id,t.winner_team_id),
    coalesce(person.name,team.name),last.resolved_week_index,
    CASE WHEN t.format<>'ROUND_ROBIN' THEN fact.rating_stars END,t.annual_series_id) AS edition
   FROM past t
   LEFT JOIN ppw_people person ON person.world_id=t.world_id AND person.person_id=t.winner_person_id
   LEFT JOIN ppw_tag_teams team ON team.world_id=t.world_id AND team.team_id=t.winner_team_id
   LEFT JOIN ppw_tournament_bouts last ON last.world_id=t.world_id
    AND last.promotion_id=t.promotion_id AND last.tournament_id=t.tournament_id
    AND last.bout_no=coalesce(t.completion_bout_no,t.entrants_count-1)
   LEFT JOIN ppw_completed_match_report_facts fact ON fact.world_id=last.world_id
    AND fact.show_id=last.show_id AND fact.match_id=last.slot_id
   ORDER BY CASE WHEN t.status='ACTIVE' THEN 0 ELSE 1 END,t.created_week_index DESC,t.tournament_id`,
    [scope.worldId,scope.promotionId]):[];
  const historyTruncated=older.length>180;
  const priorEditions=older.slice(0,180).map(({edition})=>{
   const [tournamentId,name,division,status,entrantsCount,format,createdWeekIndex,winnerPersonId,
    winnerName,finalResolvedWeekIndex,finalRatingStars,seriesId]=edition;
   return {tournamentId,name,division,status,entrantsCount,format,createdWeekIndex,
    winnerPersonId,winnerName,finalResolvedWeekIndex,finalRatingStars,seriesId} satisfies TournamentHistoryRow;
  });
  const heritage=tournamentHeritage([
   ...visible.map((t):TournamentHistoryRow=>({
    tournamentId:t.tournament_id,name:t.name,division:t.division,seriesId:t.annual_series_id,
    status:t.status,entrantsCount:t.entrants_count,format:t.format,
    createdWeekIndex:t.created_week_index,
    winnerPersonId:t.winner_person_id??t.winner_team_id,winnerName:t.winner_name,
    finalResolvedWeekIndex:t.final_resolved_week_index,
    finalRatingStars:t.format==="ROUND_ROBIN"?null:t.final_rating_stars
   })),...priorEditions
  ]);
  // Keep all archive cards. Full brackets for old draws are read on demand.
  const ids=visible.slice(0,RECENT_DRAWS_WITH_FIXTURES).map(t=>t.tournament_id);
  if(selectedId&&!ids.includes(selectedId)){
   if(!visible.some(t=>t.tournament_id===selectedId))throw new Error("Tournament unavailable");
   ids.push(selectedId);
  }
  const loadFixtures=new Set(ids);
  const maxBouts=(RECENT_DRAWS_WITH_FIXTURES+1)*15;
  const bouts=ids.length?await tx.query<{
   tournament_id:string;bout_no:number;person_a:string|null;
   person_b:string|null;name_a:string|null;name_b:string|null;
   winner_person_id:string|null;winner_name:string|null;
   show_id:string|null;slot_id:string|null;resolved_week_index:number|null;
   team_a:string|null;team_b:string|null;winner_team_id:string|null;round_no:number|null;no_contest:boolean;
  }>(`
   SELECT b.tournament_id,b.bout_no,b.person_a,b.person_b,b.team_a,b.team_b,b.winner_team_id,
    COALESCE(a.name,team_a.name) AS name_a,COALESCE(z.name,team_b.name) AS name_b,
    b.winner_person_id,COALESCE(w.name,team_w.name) AS winner_name,
    b.show_id,b.slot_id,b.resolved_week_index,b.round_no,b.no_contest
   FROM ppw_tournament_bouts b
   LEFT JOIN ppw_people a ON a.world_id=b.world_id AND a.person_id=b.person_a
   LEFT JOIN ppw_people z ON z.world_id=b.world_id AND z.person_id=b.person_b
   LEFT JOIN ppw_tag_teams team_a ON team_a.world_id=b.world_id AND team_a.team_id=b.team_a
   LEFT JOIN ppw_tag_teams team_b ON team_b.world_id=b.world_id AND team_b.team_id=b.team_b
   LEFT JOIN ppw_tag_teams team_w ON team_w.world_id=b.world_id AND team_w.team_id=b.winner_team_id
   LEFT JOIN ppw_people w ON w.world_id=b.world_id
    AND w.person_id=b.winner_person_id
   WHERE b.world_id=$1 AND b.promotion_id=$2
    AND b.tournament_id=ANY($3::text[])
   ORDER BY b.tournament_id,b.bout_no LIMIT ${maxBouts+1}`,
   [scope.worldId,scope.promotionId,ids]):[];
  if(bouts.length>maxBouts)throw new Error("Tournament bracket exceeds safe limit");
  const roster=await tx.query<{person_id:string;name:string;division:string}>(`
   SELECT DISTINCT ON (p.person_id) p.person_id,p.name,
    p.booking_division AS division
   FROM ppw_people p JOIN ppw_contracts c
    ON c.world_id=p.world_id AND c.person_id=p.person_id
    AND c.promotion_id=$2 AND c.status='SIGNED'
    AND c.start_week_index<=$3 AND c.expires_week_index>=$3
    AND (c.family='EXCLUSIVE' OR c.remaining_dates>0)
   WHERE p.world_id=$1 AND p.status='ACTIVE'
    AND p.booking_division IN ('MEN','WOMEN')
    AND NOT EXISTS(SELECT FROM ppw_medical_absences med WHERE med.world_id=p.world_id
     AND med.person_id=p.person_id AND med.status='ACTIVE' AND med.injured_week_index<$3 AND med.cleared_week_index>$3)
    AND NOT EXISTS(SELECT 1 FROM ppw_contracts rival
     WHERE rival.world_id=p.world_id AND rival.person_id=p.person_id
      AND rival.promotion_id<>$2 AND rival.family='EXCLUSIVE'
      AND rival.status='SIGNED' AND rival.expires_week_index>=$3)
   ORDER BY p.person_id,p.name LIMIT 201`,
   [scope.worldId,scope.promotionId,index]);
  if(roster.length>200)throw new Error("Tournament roster exceeds safe selector limit");
  const currentPeople=new Set(roster.map(p=>p.person_id));
  const teams=roster.length>=2?await tx.query<{team_id:string;name:string;division:"MEN"|"WOMEN"}>(`
   SELECT t.team_id,t.name,min(p.booking_division) AS division
   FROM ppw_tag_team_members m
   JOIN ppw_tag_teams t ON t.world_id=m.world_id AND t.team_id=m.team_id AND t.status='ACTIVE'
   JOIN ppw_people p ON p.world_id=m.world_id AND p.person_id=m.person_id
   WHERE m.world_id=$1 AND m.active AND m.person_id=ANY($2::text[])
   GROUP BY t.team_id,t.name
   HAVING count(*)=2 AND count(DISTINCT p.booking_division)=1
   ORDER BY t.name,t.team_id LIMIT 100`,[scope.worldId,[...currentPeople]]):[];
  const titles=await tx.query<{championship_id:string;name:string;division:"SINGLES"|"TAG";
   booking_division:"MEN"|"WOMEN"|null;holder_id:string|null;vacant:boolean;interim_vacant:boolean}>(`
   SELECT c.championship_id,c.name,c.division,c.booking_division,
    reign.person_id AS holder_id,c.current_reign_id IS NULL AS vacant,
    cycle.opened_week_index IS NOT NULL AND cycle.interim_reign_id IS NULL AS interim_vacant
   FROM ppw_championships c
   LEFT JOIN ppw_championship_reigns reign ON reign.world_id=c.world_id
    AND reign.promotion_id=c.promotion_id AND reign.championship_id=c.championship_id
    AND reign.reign_id=c.current_reign_id
   ${activeInterimJoin}
   WHERE c.world_id=$1 AND c.promotion_id=$2 AND c.status='ACTIVE'
   ORDER BY c.name LIMIT 41`,[scope.worldId,scope.promotionId]);
  if(titles.length>40)throw new Error("Too many active titles");
  return {year:owner.year,week:owner.week,
   worldRevision:Number(owner.revision),canEdit:owner.can_edit,
   heritage:heritage.slice(0,12),heritageTruncated:heritage.length>12,historyTruncated,
   roster:roster.map(p=>({personId:p.person_id,name:p.name,
    division:p.division as "MEN"|"WOMEN"})),
   tagTeams:teams.map(t=>({teamId:t.team_id,name:t.name,division:t.division})),
   interimTitles:titles.filter(t=>t.interim_vacant).map(t=>({
    championshipId:t.championship_id,name:t.name,format:t.division,division:t.booking_division})),
   vacantTitles:titles.filter(t=>t.vacant&&t.division==="SINGLES")
    .map(t=>({championshipId:t.championship_id,name:t.name,division:t.booking_division})),
   vacantTagTitles:titles.filter(t=>t.vacant&&t.division==="TAG")
    .map(t=>({championshipId:t.championship_id,name:t.name,division:t.booking_division})),
   contenderTitles:titles.filter(t=>t.division==="SINGLES"&&t.holder_id&&currentPeople.has(t.holder_id))
    .map(t=>({championshipId:t.championship_id,name:t.name,
     division:t.booking_division??roster.find(p=>p.person_id===t.holder_id)?.division??null})),
   tournaments:visible.map(t=>{
    const detailsLoaded=loadFixtures.has(t.tournament_id);
    const fixtures=bouts.filter(b=>b.tournament_id===t.tournament_id);
    const teams=t.format==="TAG_ELIMINATION";
    const block=t.format==="ROUND_ROBIN";
    const blockRows=(fixtures:typeof bouts,seeds:readonly string[])=>roundRobinStandings(seeds,fixtures.map(b=>({
     a:b.person_a!,b:b.person_b!,winner:b.winner_person_id,
     complete:b.resolved_week_index!==null,noContest:b.no_contest
    }))).map(row=>({...row,name:fixtures.find(b=>b.person_a===row.id)?.name_a??
     fixtures.find(b=>b.person_b===row.id)?.name_b??row.id}));
    const standings=block&&detailsLoaded?blockRows(fixtures,t.seed_order??[]):null;
    const crossover=t.format==="TWO_BLOCKS"&&detailsLoaded?[
     blockRows(fixtures.filter(b=>b.bout_no<=6),t.seed_order!.slice(0,4)),
     blockRows(fixtures.filter(b=>b.bout_no>=7&&b.bout_no<=12),t.seed_order!.slice(4))
    ]:null;
    const expired=t.contract_prize&&t.opportunity_expires_week!==null&&t.opportunity_expires_week<index;
    const canBookPrize=(t.contract_prize?!expired&&t.opportunity_expires_week!==null:block)&&
     t.status==="COMPLETE"&&!t.prize_used&&t.championship_id&&
     t.championship_name&&t.opportunity_holder_id&&t.opportunity_holder_name&&t.prize_holder_id&&
     t.prize_holder_name&&t.opportunity_holder_id!==t.prize_holder_id&&
     currentPeople.has(t.opportunity_holder_id)&&currentPeople.has(t.prize_holder_id);
    return {
    tournamentId:t.tournament_id,name:t.name,status:t.status,division:t.division,
    entrantsCount:t.entrants_count,format:t.format,standings,detailsLoaded,seedOrder:t.seed_order,
    ...(crossover?{crossover}:{}),
    canReplaceEntrant:detailsLoaded&&t.status==="ACTIVE"&&t.seed_order!==null&&
     fixtures.every(b=>b.show_id===null&&b.resolved_week_index===null),
    prizeUsed:t.prize_used,
    ...(t.edition_year===null?{}:{editionYear:t.edition_year,editionPrestige:t.edition_prestige}),
    ...(t.contract_prize?{opportunity:{expiresWeek:t.opportunity_expires_week,expired}}:{}),
    prizeChallenge:canBookPrize?{championshipId:t.championship_id!,championshipName:t.championship_name!,
     holderId:t.prize_holder_id!,holderName:t.prize_holder_name!,
     challengerId:t.opportunity_holder_id!,challengerName:t.opportunity_holder_name!,
     ...(t.contract_prize?{titleOpportunityId:t.tournament_id}:{})}:null,
    createdWeekIndex:t.created_week_index,
    finalResolvedWeekIndex:t.final_resolved_week_index,
    finalRatingStars:block?null:t.final_rating_stars,
    championshipId:t.championship_id,
    championshipName:t.championship_name&&t.interim_prize_opened_week!==null?
     "Interim "+t.championship_name:t.championship_name,
    winnerPersonId:t.winner_person_id,winnerTeamId:t.winner_team_id,winnerName:t.winner_name,
    bouts:fixtures.map(b=>({
     boutNo:b.bout_no,personA:teams?b.team_a:b.person_a,personB:teams?b.team_b:b.person_b,
     round:b.round_no,noContest:b.no_contest,
     nameA:b.name_a,nameB:b.name_b,winnerPersonId:b.winner_person_id,winnerTeamId:b.winner_team_id,
     winnerName:b.winner_name,showId:b.show_id,slotId:b.slot_id,
     resolvedWeekIndex:b.resolved_week_index
    }))
   };})};
 });
}
export async function createTournament(pool:TransactionPool,input:CreateTournamentInput){
 if(![input.worldId,input.playerId,input.promotionId].every(valid)||
  typeof input.name!=="string"||input.name.trim().length<3||
  input.name.trim().length>64||
  !["MEN","WOMEN"].includes(input.division)||
  input.championshipId!=null&&!valid(input.championshipId))
  throw new Error("Invalid tournament details");
 const format=input.format??"SINGLES_ELIMINATION";
 if(!TOURNAMENT_FORMATS.includes(format))throw new Error("Invalid tournament format");
 const initialBouts=competitionFixtures(format,input.entrants);
 const tag=format==="TAG_ELIMINATION";
 return applyWorldCommand(pool,{
  worldId:input.worldId,playerId:input.playerId,requestId:input.requestId,
  expectedRevision:input.expectedRevision,requiresOpenWeek:true,
  commandType:"CREATE_PROMOTION_TOURNAMENT",
  execute:async tx=>{
   const owner=await tx.query<{year:number;week:number}>(`
    SELECT w.year,w.week FROM ppw_worlds w
    JOIN ppw_promotion_controls c ON c.world_id=w.world_id
     AND c.promotion_id=$2 AND c.player_id=$3 AND c.active
    JOIN ppw_memberships m ON m.world_id=c.world_id
     AND m.player_id=c.player_id AND m.status='ACTIVE'
    JOIN ppw_promotions p ON p.world_id=c.world_id
     AND p.promotion_id=c.promotion_id AND p.lifecycle='ACTIVE'
    WHERE w.world_id=$1 AND w.phase='OPEN'
     AND w.next_lock_at>clock_timestamp()`,
    [input.worldId,input.promotionId,input.playerId]);
   if(owner.length!==1)throw new Error("Tournament creation requires an active manager");
   const active=await tx.query<{tournament_id:string}>(`
    SELECT tournament_id FROM ppw_tournaments
    WHERE world_id=$1 AND promotion_id=$2 AND status='ACTIVE' LIMIT 1`,
    [input.worldId,input.promotionId]);
   if(active.length)throw new Error("Complete the active tournament before starting another");
   const idx=(owner[0]!.year-1)*52+owner[0]!.week-1;
   const interimPrizeWeek=await verifyTournamentEntrants(tx,input,idx,format);
   const editionYear=input.annual?owner[0]!.year:null;
   const seriesId=input.annual?createHash("sha256").update(tournamentSeriesKey(input.name,input.division))
    .digest("hex"):null;
   const tournamentId=randomUUID();
   const savedDraw=await tx.query(`INSERT INTO ppw_tournaments(
    world_id,promotion_id,tournament_id,name,division,status,
    championship_id,created_week_index,entrants_count,format,seed_order,interim_prize_opened_week,
    annual_series_id,edition_year,contract_prize)
    VALUES($1,$2,$3,$4,$5,'ACTIVE',$6,$7,$8,$9,$10,$11,$12,$13,$14)
    ON CONFLICT(world_id,promotion_id,annual_series_id,edition_year)
     WHERE annual_series_id IS NOT NULL DO NOTHING RETURNING tournament_id`,[
    input.worldId,input.promotionId,tournamentId,input.name.trim(),
    input.division,input.championshipId??null,idx,input.entrants.length,format,input.entrants,
    interimPrizeWeek,seriesId,editionYear,input.contractPrize===true]);
   if(savedDraw.length!==1)throw new Error("This annual tournament already has an edition for the current year");
   const saved=await tx.query<{bout_no:number}>(`
    INSERT INTO ppw_tournament_bouts(world_id,promotion_id,tournament_id,
     bout_no,person_a,person_b,team_a,team_b,round_no)
    SELECT $1,$2,$3,x.n,${tag?"NULL,NULL,x.a,x.b":"x.a,x.b,NULL,NULL"},x.round
    FROM jsonb_to_recordset($4::jsonb) AS x(n smallint,a text,b text,round smallint) RETURNING bout_no`,[
     input.worldId,input.promotionId,tournamentId,JSON.stringify(initialBouts)
    ]);
   if(saved.length!==initialBouts.length)throw new Error("Incomplete tournament bracket");
   return {tournamentId,name:input.name.trim(),status:"ACTIVE" as const};
  }
 });
}

async function verifyTournamentEntrants(tx:SqlRows,input:{
 worldId:string;promotionId:string;entrants:readonly string[];division:"MEN"|"WOMEN";
 championshipId?:string|null;interimPrize?:true;contractPrize?:true;
},idx:number,format:TournamentFormat){
 const tag=format==="TAG_ELIMINATION";
 const block=format==="ROUND_ROBIN";
   const field=await tx.query<{entrant_id:string;members:number;shared_member:boolean}>(`
    WITH requested AS (
     SELECT id AS entrant_id,id AS person_id FROM unnest($3::text[]) field(id) WHERE NOT $6::boolean
     UNION ALL
     SELECT t.team_id,m.person_id
     FROM ppw_tag_teams t JOIN ppw_tag_team_members m USING(world_id,team_id)
     WHERE $6::boolean AND t.world_id=$1 AND t.team_id=ANY($3::text[]) AND t.status='ACTIVE' AND m.active
    ), eligible AS (
     SELECT r.entrant_id,p.person_id FROM requested r JOIN ppw_people p
      ON p.world_id=$1 AND p.person_id=r.person_id
      AND p.status='ACTIVE' AND p.booking_division=$4
     WHERE EXISTS(SELECT FROM ppw_contracts c WHERE c.world_id=p.world_id AND c.person_id=p.person_id
      AND c.promotion_id=$2 AND c.status='SIGNED' AND c.start_week_index<=$5 AND c.expires_week_index>=$5
      AND (c.family='EXCLUSIVE' OR c.remaining_dates>0))
     AND NOT EXISTS(SELECT FROM ppw_contracts rival WHERE rival.world_id=p.world_id AND rival.person_id=p.person_id
      AND rival.promotion_id<>$2 AND rival.family='EXCLUSIVE' AND rival.status='SIGNED' AND rival.expires_week_index>=$5)
     AND NOT EXISTS(SELECT FROM ppw_medical_absences med WHERE med.world_id=p.world_id
      AND med.person_id=p.person_id AND med.status='ACTIVE' AND med.injured_week_index<$5 AND med.cleared_week_index>$5)
    ), membership AS (
     SELECT entrant_id,count(*) OVER (PARTITION BY person_id) AS team_count FROM eligible
    )
    SELECT entrant_id,count(*)::int AS members,bool_or(team_count>1) AS shared_member
    FROM membership GROUP BY entrant_id`,
    [input.worldId,input.promotionId,input.entrants,input.division,idx,tag]);
   if(field.length!==input.entrants.length||field.some(e=>e.members!==(tag?2:1)))
    throw new Error("All entrants need signed active rights in the same division");
   if(tag&&field.some(e=>e.shared_member))
    throw new Error("Each wrestler can represent only one team in a tournament draw");
   if(input.contractPrize&&(tag||input.interimPrize||!input.championshipId))
    throw new Error("A title opportunity contract needs a held singles championship");
   if(input.interimPrize&&(block||!input.championshipId))
    throw new Error("Choose an elimination draw and a vacant interim championship");
   if(input.championshipId){
    const available=await tx.query<{interim_week:number|null}>(`
     SELECT cycle.opened_week_index AS interim_week FROM ppw_championships c
     LEFT JOIN ppw_championship_reigns r ON r.world_id=c.world_id AND r.promotion_id=c.promotion_id
      AND r.championship_id=c.championship_id AND r.reign_id=c.current_reign_id
     LEFT JOIN ppw_people holder ON holder.world_id=r.world_id AND holder.person_id=r.person_id
     ${activeInterimJoin}
     WHERE c.world_id=$1 AND c.promotion_id=$2 AND c.championship_id=$3
      AND c.division=$4 AND c.status='ACTIVE'
      AND (c.booking_division IS NULL OR c.booking_division=$5)
      AND (CASE WHEN $8::boolean THEN cycle.opened_week_index IS NOT NULL AND cycle.interim_reign_id IS NULL
       AND NOT EXISTS(SELECT FROM ppw_tag_team_members m WHERE $4='TAG' AND m.world_id=c.world_id
        AND m.team_id=ANY($7::text[]) AND m.active AND m.person_id=ANY(${reignPeopleSql("r")}))
       AND ($4='TAG' OR NOT (r.person_id=ANY($7::text[])))
       WHEN $6::boolean THEN r.person_id IS NOT NULL AND cycle.opened_week_index IS NULL
        AND holder.booking_division=$5 AND NOT (r.person_id=ANY($7::text[]))
       ELSE c.current_reign_id IS NULL END)`,
     [input.worldId,input.promotionId,input.championshipId,tag?"TAG":"SINGLES",input.division,
      block||input.contractPrize===true,input.entrants,input.interimPrize===true]);
    if(available.length!==1)throw new Error(block||input.contractPrize?
     "Choose a held championship outside the block field for the title opportunity":
     "Choose a vacant owned championship in this tournament’s division and keep the lineal champion out of the draw");
    return input.interimPrize?available[0]!.interim_week:null;
   }
   return null;
}

export type ReplaceTournamentEntrantInput=Scope&{
 requestId:string;expectedRevision:number;tournamentId:string;outgoingId:string;incomingId:string;
};

export async function replaceTournamentEntrant(pool:TransactionPool,input:ReplaceTournamentEntrantInput){
 if(![input.worldId,input.playerId,input.promotionId,input.tournamentId,input.outgoingId,input.incomingId].every(valid)||
  input.outgoingId===input.incomingId)throw new Error("Invalid tournament replacement");
 return applyWorldCommand(pool,{
  worldId:input.worldId,playerId:input.playerId,requestId:input.requestId,
  expectedRevision:input.expectedRevision,requiresOpenWeek:true,commandType:"REPLACE_TOURNAMENT_ENTRANT",
  execute:async tx=>{
   const [draw]=await tx.query<{
    format:TournamentFormat;division:"MEN"|"WOMEN";seed_order:string[]|null;
    championship_id:string|null;interim_prize_opened_week:number|null;contract_prize:boolean;week_index:number;begun:boolean;
   }>(`
    SELECT t.format,t.division,t.seed_order,t.championship_id,t.interim_prize_opened_week,t.contract_prize,
     (w.year-1)*52+w.week-1 AS week_index,
     EXISTS(SELECT FROM ppw_tournament_bouts bout WHERE bout.world_id=t.world_id
      AND bout.promotion_id=t.promotion_id AND bout.tournament_id=t.tournament_id
      AND (bout.show_id IS NOT NULL OR bout.resolved_week_index IS NOT NULL)) AS begun
    FROM ppw_tournaments t JOIN ppw_worlds w ON w.world_id=t.world_id
    JOIN ppw_promotion_controls c ON c.world_id=t.world_id AND c.promotion_id=t.promotion_id
     AND c.player_id=$3 AND c.active
    JOIN ppw_memberships m ON m.world_id=c.world_id AND m.player_id=c.player_id AND m.status='ACTIVE'
    JOIN ppw_promotions p ON p.world_id=t.world_id AND p.promotion_id=t.promotion_id AND p.lifecycle='ACTIVE'
    WHERE t.world_id=$1 AND t.promotion_id=$2 AND t.tournament_id=$4 AND t.status='ACTIVE'
    FOR UPDATE OF t`,[input.worldId,input.promotionId,input.playerId,input.tournamentId]);
   if(!draw?.seed_order)throw new Error("Active seeded tournament unavailable");
   if(draw.begun)throw new Error("Clear reserved fixtures before replacing an entrant. Once a result is in, the field stays fixed.");
   if(!draw.seed_order.includes(input.outgoingId)||draw.seed_order.includes(input.incomingId))
    throw new Error("Choose an existing seed and an unused entrant");
   const entrants=draw.seed_order.map(id=>id===input.outgoingId?input.incomingId:id);
   // Verify the replacement's current rights and that the entire draw still
   // has its original division and lawful prize. Neither operation books dates.
   await verifyTournamentEntrants(tx,{...input,entrants,division:draw.division,
    championshipId:draw.interim_prize_opened_week===null?draw.championship_id:null,
    ...(draw.contract_prize?{contractPrize:true as const}:{})},
    draw.week_index,draw.format);
   const tag=draw.format==="TAG_ELIMINATION";
   const [sideA,sideB]=tag?["team_a","team_b"]:["person_a","person_b"];
   const updated=await tx.query<{bout_no:number}>(`
    UPDATE ppw_tournament_bouts SET
     ${sideA}=CASE WHEN ${sideA}=$4 THEN $5 ELSE ${sideA} END,
     ${sideB}=CASE WHEN ${sideB}=$4 THEN $5 ELSE ${sideB} END
    WHERE world_id=$1 AND promotion_id=$2 AND tournament_id=$3
     AND $4 IN (${sideA},${sideB}) AND show_id IS NULL AND resolved_week_index IS NULL
    RETURNING bout_no`,[input.worldId,input.promotionId,input.tournamentId,input.outgoingId,input.incomingId]);
   if(updated.length!==(draw.format==="ROUND_ROBIN"?entrants.length-1:draw.format==="TWO_BLOCKS"?3:1))
    throw new Error("The draw no longer matches the original seed");
   await tx.query(`
    UPDATE ppw_tournaments SET seed_order=$4
    WHERE world_id=$1 AND promotion_id=$2 AND tournament_id=$3`,
    [input.worldId,input.promotionId,input.tournamentId,entrants]);
   return {tournamentId:input.tournamentId,seedOrder:entrants};
  }
 });
}

/** Cancel a stalled tournament without erasing any certified result.
 * The manager must remove reserved fixtures from future cards first.
 */
export type CancelTournamentInput=Scope&{
 requestId:string;expectedRevision:number;tournamentId:string;
};
export async function cancelTournament(pool:TransactionPool,input:CancelTournamentInput){
 if(![input.worldId,input.promotionId,input.playerId,input.tournamentId].every(valid))
  throw new Error("Invalid tournament cancellation");
 return applyWorldCommand(pool,{
  worldId:input.worldId,playerId:input.playerId,requestId:input.requestId,
  expectedRevision:input.expectedRevision,requiresOpenWeek:true,
  commandType:"CANCEL_PROMOTION_TOURNAMENT",
  execute:async tx=>{
   const owner=await tx.query<{promotion_id:string}>(`
    SELECT c.promotion_id FROM ppw_promotion_controls c
    JOIN ppw_memberships m ON m.world_id=c.world_id
     AND m.player_id=c.player_id AND m.status='ACTIVE'
    JOIN ppw_promotions p ON p.world_id=c.world_id
     AND p.promotion_id=c.promotion_id AND p.lifecycle='ACTIVE'
    WHERE c.world_id=$1 AND c.promotion_id=$2
     AND c.player_id=$3 AND c.active`,
    [input.worldId,input.promotionId,input.playerId]);
   if(owner.length!==1)throw new Error("Tournament cancellation access denied");
   const reserved=await tx.query<{bout_no:number}>(`
    SELECT bout_no FROM ppw_tournament_bouts
    WHERE world_id=$1 AND promotion_id=$2 AND tournament_id=$3
     AND show_id IS NOT NULL AND resolved_week_index IS NULL LIMIT 1`,
    [input.worldId,input.promotionId,input.tournamentId]);
   if(reserved.length)throw new Error(
    "Remove remaining tournament bouts from planned show cards before cancelling");
   const done=await tx.query<{tournament_id:string}>(`
    UPDATE ppw_tournaments SET status='CANCELLED'
    WHERE world_id=$1 AND promotion_id=$2 AND tournament_id=$3
     AND status='ACTIVE' AND winner_person_id IS NULL
    RETURNING tournament_id`,
    [input.worldId,input.promotionId,input.tournamentId]);
   if(done.length!==1)throw new Error("Only an active tournament can be cancelled");
   return {tournamentId:input.tournamentId,status:"CANCELLED" as const};
  }
 });
}
