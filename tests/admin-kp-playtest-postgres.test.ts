import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {grantPlaytestKp,readPlaytestKp} from "../src/db/admin-kp-playtest.js";
import {applyKayfabeAction} from "../src/db/kayfabe-points.js";
const url=process.env.PPW_NEON_TEST_URL;
test("operator test credit grants precisely 50k once, atomically, and does not credit another manager",{
 skip:!url?"No disposable PostgreSQL":false
},async()=>{
 const unique=randomUUID(),worldId="kp-operator-"+unique,
  admin="operator-"+unique,guest="guest-"+unique,db=postgresPool(url!,3);
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"KP test credits",seed:73,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:"crown",name:"Crown Test",tier:"LOCAL"});
   await addPromotion(tx,worldId,{id:"other",name:"Other Test",tier:"LOCAL"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1),($2)",[admin,guest]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE'),($1,$3,'ACTIVE')",
    [worldId,admin,guest]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id) VALUES($1,$2,'crown'),($1,$3,'other')",
    [worldId,admin,guest]);
   await tx.query("INSERT INTO ppw_kp_wallets(player_id,balance,lifetime_earned) VALUES($1,100,100)",[admin]);
  });
  await assert.rejects(grantPlaytestKp(db.pool,worldId,"spoofed"),/active promotion/);
  assert.deepEqual(await readPlaytestKp(db.pool,worldId,admin),{balance:100,granted:false,target:50000});
  const both=await Promise.all([
   grantPlaytestKp(db.pool,worldId,admin),grantPlaytestKp(db.pool,worldId,admin)]);
  assert.deepEqual(both.map(x=>x.credited).sort((a,b)=>a-b),[0,49900]);
  assert.equal(both.filter(x=>x.alreadyGranted).length,1);
  assert.deepEqual(await readPlaytestKp(db.pool,worldId,admin),{balance:50000,granted:true,target:50000});
  assert.deepEqual(await readPlaytestKp(db.pool,worldId,guest),{balance:0,granted:false,target:50000});
  const paid=await applyKayfabeAction(db.pool,{worldId,playerId:admin,promotionId:"crown"},
   {kind:"BUY",sku:"BRAND_CHROME",requestId:"kp-operator-buy"});
  assert.equal("balance" in paid?paid.balance:null,49800);
  const retry=await grantPlaytestKp(db.pool,worldId,admin);
  assert.equal(retry.credited,0);
  assert.equal(retry.balance,49800,"second press never refills spent KP");
  const receipts=await withWorldTransaction(db.pool,tx=>tx.query<{
   previous_balance:string;amount:string}>(`
    SELECT previous_balance::text,amount::text FROM ppw_kp_playtest_grants
    WHERE world_id=$1 AND player_id=$2`,[worldId,admin]));
  assert.deepEqual(receipts,[{previous_balance:"100",amount:"49900"}]);
 }finally{await db.close();}
});

test("offline beta KP reset clears one account, retires receipts and keeps certified play eligible",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const connection=new URL(url!);
 assert.ok(["127.0.0.1","localhost","[::1]"].includes(connection.hostname));
 assert.match(connection.pathname,/^\/ppw_test(?:_[a-z0-9_]+)?$/);
 const id=randomUUID();
 const worldId="kp-reset-"+id,playerId="kp-owner-"+id,friendId="kp-friend-"+id;
 const db=postgresPool(url!,3);
 const {betaKpReset}=await import("../src/db/beta-kp-reset.js");
 const {claimKayfabeWeek,readKayfabeWorkspace,KP_CATALOGUE}=await import("../src/db/kayfabe-points.js");
 const {saveRightHandGuidance}=await import("../src/db/right-hand-guidance.js");
 const {readLegendsVault,markLegendRevealSeen}=await import("../src/db/legends-vault.js");
 const {readPlayerWorldOverview}=await import("../src/db/player-world-overview.js");
 const {readStaffWorkspace}=await import("../src/db/staff-workspace.js");
 const {readBusinessWorkspace}=await import("../src/db/business-workspace.js");
 const {saveOwnerDisplayName}=await import("../src/db/owner-identities.js");
 const {importOriginalGenesis,importFoundingGenesis}=await import("../src/db/import-original-genesis.js");
 const {originalGenesisFixture}=await import("./fixtures/original-genesis.js");
 const a={worldId,playerId,promotionId:"promotion-0"};
 const b={worldId,playerId:friendId,promotionId:"promotion-1"};
 const target={playerId,displayName:"Beta Owner",host:connection.host,database:connection.pathname.slice(1),resetId:randomUUID()};
 const query=(sql:string,args:unknown[]=[])=>withWorldTransaction(db.pool,tx=>tx.query(sql,args));
 try{
  await importOriginalGenesis(db.pool,originalGenesisFixture(worldId,72));
  await saveOwnerDisplayName(db.pool,playerId,target.displayName);
  await saveOwnerDisplayName(db.pool,friendId,"Beta Friend");
  await query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE'),($1,$3,'ACTIVE')",[worldId,playerId,friendId]);
  await query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id) VALUES($1,$2,'promotion-0'),($1,$3,'promotion-1')",[worldId,playerId,friendId]);
  const certify=async(week:number)=>{
   await query("INSERT INTO ppw_world_news_weeks(world_id,year,week) VALUES($1,1,$2)",[worldId,week]);
   await query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
    VALUES($1,'promotion-0','reset-show-'||$2::int,1,$2::int,'reset-resolution-'||$2::int,80,'{}',repeat(md5($2::text),2))`,[worldId,week]);
  };
  await certify(1);
  assert.equal((await claimKayfabeWeek(db.pool,a)).awarded,100);
  await query("UPDATE ppw_kp_week_grants SET credited_on=timezone('utc',now())::date-1 WHERE player_id=$1",[playerId]);
  await grantPlaytestKp(db.pool,worldId,playerId);
  await grantPlaytestKp(db.pool,worldId,friendId);
  const brand={kind:"BUY" as const,sku:"BRAND_CHROME" as const,requestId:"buy-brand"};
  for(const s of [a,b])await applyKayfabeAction(db.pool,s,brand);
  for(const kind of ["BADGE","RESULTS_SKIN","BROADCAST_PACKAGE","STAFF_OFFICE_THEME","EVENT_POSTER","SPECIAL_MOMENT"] as const){
   const item=KP_CATALOGUE.find(x=>x.kind===kind)!;
   await applyKayfabeAction(db.pool,a,{kind:"BUY",sku:item.sku,requestId:"buy-"+kind});
  }
  await query(`INSERT INTO ppw_show_series(world_id,promotion_id,series_id,name,role,event_type,cadence_weeks,anchor_week,importance)
   VALUES($1,'promotion-0','beta-event','Beta Spectacular','PREMIUM','MAJOR',8,3,60)`,[worldId]);
  await applyKayfabeAction(db.pool,a,{kind:"SET_SERIES_EVENT_POSTER",seriesId:"beta-event",sku:"POSTER_THUNDER_STRIKE",requestId:"set-poster"});
  await query(`INSERT INTO ppw_staff_employments(world_id,employment_id,staff_id,promotion_id,role,status,weekly_salary,
   start_week_index,term_weeks,expires_week_index,morale)
   VALUES($1,'beta-agent','staff-road-agent-001','promotion-0','ROAD_AGENT','ACTIVE',100,0,52,51,75)`,[worldId]);
  await applyKayfabeAction(db.pool,a,{kind:"RENAME_STAFF",staffId:"staff-road-agent-001",name:"Riley Agent",requestId:"alias"});
  await query("INSERT INTO ppw_legend_processed_weeks(world_id,year,week) VALUES($1,1,1)",[worldId]);
  await query(`INSERT INTO ppw_world_legend_unlocks(world_id,legend_id,year,week,metric,evidence_value,person_ids,ai_eligible_from_week_index)
   VALUES($1,'jerry-lynn',1,1,'TEST',1,ARRAY['public-legend'],1)`,[worldId]);
  await applyKayfabeAction(db.pool,a,{kind:"COLLECT_LEGEND",legendId:"jerry-lynn",requestId:"collect"});
  await query("INSERT INTO ppw_legend_reveals_seen(world_id,legend_id,player_id) VALUES($1,'jerry-lynn',$2)",[worldId,playerId]);
  const creation={kind:"CREATE_WRESTLER",name:"Beta Comet",division:"WOMEN",
   gimmickId:"UNDERDOG",alignment:"TWEENER",primaryStyle:"HIGH_FLYER",signatureMove:"Shooting Star Dive",
   finishingMove:"Comet Driver",requestId:"create"} as const;
  await applyKayfabeAction(db.pool,a,creation);
  await certify(2); // Unclaimed rehearsal publication must not pay after reset.
  const wallet=()=>readKayfabeWorkspace(db.pool,a);
  const purchased=await wallet();
  assert.ok(purchased.balance>0&&purchased.entitlements.length===7);
  assert.ok(purchased.activeBroadcastPackage&&purchased.activeStaffOfficeTheme&&purchased.activeEventPoster);
  assert.ok(purchased.premiumEventPosters.some(p=>p.style==="THUNDER_STRIKE"));
  const shared=()=>query(`SELECT jsonb_build_object(
   'people',(SELECT jsonb_agg(to_jsonb(p) ORDER BY person_id) FROM ppw_people p WHERE world_id=$1),
   'contracts',(SELECT jsonb_agg(to_jsonb(c) ORDER BY contract_id) FROM ppw_contracts c WHERE world_id=$1),
   'shows',(SELECT jsonb_agg(to_jsonb(s) ORDER BY show_id) FROM ppw_completed_shows s WHERE world_id=$1),
   'ledger',(SELECT jsonb_agg(to_jsonb(e) ORDER BY event_id) FROM ppw_ledger_events e WHERE world_id=$1),
   'legend',(SELECT jsonb_agg(to_jsonb(l) ORDER BY legend_id) FROM ppw_world_legend_unlocks l WHERE world_id=$1)
  ) AS value`,[worldId]);
  const friend=()=>query(`SELECT to_jsonb(w) AS wallet,to_jsonb(s) AS style,
   (SELECT jsonb_agg(to_jsonb(r) ORDER BY request_id) FROM ppw_kp_receipts r WHERE r.player_id=$1) AS receipts,
   (SELECT jsonb_agg(to_jsonb(e) ORDER BY sku) FROM ppw_kp_entitlements e WHERE e.player_id=$1) AS entitlements,
   to_jsonb(g) AS playtest
   FROM ppw_kp_wallets w JOIN ppw_kp_promotion_styles s USING(player_id)
   JOIN ppw_kp_playtest_grants g USING(player_id) WHERE w.player_id=$1`,[friendId]);
  await saveRightHandGuidance(db.pool,worldId,playerId,a.promotionId,{topic:"preparation",decision:"dismissed"});
  await saveRightHandGuidance(db.pool,worldId,playerId,a.promotionId,{enabled:false});
  await applyKayfabeAction(db.pool,b,{kind:"COLLECT_LEGEND",legendId:"jerry-lynn",requestId:"friend-collect"});
  const friendVaultBefore=await readLegendsVault(db.pool,b);
  const sharedBefore=await shared(),friendBefore=await friend();
  await assert.rejects(betaKpReset(db.pool,{...target,displayName:"Wrong Owner"}),/identity/);
  const dry=await betaKpReset(db.pool,target);
  assert.equal(dry.status,"DRY_RUN");
  if(dry.status!=="DRY_RUN")throw Error("Expected a dry run");
  assert.deepEqual(await wallet(),purchased);
  await assert.rejects(betaKpReset(db.pool,target,{digest:"0".repeat(64),backup:async()=>{}}),/confirmation/);
  await assert.rejects(betaKpReset(db.pool,target,{digest:dry.digest,backup:async()=>{throw Error("Backup unavailable");}}),/Backup unavailable/);
  assert.deepEqual(await wallet(),purchased);
  // Induce a write failure after the backup and scoped deletes.
  await query(`ALTER TABLE ppw_kp_account_resets ADD CONSTRAINT kp_reset_test_failure CHECK (player_id <> '${playerId}')`);
  try{
   await assert.rejects(betaKpReset(db.pool,target,{digest:dry.digest,backup:async()=>{}}),/kp_reset_test_failure/);
   assert.deepEqual(await wallet(),purchased);
  }finally{await query("ALTER TABLE ppw_kp_account_resets DROP CONSTRAINT kp_reset_test_failure");}
  let backup:unknown;
  const applied=await betaKpReset(db.pool,target,{digest:dry.digest,backup:async data=>{backup=data;}});
  assert.equal(applied.status,"APPLIED");
  assert.ok(backup);
  const fresh=await wallet();
  assert.deepEqual([fresh.balance,fresh.lifetimeEarned,fresh.lifetimeSpent],[0,0,0]);
  assert.deepEqual(fresh.entitlements,[]);
  assert.deepEqual([fresh.activeBrand,fresh.activeBadge,fresh.activeResultsSkin,fresh.activeEventPoster,
   fresh.activeStaffOfficeTheme,fresh.activeBroadcastPackage],[null,null,null,null,null,null]);
  assert.ok(fresh.premiumEventPosters.every(p=>p.style===null));
  assert.ok(fresh.staff.every(s=>s.alias===null));
  assert.equal(fresh.claim?.eligible,false);
  assert.equal(fresh.createdTalent[0]?.name,"Beta Comet");
  const vault=await readLegendsVault(db.pool,a);
  assert.ok(vault.entries.every(entry=>!entry.collected));
  assert.ok(vault.entries.some(entry=>entry.id==="jerry-lynn"&&entry.unlocked&&entry.revealSeen));
  assert.equal((await readPlayerWorldOverview(db.pool,worldId,playerId))!.promotion!.broadcastPackageStyle,null);
  assert.equal((await readBusinessWorkspace(db.pool,a)).kpBrandStyle,null);
  assert.notEqual((await readStaffWorkspace(db.pool,a)).employees.find(e=>e.staffId==="staff-road-agent-001")?.name,"Riley Agent");
  assert.deepEqual(await shared(),sharedBefore);
  assert.deepEqual(await friend(),friendBefore);
  assert.equal((await grantPlaytestKp(db.pool,worldId,playerId)).credited,0);
  assert.equal((await claimKayfabeWeek(db.pool,a)).awarded,0);
  await assert.rejects(applyKayfabeAction(db.pool,a,brand),/retired/);
  await assert.rejects(applyKayfabeAction(db.pool,a,creation),/retired/);
  assert.deepEqual(await readLegendsVault(db.pool,b),friendVaultBefore);
  const freshWorld="fresh-beta-"+id;
  const sourceFile=process.env.PPW_MPR11_GENESIS;
  const source=sourceFile?JSON.parse((await import("node:fs")).readFileSync(sourceFile,"utf8")):originalGenesisFixture(freshWorld,72);
  const seats=sourceFile?["promotion-009","promotion-010"] as const:[a.promotionId,b.promotionId] as const;
  if(sourceFile)await importFoundingGenesis(db.pool,source,seats,"CREATE_FRESH_FOUNDING_WORLD",freshWorld);
  else await importOriginalGenesis(db.pool,source);
  await query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE'),($1,$3,'ACTIVE')",
   [freshWorld,playerId,friendId]);
  const {submitPromotionClaim}=await import("../src/db/promotion-commands.js");
  for(const [index,account] of [playerId,friendId].entries()){
   const [state]=await query("SELECT revision FROM ppw_worlds WHERE world_id=$1",[freshWorld]);
   const claimed=await submitPromotionClaim(db.pool,{worldId:freshWorld,promotionId:seats[index]!,playerId:account,
    expectedRevision:Number(state!.revision),requestId:randomUUID()});
   assert.equal(claimed.status,"APPLIED");
  }
  const freshOwner={worldId:freshWorld,playerId,promotionId:seats[0]};
  const freshOverview=await readPlayerWorldOverview(db.pool,freshWorld,playerId);
  assert.deepEqual(freshOverview?.rightHandGuidance,{enabled:false});
  assert.deepEqual((await readPlayerWorldOverview(db.pool,worldId,playerId))?.rightHandGuidance,
   {enabled:false,seen:{preparation:"dismissed"}});
  assert.equal(freshOverview?.world.week,1);
  if(sourceFile)assert.equal(freshOverview?.world.preparationWeek,1);
  const freshVault=await readLegendsVault(db.pool,freshOwner);
  assert.ok(freshVault.entries.every(e=>!e.unlocked&&!e.collected&&!e.cardAsset&&!e.revealSeen&&!e.collectibleReady));
  if(sourceFile)assert.ok(freshVault.entries.every(e=>e.name===null&&e.id.startsWith("mystery-")));
  const ownedFriend=await readLegendsVault(db.pool,{worldId:freshWorld,playerId:friendId,promotionId:seats[1]});
  assert.ok(ownedFriend.entries.some(e=>e.id==="jerry-lynn"&&e.collected&&e.cardAsset&&!e.unlocked));
  await assert.rejects(markLegendRevealSeen(db.pool,freshOwner,"jerry-lynn"),/not unlocked/);
  await assert.rejects(applyKayfabeAction(db.pool,freshOwner,{kind:"COLLECT_LEGEND",legendId:"jerry-lynn",
   requestId:"new-world-purchase"}),/Legend must enter your World/);
  assert.equal((await claimKayfabeWeek(db.pool,freshOwner)).awarded,0);
  assert.equal((await grantPlaytestKp(db.pool,freshWorld,playerId)).credited,0);
  await certify(3);
  assert.equal((await claimKayfabeWeek(db.pool,a)).awarded,100);
  assert.equal((await claimKayfabeWeek(db.pool,a)).awarded,0);
  assert.equal((await betaKpReset(db.pool,target,{digest:dry.digest,backup:async()=>{throw Error("Replay wrote a backup");}})).status,"REPLAYED");
  assert.equal((await wallet()).balance,100);
  assert.deepEqual(await friend(),friendBefore);
 }finally{await db.close();}
});
