import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {readTagTeamWorkspace,createTagTeam,disbandTagTeam} from "../src/db/tag-team-workspace.js";
import {managerId,promotionId as crownId,rivalManagerId,rivalPromotionId,seedMilestone8World} from "./fixtures/milestone8-local-world.js";
import {dispatchCardRpc} from "../src/web/card-rpc.js";
const url=process.env.PPW_NEON_TEST_URL;
test("World-portable tag pairs form once, require signed talent and survive idempotent retry",{
 skip:!url?"No disposable PostgreSQL":false
},async()=>{
 const db=postgresPool(url!,3),id=randomUUID();
 const worldId="pairs-"+id,promotionId="company",playerId="owner-"+id;
 const personIds=["a","b","c"].map(x=>"person-"+x+"-"+id);
 const actor={worldId,promotionId,playerId};
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"Pairing World",seed:9,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:promotionId,name:"Promotion",tier:"LOCAL"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[playerId]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",
    [worldId,playerId]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id) VALUES($1,$2,$3)",
    [worldId,playerId,promotionId]);
   for(const [i,personId] of personIds.entries()){
    await tx.query("INSERT INTO ppw_people(world_id,person_id,name,booking_division) VALUES($1,$2,$3,'MEN')",
     [worldId,personId,"Person "+i]);
    if(i<2)await tx.query(`INSERT INTO ppw_contracts(
      world_id,contract_id,person_id,promotion_id,family,status,remaining_dates,expires_week_index)
      VALUES($1,$2,$3,$4,'EXCLUSIVE','SIGNED',NULL,52)`,
      [worldId,"contract-"+i,personId,promotionId]);
   }
  });
  const before=await readTagTeamWorkspace(db.pool,actor);
  assert.equal(before.worldRevision,0);
  assert.equal(before.roster.length,2);
  assert.deepEqual(before.teams,[]);
  const request={...actor,requestId:"new",expectedRevision:0,name:"The New Blood",
   personIds:personIds.slice(0,2)};
  await assert.rejects(createTagTeam(db.pool,{...request,personIds:[personIds[0]!,personIds[2]!]}),
   /active roster/);
  assert.equal((await readTagTeamWorkspace(db.pool,actor)).worldRevision,0);
  const added=await createTagTeam(db.pool,request);
  assert.equal(added.status,"APPLIED");
  if(added.status!=="APPLIED")throw Error("Team command unexpected result");
  assert.equal((await createTagTeam(db.pool,request)).status,"REPLAYED");
  // Chemistry is read from the canonical match-earned pair record, not
  // awarded just because the player clicked Form team.
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`INSERT INTO ppw_working_chemistry(
    world_id,person_a_id,person_b_id,context,compatibility,familiarity,matches_together)
    VALUES($1,$2,$3,'TAG',5,37,9)`,
    [worldId,personIds[0],personIds[1]]);
   await tx.query(`INSERT INTO ppw_championships(
    world_id,promotion_id,championship_id,name,division,status,prestige,current_reign_id)
    VALUES($1,$2,'owned-belt','World Tag Title','TAG','ACTIVE',60,'team-reign')`,
    [worldId,promotionId]);
   await tx.query(`INSERT INTO ppw_championship_reigns(
    world_id,promotion_id,championship_id,reign_id,
    holder_type,team_id,status,start_week_index,defenses)
    VALUES($1,$2,'owned-belt','team-reign','TEAM',$3,'ACTIVE',0,3)`,
    [worldId,promotionId,added.result.teamId]);
  });
  const view=await readTagTeamWorkspace(db.pool,actor);
  assert.equal(view.teams[0]?.matchesTogether,9);
  assert.equal(view.teams[0]?.familiarity,37);
  assert.equal(view.teams[0]?.experience,"ESTABLISHED");
  assert.deepEqual(view.teams[0]?.currentTitles.map(t=>t.name),["World Tag Title"]);
  assert.equal(view.teams[0]?.totalTitleDefenses,3);
  assert.equal(view.worldRevision,1);
  assert.deepEqual(view.teams.map(t=>t.name),["The New Blood"]);
  assert.deepEqual(view.teams[0]?.members.map(m=>m.personId).sort(),
   personIds.slice(0,2).sort());
  await assert.rejects(createTagTeam(db.pool,{...request,requestId:"duplicate",
   expectedRevision:1,name:"Another Alias"}),/already has an active/);
  await assert.rejects(readTagTeamWorkspace(db.pool,{...actor,playerId:"impostor"}),
   /access denied/);
  const rpc=await dispatchCardRpc({pool:db.pool,actor:{playerId}},"tagTeams",{
   worldId,promotionId,showId:"none",playerId:"impostor"});
  assert.equal((rpc as {teams:unknown[]}).teams.length,1);
  assert.equal((await readTagTeamWorkspace(db.pool,actor)).worldRevision,1);
  const renamed=await dispatchCardRpc({pool:db.pool,actor:{playerId}},
   "renameTagTeam",{worldId,promotionId,showId:"none",playerId:"impostor",
    teamId:added.result.teamId,name:"Renamed New Blood",
    requestId:"rename",expectedRevision:1});
  assert.equal((renamed as {status:string}).status,"APPLIED");
  assert.equal((await readTagTeamWorkspace(db.pool,actor)).teams[0]?.name,
   "Renamed New Blood");
  assert.equal((await readTagTeamWorkspace(db.pool,actor)).worldRevision,2);
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_ledger_events","ppw_command_receipts",
    "ppw_championship_reigns","ppw_championships","ppw_working_chemistry",
    "ppw_tag_team_members","ppw_tag_teams","ppw_contracts",
    "ppw_people","ppw_promotion_controls","ppw_memberships","ppw_promotions"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=$1",[playerId]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[worldId]);
  }).finally(()=>db.close());
 }
});

test("disband protects titles, submitted cards and other owners and re-forms the certified identity",{
 skip:!url?"No disposable PostgreSQL":false
},async()=>{
 const db=postgresPool(url!,3);
 const worldId="d1-tag-disband-"+randomUUID(),promotionId=crownId,playerId=managerId;
 const ids=["will-ospreay","samoa-joe"].sort();
 const actor={worldId,promotionId,playerId};
 const sql=(query:string,extra:unknown[]=[])=>withWorldTransaction(db.pool,tx=>tx.query(query,[worldId,...extra]));
 try{
  await seedMilestone8World(db.pool,worldId,{secondManager:true});
  const owner=await readTagTeamWorkspace(db.pool,actor);
  const created=await createTagTeam(db.pool,{...actor,requestId:"form",expectedRevision:owner.worldRevision,
   name:"Prime Time",personIds:ids});
  if(created.status!=="APPLIED")throw new Error("Fixture did not create a tag team");
  const {teamId}=created.result;
  const command={...actor,requestId:"retire",expectedRevision:created.revision,teamId};
  await assert.rejects(disbandTagTeam(db.pool,{...command,promotionId:rivalPromotionId,playerId:rivalManagerId}),/controlling promotion/);
  await assert.rejects(disbandTagTeam(db.pool,{...command,playerId:rivalManagerId}),/access denied/);
  await sql(`INSERT INTO ppw_championships
   (world_id,promotion_id,championship_id,name,division,status,prestige,current_reign_id)
   VALUES($1,$2,'d1-tag-belt','Premier Tag Team','TAG','ACTIVE',54,'tag-reign')`,[promotionId]);
  await sql(`INSERT INTO ppw_championship_reigns
   (world_id,promotion_id,championship_id,reign_id,holder_type,team_id,status,start_week_index)
   VALUES($1,$2,'d1-tag-belt','tag-reign','TEAM',$3,'ACTIVE',0)`,[promotionId,teamId]);
  await assert.rejects(disbandTagTeam(db.pool,command),/Vacate/);
  await sql("UPDATE ppw_championship_reigns SET status='ENDED',ended_week_index=0 WHERE world_id=$1 AND reign_id='tag-reign'");
  await sql("UPDATE ppw_championships SET current_reign_id=NULL WHERE world_id=$1 AND championship_id='d1-tag-belt'");
  await sql(`INSERT INTO ppw_tournaments(world_id,promotion_id,tournament_id,name,division,status,entrants_count,created_week_index,format)
   VALUES($1,$2,'tag-cup','Tag Cup','MEN','ACTIVE',4,0,'TAG_ELIMINATION')`,[promotionId]);
  await sql(`INSERT INTO ppw_tournament_bouts(world_id,promotion_id,tournament_id,bout_no,team_a)
   VALUES($1,$2,'tag-cup',1,$3)`,[promotionId,teamId]);
  await assert.rejects(disbandTagTeam(db.pool,command),/active tournament/);
  await sql("UPDATE ppw_tournaments SET status='CANCELLED' WHERE world_id=$1 AND tournament_id='tag-cup'");
  await sql("UPDATE ppw_booking_drafts SET status='SUBMITTED' WHERE world_id=$1 AND draft_id='tv-2'");
  await sql(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
   VALUES($1,'tv-2','contest',0,'MATCH',$2)`,[JSON.stringify({sides:[{participants:ids.map(personId=>({personId}))}]})]);
  await assert.rejects(disbandTagTeam(db.pool,command),/submitted card/);
  await sql("UPDATE ppw_booking_drafts SET status='DRAFT' WHERE world_id=$1 AND draft_id='tv-2'");
  await sql(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
   VALUES($1,$2,'tv-1',1,1,'d1-tag-receipt',76,'{}',repeat('a',64))`,[promotionId]);
  await sql(`INSERT INTO ppw_completed_show_matches(world_id,show_id,match_id,position,crowd_response,actual_finish,actual_winner_side)
   VALUES($1,'tv-1','archive-tag',0,76,'PIN','A')`);
  for(const personId of ids)await sql(`INSERT INTO ppw_tag_match_career_effects
   (world_id,show_id,match_id,person_id,actual_winner_side,performer_side,won,before_stats,after_stats)
   VALUES($1,'tv-1','archive-tag',$2,'A','A',true,'{}','{}')`,[personId]);
  const withHistory=await readTagTeamWorkspace(db.pool,actor);
  assert.equal(withHistory.teams.find(team=>team.teamId===teamId)?.matchesTogether,1);
  const disband=await dispatchCardRpc({pool:db.pool,actor:{playerId}},"disbandTagTeam",{
   worldId,promotionId,teamId,expectedRevision:command.expectedRevision,requestId:command.requestId});
  assert.equal((disband as {status:string}).status,"APPLIED");
  assert.equal((await disbandTagTeam(db.pool,command)).status,"REPLAYED");
  assert.equal((await readTagTeamWorkspace(db.pool,actor)).teams.some(team=>team.teamId===teamId),false);
  assert.deepEqual(await sql(`SELECT count(*)::integer AS signed FROM ppw_contracts
   WHERE world_id=$1 AND promotion_id=$2 AND person_id=ANY($3::text[]) AND status='SIGNED'`,[promotionId,ids]),[{signed:2}]);
  const restored=await createTagTeam(db.pool,{...actor,requestId:"re-form",expectedRevision:created.revision+1,
   name:"Prime Time Returns",personIds:ids});
  assert.equal(restored.status,"APPLIED");
  if(restored.status!=="APPLIED")throw new Error("Fixture did not re-form a tag team");
  assert.equal(restored.result.teamId,teamId);
  const [team]= (await readTagTeamWorkspace(db.pool,actor)).teams.filter(entry=>entry.teamId===teamId);
  assert.equal(team?.matchesTogether,1);
  assert.equal(team?.totalTitleReigns,1);
  assert.equal(team?.currentTitles.length,0);
  assert.equal(team?.name,"Prime Time Returns");
  assert.deepEqual(await sql("SELECT count(*)::integer AS events FROM ppw_ledger_events WHERE world_id=$1 AND event_type='TAG_TEAM_DISBANDED'"),[{events:1}]);
 }finally{await db.close();}
});
