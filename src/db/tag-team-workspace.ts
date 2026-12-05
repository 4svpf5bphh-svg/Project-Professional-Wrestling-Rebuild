/** Manual two-person tag teams adapted from original PPW's portable
 * World team identities. A pair is created once across the World, not copied
 * per promotion; membership is scripted, never guessed by simulation.
 */
import {randomUUID} from "node:crypto";
import {withSqlClient} from "./postgres.js";
import {applyWorldCommand} from "./world-commands.js";
import type {TransactionPool} from "./transaction.js";
import type {SqlRows} from "./world-operations.js";
import {originalPersonaBaseline} from "../domain/portable-persona.js";
type Scope={worldId:string;promotionId:string;playerId:string};
export type CreateTagTeam=Scope&{requestId:string;expectedRevision:number;
 name:string;personIds:readonly string[]};
const id=(x:unknown)=>typeof x==="string"&&x.length>0&&x.length<=200;
async function scope(tx:SqlRows,who:Scope){
 if(![who.worldId,who.promotionId,who.playerId].every(id))
  throw new Error("Invalid team workspace");
 const rows=await tx.query<{year:number;week:number;revision:string|number;can_edit:boolean}>([
  "SELECT w.year,w.week,w.revision,",
  "(w.phase='OPEN' AND w.next_lock_at>clock_timestamp()) AS can_edit",
  "FROM ppw_worlds w JOIN ppw_promotion_controls c",
  "ON c.world_id=w.world_id AND c.player_id=$2 AND c.promotion_id=$3 AND c.active",
  "JOIN ppw_memberships m ON m.world_id=c.world_id",
  "AND m.player_id=c.player_id AND m.status='ACTIVE'",
  "JOIN ppw_promotions p ON p.world_id=c.world_id",
  "AND p.promotion_id=c.promotion_id AND p.lifecycle='ACTIVE'",
  "WHERE w.world_id=$1"
 ].join(" "),[who.worldId,who.playerId,who.promotionId]);
 if(rows.length!==1)throw new Error("Tag team access denied");
 return {...rows[0]!,weekIndex:(rows[0]!.year-1)*52+rows[0]!.week-1};
}
export async function readTagTeamWorkspace(pool:TransactionPool,who:Scope){
 return withSqlClient(pool,async tx=>{
  const auth=await scope(tx,who);
  const roster=await tx.query<{person_id:string;name:string;booking_division:string;
    popularity:number|null;recognition:number|null;momentum:number|null;
    in_ring_quality:number|null;match_craft:number|null;presentation:number|null;
    default_alignment:string|null;portable_gimmick_id:string|null}>([
   "SELECT DISTINCT p.person_id,p.name,p.booking_division,p.popularity,p.recognition,",
    "p.momentum,p.in_ring_quality,p.match_craft,p.presentation,",
    "p.default_alignment,p.portable_gimmick_id FROM ppw_people p",
   "JOIN ppw_contracts c ON c.world_id=p.world_id AND c.person_id=p.person_id",
   "WHERE p.world_id=$1 AND c.promotion_id=$2 AND p.status='ACTIVE' AND NOT p.manager_only",
   "AND c.status='SIGNED' AND c.start_week_index<=$3",
   "AND c.expires_week_index>=$3",
   "ORDER BY p.name,p.person_id,p.booking_division LIMIT 501"
  ].join(" "),[who.worldId,who.promotionId,auth.weekIndex]);
  if(roster.length>500)throw new Error("Tag team roster too large");
  // The roster is read once for both portable identities, preserving the
  // three-query empty-team budget on iPhone. A team only appears when *all*
  // its active members are on the current promotion's signed roster.
  const units=roster.length?await tx.query<{
   kind:"TAG"|"TRIO";unit_id:string;name:string;formed_week_index:number|null;
   naming_promotion_id:string|null;members:string[]}>([
   "SELECT 'TAG'::text AS kind,t.team_id AS unit_id,t.name,",
   "t.formed_week_index,t.naming_promotion_id,",
   "array_agg(m.person_id ORDER BY m.person_id) AS members",
   "FROM ppw_tag_teams t JOIN ppw_tag_team_members m",
   "ON m.world_id=t.world_id AND m.team_id=t.team_id AND m.active",
   "WHERE t.world_id=$1 AND t.status='ACTIVE' AND m.person_id=ANY($2::text[])",
   "GROUP BY t.world_id,t.team_id,t.name,t.formed_week_index,t.naming_promotion_id",
   "HAVING count(*)=2 AND count(*)=(SELECT count(*) FROM ppw_tag_team_members",
   "allm WHERE allm.world_id=t.world_id AND allm.team_id=t.team_id",
   "AND allm.active)",
   "UNION ALL",
   "SELECT 'TRIO'::text AS kind,t.trio_id AS unit_id,t.name,",
   "t.formed_week_index,t.naming_promotion_id,",
   "array_agg(m.person_id ORDER BY m.person_id) AS members",
   "FROM ppw_trios t JOIN ppw_trio_members m",
   "ON m.world_id=t.world_id AND m.trio_id=t.trio_id AND m.active",
   "WHERE t.world_id=$1 AND t.status='ACTIVE' AND m.person_id=ANY($2::text[])",
   "GROUP BY t.world_id,t.trio_id,t.name,t.formed_week_index,t.naming_promotion_id",
   "HAVING count(*)=3 AND count(*)=(SELECT count(*) FROM ppw_trio_members",
   "allm WHERE allm.world_id=t.world_id AND allm.trio_id=t.trio_id",
   "AND allm.active)",
   "ORDER BY kind,name,unit_id LIMIT 301"
  ].join(" "),[who.worldId,roster.map(x=>x.person_id)]):[];
  if(units.length>300)throw new Error("Too many roster teams and trios");
  const teams=units.filter(t=>t.kind==="TAG").map(t=>({...t,team_id:t.unit_id}));
  const trios=units.filter(t=>t.kind==="TRIO").map(t=>({...t,trio_id:t.unit_id}));
  if(teams.length>200||trios.length>100)
   throw new Error("Too many active roster teams or trios");
  // Retained certified tag appearances and title decisions can predate
  // the chemistry counter. Count only unique matches proved by either ledger.
  const chemistry=teams.length?await tx.query<{
   team_id:string;matches_together:number;familiarity:number;
  }>(`
   WITH pairs AS (
    SELECT t.team_id,min(m.person_id) AS person_a,max(m.person_id) AS person_b
    FROM ppw_tag_teams t JOIN ppw_tag_team_members m USING(world_id,team_id)
    WHERE t.world_id=$1 AND t.team_id=ANY($2::text[]) AND m.active GROUP BY t.team_id
   )
   SELECT pair.team_id,COALESCE(chemistry.familiarity,0) AS familiarity,
    GREATEST(COALESCE(chemistry.matches_together,0),history.total)::integer AS matches_together
   FROM pairs pair LEFT JOIN ppw_working_chemistry chemistry ON chemistry.world_id=$1
    AND chemistry.context='TAG' AND chemistry.person_a_id=pair.person_a AND chemistry.person_b_id=pair.person_b
   CROSS JOIN LATERAL (
    SELECT count(*) AS total FROM (
     SELECT a.show_id,a.match_id
     FROM ppw_tag_match_career_effects a JOIN ppw_tag_match_career_effects b
      ON (a.world_id,a.show_id,a.match_id,a.performer_side)=(b.world_id,b.show_id,b.match_id,b.performer_side)
     WHERE a.world_id=$1 AND a.person_id=pair.person_a AND b.person_id=pair.person_b
     UNION
     SELECT contest.show_id,contest.slot_id FROM ppw_championship_contests contest
     JOIN ppw_completed_show_matches actual
      ON (actual.world_id,actual.show_id,actual.match_id)=(contest.world_id,contest.show_id,contest.slot_id)
     WHERE contest.world_id=$1 AND contest.winner_team_id=pair.team_id
    ) certified
   ) history`,[who.worldId,teams.map(x=>x.team_id)]):[];
  const reigns=teams.length?await tx.query<{
   team_id:string;championship_id:string;championship_name:string;
   promotion_name:string;defenses:number;is_current:boolean
  }>([
   "SELECT r.team_id,c.championship_id,c.name AS championship_name,",
   "p.name AS promotion_name,r.defenses,",
   "(r.status='ACTIVE' AND c.current_reign_id=r.reign_id) AS is_current",
   "FROM ppw_championship_reigns r JOIN ppw_championships c",
   "ON c.world_id=r.world_id AND c.promotion_id=r.promotion_id",
   "AND c.championship_id=r.championship_id",
   "JOIN ppw_promotions p ON p.world_id=c.world_id AND p.promotion_id=c.promotion_id",
   "WHERE r.world_id=$1 AND r.team_id=ANY($2::text[])",
   "ORDER BY r.start_week_index DESC,r.reign_id DESC LIMIT 201"
  ].join(" "),[who.worldId,teams.map(x=>x.team_id)]):[];
  if(reigns.length>200)throw new Error("Team title history limit reached");
  const byName=new Map(roster.map(x=>[x.person_id,x]));
  const byTeam=new Map(chemistry.map(x=>[x.team_id,x]));
  const band=(n:number)=>n===0?"UNTESTED":n<3?"NEW":n<8?"DEVELOPING":
   n<16?"ESTABLISHED":"VETERAN";
  return {year:auth.year,week:auth.week,worldRevision:Number(auth.revision),
   canEdit:auth.can_edit,
   roster:roster.map(x=>{
    const persona=originalPersonaBaseline(x.name,x.portable_gimmick_id);
    return {personId:x.person_id,name:x.name,division:x.booking_division,
     ringName:persona.personaName,gimmickId:persona.gimmickId,
     primaryStyle:persona.primaryStyle,alignment:x.default_alignment,
     popularity:x.popularity,recognition:x.recognition,momentum:x.momentum,
     inRingQuality:x.in_ring_quality,matchCraft:x.match_craft,
     presentation:x.presentation};
   }),
   trios:trios.map(t=>({
    trioId:t.trio_id,name:t.name,formedWeekIndex:t.formed_week_index,
    canRename:t.naming_promotion_id===null||t.naming_promotion_id===who.promotionId,
    members:t.members.map(personId=>({personId,
     name:byName.get(personId)?.name??personId,
     division:byName.get(personId)?.booking_division??"UNKNOWN"}))
   })),
   teams:teams.map(x=>{
    const pair=byTeam.get(x.team_id);
    const matchesTogether=pair?.matches_together??0;
    const titles=reigns.filter(r=>r.team_id===x.team_id);
    return {teamId:x.team_id,name:x.name,formedWeekIndex:x.formed_week_index,
     canDisband:x.naming_promotion_id===who.promotionId,
     canRename:x.naming_promotion_id===null||
      x.naming_promotion_id===who.promotionId,
     members:x.members.map(personId=>({personId,
      name:byName.get(personId)?.name??personId,
      division:byName.get(personId)?.booking_division??"UNKNOWN"})),
     matchesTogether,familiarity:Number(pair?.familiarity??0),
     experience:matchesTogether===0&&Number(pair?.familiarity??0)>=70?
      "ESTABLISHED":band(matchesTogether),
     historicalPartnership:matchesTogether===0&&Number(pair?.familiarity??0)>=70,
     currentTitles:titles.filter(t=>t.is_current).map(t=>({
      championshipId:t.championship_id,name:t.championship_name,
      promotionName:t.promotion_name,defenses:t.defenses})),
     totalTitleReigns:titles.length,
     totalTitleDefenses:titles.reduce((sum,t)=>sum+t.defenses,0)};
   })};
 });
}
export async function findTagPair(tx:SqlRows,worldId:string,ids:readonly string[]){
 const [pair]=await tx.query<{team_id:string;status:string;name:string;naming_promotion_id:string|null}>(`
  SELECT t.team_id,t.status,t.name,t.naming_promotion_id
  FROM ppw_tag_teams t JOIN ppw_tag_team_members m USING(world_id,team_id)
  WHERE t.world_id=$1 AND m.person_id=ANY($2::text[])
   AND (t.status='DISBANDED' OR m.active)
  GROUP BY t.team_id,t.status,t.name,t.naming_promotion_id,t.formed_week_index
  HAVING count(*)=2 AND (SELECT count(*) FROM ppw_tag_team_members allm
   WHERE allm.world_id=$1 AND allm.team_id=t.team_id AND (t.status='DISBANDED' OR allm.active))=2
  ORDER BY (t.status='ACTIVE') DESC,t.formed_week_index DESC NULLS LAST,t.team_id LIMIT 1`,
  [worldId,ids]);
 return pair;
}

export async function restoreTagPair(tx:SqlRows,worldId:string,teamId:string,name:string,promotionId:string){
 await tx.query(`WITH reformed AS (
  UPDATE ppw_tag_teams SET status='ACTIVE',name=$3,naming_promotion_id=COALESCE(naming_promotion_id,$4)
  WHERE world_id=$1 AND team_id=$2 AND status='DISBANDED' RETURNING world_id,team_id
 )
 UPDATE ppw_tag_team_members m SET active=true FROM reformed r
 WHERE m.world_id=r.world_id AND m.team_id=r.team_id`,[worldId,teamId,name,promotionId]);
}

export async function createTagTeam(pool:TransactionPool,input:CreateTagTeam){
 const name=input.name?.trim();
 if(typeof name!=="string"||name.length<2||name.length>70)
  throw new Error("Team name must contain 2–70 characters");
 if(!Array.isArray(input.personIds)||input.personIds.length!==2||
  !input.personIds.every(id)||new Set(input.personIds).size!==2)
  throw new Error("Choose two different wrestlers");
 const ids=[...input.personIds].sort();
 return applyWorldCommand(pool,{
  worldId:input.worldId,playerId:input.playerId,requestId:input.requestId,
  expectedRevision:input.expectedRevision,commandType:"CREATE_TAG_TEAM",
  requiresOpenWeek:true,execute:async tx=>{
   const auth=await scope(tx,input);
   if(!auth.can_edit)throw new Error("Team creation closed for World Lock");
   const members=await tx.query<{person_id:string;booking_division:string|null}>([
    "SELECT p.person_id,p.booking_division FROM ppw_people p WHERE p.world_id=$1",
    "AND p.person_id=ANY($3::text[]) AND p.status='ACTIVE'",
    "AND EXISTS(SELECT 1 FROM ppw_contracts c WHERE c.world_id=p.world_id",
    "AND c.person_id=p.person_id AND c.promotion_id=$2 AND c.status='SIGNED'",
    "AND c.start_week_index<=$4 AND c.expires_week_index>=$4)"
   ].join(" "),[input.worldId,input.promotionId,ids,auth.weekIndex]);
   if(members.length!==2)throw new Error("Both team partners must be on your active roster");
   if(!members[0]!.booking_division||
    members[0]!.booking_division!==members[1]!.booking_division)
    throw new Error("Tag partners must belong to the same division");
   // A pair must have only one active World identity, or the verified tag
   // championship settlement could not select a unique team.
   const existing=await findTagPair(tx,input.worldId,ids);
   if(existing?.status==="ACTIVE")throw new Error("This pairing already has an active World tag team");
   const teamId=existing?.team_id??"tag-"+randomUUID();
   const canName=!existing?.naming_promotion_id||existing.naming_promotion_id===input.promotionId;
   const teamName=existing&&!canName?existing.name:name;
   if(existing){
    await restoreTagPair(tx,input.worldId,teamId,teamName,input.promotionId);
   }else{
    await tx.query(`INSERT INTO ppw_tag_teams(world_id,team_id,name,status,naming_promotion_id,formed_week_index)
     VALUES($1,$2,$3,'ACTIVE',$4,$5)`,[input.worldId,teamId,teamName,input.promotionId,auth.weekIndex]);
    await tx.query(`INSERT INTO ppw_tag_team_members(world_id,team_id,person_id)
     SELECT $1,$2,unnest($3::text[])`,[input.worldId,teamId,ids]);
   }
   await tx.query(`
    INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
    VALUES($1,$2,$3,$7,
      jsonb_build_object('teamId',$4::text,'promotionId',$5::text,
       'memberIds',$6::text[]))`,
    [input.worldId,auth.year,auth.week,teamId,input.promotionId,ids,
     existing?"TAG_TEAM_REFORMED":"TAG_TEAM_CREATED"]);
   return {teamId,name:teamName,personIds:ids};
  }
 });
}

export type DisbandTagTeam=Scope&{requestId:string;expectedRevision:number;teamId:string};
export async function disbandTagTeam(pool:TransactionPool,input:DisbandTagTeam){
 if(!id(input.teamId))throw new Error("Invalid tag team");
 return applyWorldCommand(pool,{
  ...input,commandType:"DISBAND_TAG_TEAM",requiresOpenWeek:true,
  async execute(tx){
   const auth=await scope(tx,input);
   const [team]=await tx.query<{members:string[]}>(`
    SELECT array_agg(m.person_id ORDER BY m.person_id) AS members
    FROM ppw_tag_teams t JOIN ppw_tag_team_members m USING(world_id,team_id)
    WHERE t.world_id=$1 AND t.team_id=$2 AND t.status='ACTIVE' AND t.naming_promotion_id=$3
     AND m.active AND EXISTS (
      SELECT 1 FROM ppw_contracts c JOIN ppw_people p USING(world_id,person_id)
      WHERE c.world_id=m.world_id AND c.person_id=m.person_id AND c.promotion_id=$3
       AND c.status='SIGNED' AND c.start_week_index<=$4 AND c.expires_week_index>=$4 AND p.status='ACTIVE'
     )
    HAVING count(*)=2`,[input.worldId,input.teamId,input.promotionId,auth.weekIndex]);
   if(!team)throw new Error("Only the controlling promotion can disband a team with both partners on its active roster.");
   const [protectedTeam]=await tx.query<{champion:boolean;tournament:boolean;submitted:boolean}>(`
    SELECT EXISTS (
     SELECT 1 FROM ppw_championship_reigns r JOIN ppw_championships c USING(world_id,promotion_id,championship_id)
     WHERE r.world_id=$1 AND r.team_id=$2 AND r.status='ACTIVE' AND c.status='ACTIVE'
    ) AS champion, EXISTS (
     SELECT 1 FROM ppw_tournaments t JOIN ppw_tournament_bouts b USING(world_id,promotion_id,tournament_id)
     WHERE t.world_id=$1 AND t.status='ACTIVE' AND b.resolved_week_index IS NULL AND $2 IN (b.team_a,b.team_b)
    ) AS tournament, EXISTS (
     SELECT 1 FROM ppw_booking_drafts d JOIN ppw_card_slots c ON c.world_id=d.world_id AND c.draft_id=d.draft_id
     WHERE d.world_id=$1 AND (d.year,d.week)>=($3,$4) AND d.status='SUBMITTED' AND c.kind='MATCH'
      AND NOT EXISTS (SELECT 1 FROM ppw_completed_shows done WHERE done.world_id=d.world_id AND done.show_id=d.draft_id)
      AND (c.payload->'sides' @> $5 OR c.payload->'teams' @> $5)
    ) AS submitted`,[input.worldId,input.teamId,auth.year,auth.week,
     JSON.stringify([{participants:team.members.map(personId=>({personId}))}])]);
   if(protectedTeam?.champion)throw new Error("Vacate the team's championship in Championships before disbanding.");
   if(protectedTeam?.tournament)throw new Error("This team has an active tournament commitment. Resolve it before disbanding.");
   if(protectedTeam?.submitted)throw new Error("This team is booked on a submitted card. Resolve the booking before disbanding.");
   await tx.query(`WITH retired AS (
    UPDATE ppw_tag_teams SET status='DISBANDED' WHERE world_id=$1 AND team_id=$2
   )
   UPDATE ppw_tag_team_members SET active=false WHERE world_id=$1 AND team_id=$2`,[input.worldId,input.teamId]);
   await tx.query(`INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
    VALUES($1,$2,$3,'TAG_TEAM_DISBANDED',jsonb_build_object('teamId',$4::text,'promotionId',$5::text))`,
    [input.worldId,auth.year,auth.week,input.teamId,input.promotionId]);
   return {teamId:input.teamId};
  }
 });
}

/** The original manually named/organic team is a portable World identity.
 * The first eligible promotion to name an unnamed organic pair receives
 * naming authority; another promotion cannot overwrite that name.
 */
export type NameTagTeam=Scope&{requestId:string;expectedRevision:number;
 teamId:string;name:string};
export async function nameTagTeam(pool:TransactionPool,input:NameTagTeam){
 const name=input.name?.trim();
 if(typeof name!=="string"||name.length<2||name.length>70||!id(input.teamId))
  throw new Error("Invalid team naming request");
 return applyWorldCommand(pool,{worldId:input.worldId,playerId:input.playerId,
  requestId:input.requestId,expectedRevision:input.expectedRevision,
  commandType:"NAME_TAG_TEAM",requiresOpenWeek:true,execute:async tx=>{
   const auth=await scope(tx,input);
   if(!auth.can_edit)throw new Error("Team naming closed for World Lock");
   const existing=await tx.query<{team_id:string;naming_promotion_id:string|null;
    person_ids:string[]}>([
    "SELECT t.team_id,t.naming_promotion_id,",
    "array_agg(m.person_id ORDER BY m.person_id) AS person_ids",
    "FROM ppw_tag_teams t JOIN ppw_tag_team_members m",
    "ON m.world_id=t.world_id AND m.team_id=t.team_id AND m.active",
    "WHERE t.world_id=$1 AND t.team_id=$2 AND t.status='ACTIVE'",
    "GROUP BY t.team_id,t.naming_promotion_id"
   ].join(" "),[input.worldId,input.teamId]);
   const team=existing[0];
   if(existing.length!==1||team.person_ids.length!==2||
    (team.naming_promotion_id!==null&&team.naming_promotion_id!==input.promotionId))
    throw new Error("Your promotion cannot rename this World tag team");
   const entitled=await tx.query<{person_id:string}>([
    "SELECT p.person_id FROM ppw_people p WHERE p.world_id=$1",
    "AND p.person_id=ANY($3::text[]) AND p.status='ACTIVE'",
    "AND EXISTS(SELECT 1 FROM ppw_contracts c WHERE c.world_id=p.world_id",
    "AND c.person_id=p.person_id AND c.promotion_id=$2 AND c.status='SIGNED'",
    "AND c.start_week_index<=$4 AND c.expires_week_index>=$4)"
   ].join(" "),[input.worldId,input.promotionId,team.person_ids,auth.weekIndex]);
   if(entitled.length!==2)
    throw new Error("Both partners must remain on your active roster");
   const changed=await tx.query<{team_id:string}>([
    "UPDATE ppw_tag_teams SET name=$3,naming_promotion_id=$4",
    "WHERE world_id=$1 AND team_id=$2 AND status='ACTIVE'",
    "AND (naming_promotion_id IS NULL OR naming_promotion_id=$4)",
    "RETURNING team_id"
   ].join(" "),[input.worldId,input.teamId,name,input.promotionId]);
   if(changed.length!==1)throw new Error("Tag team name was not saved");
   await tx.query(`INSERT INTO ppw_ledger_events(
    world_id,year,week,event_type,payload)
    VALUES($1,$2,$3,'TAG_TEAM_NAMED',
     jsonb_build_object('teamId',$4::text,'promotionId',$5::text,'name',$6::text))`,
    [input.worldId,auth.year,auth.week,input.teamId,input.promotionId,name]);
   return {teamId:input.teamId,name};
  }});
}

/** Trio identity is independent of a 2v2 tag team and a local faction.
 * The same three wrestlers may represent both, but neither grants a title
 * reign or any fabricated completed-match experience.
 */
export type CreateTrio=Scope&{requestId:string;expectedRevision:number;
 name:string;personIds:readonly string[]};
export async function createTrio(pool:TransactionPool,input:CreateTrio){
 const name=input.name?.trim();
 if(typeof name!=="string"||name.length<2||name.length>70)
  throw new Error("Trio name must contain 2–70 characters");
 if(!Array.isArray(input.personIds)||input.personIds.length!==3||
  !input.personIds.every(id)||new Set(input.personIds).size!==3)
  throw new Error("Choose three different wrestlers");
 const ids=[...input.personIds].sort();
 return applyWorldCommand(pool,{
  worldId:input.worldId,playerId:input.playerId,requestId:input.requestId,
  expectedRevision:input.expectedRevision,commandType:"CREATE_TRIO",
  requiresOpenWeek:true,execute:async tx=>{
   const auth=await scope(tx,input);
   if(!auth.can_edit)throw new Error("Trio creation closed for World Lock");
   const members=await tx.query<{person_id:string;booking_division:string|null}>([
    "SELECT p.person_id,p.booking_division FROM ppw_people p WHERE p.world_id=$1",
    "AND p.person_id=ANY($3::text[]) AND p.status='ACTIVE'",
    "AND EXISTS(SELECT 1 FROM ppw_contracts c WHERE c.world_id=p.world_id",
    "AND c.person_id=p.person_id AND c.promotion_id=$2 AND c.status='SIGNED'",
    "AND c.start_week_index<=$4 AND c.expires_week_index>=$4)"
   ].join(" "),[input.worldId,input.promotionId,ids,auth.weekIndex]);
   if(members.length!==3)throw new Error("All trio members must be on your active roster");
   if(!members[0]!.booking_division||members.some(m=>
    m.booking_division!==members[0]!.booking_division))
    throw new Error("Trio members must belong to the same division");
   const existing=await tx.query<{trio_id:string}>([
    "SELECT t.trio_id FROM ppw_trios t JOIN ppw_trio_members m",
    "ON m.world_id=t.world_id AND m.trio_id=t.trio_id AND m.active",
    "WHERE t.world_id=$1 AND t.status='ACTIVE' AND m.person_id=ANY($2::text[])",
    "GROUP BY t.trio_id HAVING count(*)=3 AND",
    "(SELECT count(*) FROM ppw_trio_members allm WHERE",
    "allm.world_id=$1 AND allm.trio_id=t.trio_id AND allm.active)=3 LIMIT 1"
   ].join(" "),[input.worldId,ids]);
   if(existing.length)throw new Error("This trio already has an active World identity");
   const trioId="trio-"+randomUUID();
   await tx.query(`INSERT INTO ppw_trios(
    world_id,trio_id,name,status,naming_promotion_id,formed_week_index)
    VALUES($1,$2,$3,'ACTIVE',$4,$5)`,
    [input.worldId,trioId,name,input.promotionId,auth.weekIndex]);
   const inserted=await tx.query<{person_id:string}>(`
    INSERT INTO ppw_trio_members(world_id,trio_id,person_id)
    SELECT $1,$2,unnest($3::text[]) RETURNING person_id`,
    [input.worldId,trioId,ids]);
   if(inserted.length!==3)throw new Error("Trio members not recorded");
   await tx.query(`
    INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
    VALUES($1,$2,$3,'TRIO_CREATED',
     jsonb_build_object('trioId',$4::text,'promotionId',$5::text,
      'memberIds',$6::text[]))`,
    [input.worldId,auth.year,auth.week,trioId,input.promotionId,ids]);
   return {trioId,name,personIds:ids};
  }
 });
}
