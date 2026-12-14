import {test} from "node:test";
import {strict as assert} from "node:assert";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {changeSharedSupershow,prepareSharedSupershow,readSharedSupershow} from "../src/db/shared-supershow.js";
import {advanceTalentPactAtLock,changeTalentPact,readTalentSharing} from "../src/db/talent-sharing.js";
import {inspectWeekConflicts} from "../src/db/week-conflicts.js";
import {seedMilestone8World,managerId,promotionId,rivalManagerId,rivalPromotionId}
 from "./fixtures/milestone8-local-world.js";

const url=process.env.PPW_NEON_TEST_URL;
test("Forbidden Door optional event yields to injury, expiry, cash, conflicts and revoked management",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const db=postgresPool(url!,4),worldId="m15-preflight-"+randomUUID();
 const crown={worldId,promotionId,playerId:managerId};
 const atlas={worldId,promotionId:rivalPromotionId,playerId:rivalManagerId};
 try{
  await seedMilestone8World(db.pool,worldId,{companies:2,secondManager:true,commercial:true});
  const revision=()=>withWorldTransaction(db.pool,async tx=>Number((await tx.query<{revision:string}>(
   "SELECT revision FROM ppw_worlds WHERE world_id=$1",[worldId]))[0]!.revision));
  async function change(owner:typeof crown,action:Record<string,unknown>){
   const result=await changeSharedSupershow(db.pool,{...owner,action,expectedRevision:await revision(),requestId:randomUUID()});
   assert.equal(result.status,"APPLIED");
   return result.result;
  }
  const terms={kind:"PROPOSE",name:"Boundary City",year:1,week:1,day:7,venueId:"arena-0",
   budget:65000,ticketStrategy:"STANDARD"};
  await assert.rejects(change({...atlas,playerId:managerId},terms),/active human promotion/);
  await assert.rejects(change(crown,{...terms,budget:1}),/budget/);
  const {showId}=await change(crown,terms);
  const keys={showId,termsVersion:1};
  await change(atlas,{...keys,kind:"APPROVE_TERMS"});
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_contracts SET creative_control='FULL_APPROVAL' WHERE world_id=$1 AND person_id='talent-1-2'",[worldId]);
   await tx.query(`UPDATE ppw_people SET morale=95,fatigue=0,contract_priorities='{"money":25,"role":10,"prestige":10,"schedule":10,"loyalty":40,"exposure":5}' WHERE world_id=$1 AND person_id='talent-1-2'`,[worldId]);
  });
  const match=(a:string,b:string)=>({
   participants:[{personId:a},{personId:b}],scriptedWinnerSide:"B",plannedFinish:"CLEAN_PIN",
  });
  await assert.rejects(change(crown,{...keys,kind:"SCRIPT",cardVersion:1,allocation:1,share:true,
   match:{...match("alex-shelley","talent-1-2"),directive:"HEAT_SEEKING"}}),/compatible scripted finish/);
  await change(crown,{...keys,kind:"SCRIPT",cardVersion:1,allocation:1,share:true,
   match:match("alex-shelley","talent-1-2")});
  await withWorldTransaction(db.pool,async tx=>{
   assert.deepEqual(await tx.query("SELECT decision FROM ppw_shared_creative_consents WHERE world_id=$1 AND show_id=$2",[worldId,showId]),[{decision:"APPROVED"}]);
   await tx.query("UPDATE ppw_people SET morale=0,fatigue=100 WHERE world_id=$1 AND person_id='talent-1-2'",[worldId]);
  });
  await change(atlas,{...keys,kind:"SCRIPT",cardVersion:2,allocation:1,share:true,
   match:match("talent-1-3","talent-1-4")});
  const original=match("alex-shelley","talent-1-2");
  const changed={...original,plannedLengthMinutes:21};
  await change(crown,{...keys,kind:"SCRIPT",cardVersion:3,allocation:1,share:true,match:changed});
  await change(atlas,{...keys,kind:"APPROVE_SLOT",cardVersion:4,slotId:"A1"});
  await change(crown,{...keys,kind:"APPROVE_SLOT",cardVersion:4,slotId:"B1"});
  await assert.rejects(change(crown,{...keys,kind:"CONFIRM",cardVersion:4}),/refusal requires a different script/);
  await withWorldTransaction(db.pool,async tx=>{
   assert.deepEqual(await tx.query("SELECT decision FROM ppw_shared_creative_consents WHERE world_id=$1 AND show_id=$2 ORDER BY decision",[worldId,showId]),[{decision:"APPROVED"},{decision:"DECLINED"}]);
   await tx.query("UPDATE ppw_people SET morale=95,fatigue=0 WHERE world_id=$1 AND person_id='talent-1-2'",[worldId]);
  });
  // Re-sharing a declined script is not a new roll, even with improved morale.
  await change(crown,{...keys,kind:"SCRIPT",cardVersion:4,allocation:1,share:true,match:changed});
  await change(atlas,{...keys,kind:"APPROVE_SLOT",cardVersion:5,slotId:"A1"});
  await assert.rejects(change(crown,{...keys,kind:"CONFIRM",cardVersion:5}),/refusal requires a different script/);
  await withWorldTransaction(db.pool,tx=>tx.query("UPDATE ppw_people SET morale=0,fatigue=100 WHERE world_id=$1 AND person_id='talent-1-2'",[worldId]));
  // Restoring the exact approved script preserves the original agreement.
  await change(crown,{...keys,kind:"SCRIPT",cardVersion:5,allocation:1,share:true,match:original});
  await change(atlas,{...keys,kind:"APPROVE_SLOT",cardVersion:6,slotId:"A1"});
  await change(crown,{...keys,kind:"CONFIRM",cardVersion:6});
  await change(atlas,{...keys,kind:"CONFIRM",cardVersion:6});
  const joint=await readSharedSupershow(db.pool,crown);
  assert.equal(joint.event?.confirmedYou,true);
  assert.equal(joint.event?.confirmedPartner,true);
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_worlds SET phase='RESOLVING' WHERE world_id=$1",[worldId]);
   const ordinary=[[promotionId,"tv-1","will-ospreay","samoa-joe"],
    [rivalPromotionId,"atlas-1","talent-1-0","talent-1-1"]];
   for(const [promotion,show,first,second] of ordinary){
    await tx.query("UPDATE ppw_booking_drafts SET status='SUBMITTED' WHERE world_id=$1 AND promotion_id=$2 AND draft_id=$3",
     [worldId,promotion,show]);
    const people=[first!,second!].map(personId=>({personId,contractId:"deal-"+personId}));
    await tx.query(`
     INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
     VALUES($1,$2,'ordinary',0,'MATCH',$3::jsonb)`,[worldId,show,JSON.stringify({participants:people})]);
   }
   const normal=await inspectWeekConflicts(tx,worldId);
   assert.equal(normal.provisionalClear,true);
   await tx.query("SAVEPOINT successful_admission",[]);
   await tx.query(`INSERT INTO ppw_account_suspensions(world_id,player_id,suspended_generation,reserved_promotion_id)
    VALUES($1,$2,0,$3)`,[worldId,rivalManagerId,rivalPromotionId]);
   const admitted=await prepareSharedSupershow(tx,worldId,normal);
   assert.equal(admitted.provisionalClear,true);
   assert.deepEqual(await tx.query("SELECT status FROM ppw_shared_supershows WHERE world_id=$1 AND show_id=$2",[worldId,showId]),[{status:"SUBMITTED"}]);
   assert.deepEqual(await tx.query("SELECT decision FROM ppw_match_creative_consents WHERE world_id=$1 AND show_id=$2",[worldId,showId]),[{decision:"APPROVED"}]);
   await tx.query("ROLLBACK TO SAVEPOINT successful_admission",[]);
   await tx.query("RELEASE SAVEPOINT successful_admission",[]);
   await tx.query("SAVEPOINT legacy_budget",[]);
   await tx.query(`UPDATE ppw_shared_supershows SET capacity_production_budget=false,budget=45000
    WHERE world_id=$1 AND show_id=$2`,[worldId,showId]);
   assert.equal((await prepareSharedSupershow(tx,worldId,normal)).provisionalClear,true);
   assert.deepEqual(await tx.query(`SELECT status,capacity_production_budget FROM ppw_booking_drafts
    WHERE world_id=$1 AND draft_id=$2`,[worldId,showId]),[{status:"SUBMITTED",capacity_production_budget:false}]);
   await tx.query("ROLLBACK TO SAVEPOINT legacy_budget",[]);
   await tx.query("RELEASE SAVEPOINT legacy_budget",[]);

   const adverse=[
    ["UPDATE ppw_promotions SET cash=0 WHERE world_id=$1","UNAFFORDABLE"],
    ["UPDATE ppw_people SET status='INJURED' WHERE world_id=$1 AND person_id='talent-1-2'","TALENT_OR_TITLE_UNAVAILABLE"],
    ["UPDATE ppw_people SET status='RETIRED' WHERE world_id=$1 AND person_id='talent-1-2'","TALENT_OR_TITLE_UNAVAILABLE"],
    ["UPDATE ppw_contracts SET status='EXPIRED' WHERE world_id=$1 AND person_id='talent-1-2'","TALENT_OR_TITLE_UNAVAILABLE"],
    ["UPDATE ppw_memberships SET status='INACTIVE' WHERE world_id=$1 AND player_id='m8-rival'","MISSING_FINAL_CONSENT"],
    ["UPDATE ppw_people SET weekly_service_capacity=1 WHERE world_id=$1 AND person_id='alex-shelley'; " +
     "UPDATE ppw_card_slots SET payload=jsonb_set(payload,'{participants,0}',jsonb_build_object('personId','alex-shelley','contractId','deal-alex-shelley')) "+
     "WHERE world_id=$1 AND draft_id='tv-1'","RESOURCE_OR_WRESTLER_CONFLICT"]
   ] as const;
   for(const [scenario,reason] of adverse){
    await tx.query("SAVEPOINT scenario",[]);
    if(reason==="MISSING_FINAL_CONSENT")
     await tx.query("UPDATE ppw_memberships SET status='INACTIVE' WHERE world_id=$1 AND player_id=$2",[worldId,rivalManagerId]);
    else for(const sql of scenario.split("; "))await tx.query(sql,[worldId]);
    const report=await prepareSharedSupershow(tx,worldId,normal);
    assert.equal(report.provisionalClear,true,reason);
    assert.deepEqual(await tx.query(`SELECT status,cancellation_reason FROM ppw_shared_supershows
     WHERE world_id=$1 AND show_id=$2`,[worldId,showId]),[{status:"CANCELLED",cancellation_reason:reason}]);
    assert.equal((await tx.query(`SELECT 1 FROM ppw_show_resolutions WHERE world_id=$1 AND show_id=$2`,
     [worldId,showId])).length,0);
    await tx.query("ROLLBACK TO SAVEPOINT scenario",[]);
    await tx.query("RELEASE SAVEPOINT scenario",[]);
   }
  });
 }finally{await db.close();}
});

test("Forbidden Door pact has a single immutable offer, protects fees and requires mutual cancellation",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const db=postgresPool(url!,4),worldId="m15-pact-"+randomUUID();
 const a={worldId,promotionId,playerId:managerId},b={worldId,promotionId:rivalPromotionId,playerId:rivalManagerId};
 try{
  await seedMilestone8World(db.pool,worldId,{companies:3,secondManager:true,commercial:true});
  async function act(owner:typeof a,action:Record<string,unknown>){
   const clock=await readTalentSharing(db.pool,owner);
   const result=await changeTalentPact(db.pool,{...owner,action,expectedRevision:clock.revision,requestId:randomUUID()});
   assert.equal(result.status,"APPLIED");
   return result.result;
  }
  const offer={lender:b.promotionId,personId:"talent-1-2",dates:4,fee:1000};
  await assert.rejects(act(a,{kind:"PROPOSE",weeks:8,terms:[{...offer,lender:"rival-2"}]}),/two human/);
  await assert.rejects(act(a,{kind:"PROPOSE",weeks:8,terms:[{...offer,fee:1000000}]}),/eligible dates/);
  const proposed=await act(a,{kind:"PROPOSE",weeks:8,terms:[offer]});
  const pactKeys={pactId:proposed.id,version:proposed.version};
  await assert.rejects(act(a,{kind:"PROPOSE",weeks:8,terms:[offer]}),/pending proposal/);
  await act(b,{...pactKeys,kind:"APPROVE"});
  const third={worldId,promotionId:"rival-2",playerId:worldId+"-third"};
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[third.playerId]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",
    [worldId,third.playerId]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id) VALUES($1,$2,$3)",
    [worldId,third.playerId,third.promotionId]);
  });
  assert.equal((await readTalentSharing(db.pool,b)).pact?.status,"AGREED");
  assert.equal((await readTalentSharing(db.pool,third)).pact,null);
  await assert.rejects(act(third,{...pactKeys,kind:"CANCEL"}),/active human partner/);
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("SAVEPOINT lock_with_three",[]);
   await advanceTalentPactAtLock(tx,worldId,0);
   assert.equal((await tx.query<{status:string}>("SELECT status FROM ppw_talent_pacts WHERE world_id=$1",[worldId]))[0]?.status,"ACTIVE");
   await tx.query("ROLLBACK TO SAVEPOINT lock_with_three",[]);
   await tx.query("RELEASE SAVEPOINT lock_with_three",[]);
  });
  await act(a,{...pactKeys,kind:"CANCEL"});
  assert.equal((await readTalentSharing(db.pool,b)).pact?.cancellation,"PARTNER");
  await assert.rejects(act(b,{...pactKeys,kind:"KEEP"}),/your own/);
  await act(b,{...pactKeys,kind:"CANCEL"});
  assert.equal((await readTalentSharing(db.pool,a)).pact?.cancellation,"AGREED");
 }finally{await db.close();}
});

test("Strategic media accepts published rival PPV evidence and exposes failed kayfabe misdirection",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const db=postgresPool(url!,4),worldId="m15-media-"+randomUUID();
 const a={worldId,promotionId,playerId:managerId},b={worldId,promotionId:rivalPromotionId,playerId:rivalManagerId};
 const {submitMediaPlay,readStrategicMedia,resolveStrategicMedia}=await import("../src/db/strategic-media.js");
 try{
  await seedMilestone8World(db.pool,worldId,{companies:2,secondManager:true,commercial:true});
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_worlds SET week=2 WHERE world_id=$1",[worldId]);
   await tx.query("UPDATE ppw_booking_drafts SET week=1,status='SUBMITTED' WHERE world_id=$1 AND draft_id='the-lottery'",[worldId]);
   await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,
    resolution_id,crowd_response,receipt_json,receipt_digest)
    VALUES($1,$2,'the-lottery',1,1,'test-only',40,'{}',repeat('a',64))`,[worldId,promotionId]);
   await tx.query(`INSERT INTO ppw_show_economics(world_id,show_id,promotion_id,year,week,
    attendance,expected_demand,gate_revenue,venue_cost,production_cost,travel_cost,
    appearance_fees,total_cost,net_result,incremental_cash,audience_format,average_match_rating,ppv_buys,ppv_revenue)
    VALUES($1,'the-lottery',$2,1,1,500,900,1700,1500,500,0,1000,3000,-1250,-250,'PPV',2.5,80,50)`,[worldId,promotionId]);
  });
  async function act(owner:typeof a,kind:string,evidenceShow?:string){
   const {revision}=await readStrategicMedia(db.pool,owner);
   return submitMediaPlay(db.pool,{...owner,requestId:randomUUID(),expectedRevision:revision,kind,evidenceShow});
  }
  await assert.rejects(act(b,"PUBLIC_RECORD","the-lottery"),/published rival/);
  await withWorldTransaction(db.pool,tx=>tx.query(
   "INSERT INTO ppw_world_news_weeks(world_id,year,week) VALUES($1,1,1)",[worldId]));
  await assert.rejects(act(a,"PUBLIC_RECORD","the-lottery"),/published rival/);
  assert.deepEqual((await readStrategicMedia(db.pool,b)).sources,
   [{showId:"the-lottery",label:"Crown Wrestling · The Lottery · 2.50 ★"}]);
  assert.equal((await act(b,"PUBLIC_RECORD","the-lottery")).status,"APPLIED");
  assert.equal((await act(a,"MISDIRECTION")).status,"APPLIED");
  await assert.rejects(act(a,"MISDIRECTION"),/already made/);
  await withWorldTransaction(db.pool,async tx=>{
   const stories=await resolveStrategicMedia(tx,worldId,1,2);
   assert.ok(stories.some(s=>s.desk==="DIRT"&&s.certainty==="SPECULATION"&&/A rumour is doing the rounds/.test(s.summary)));
   assert.ok(stories.some(s=>s.desk==="OFFICIAL"&&s.certainty==="CONFIRMED"&&/2.50 stars/.test(s.summary)));
   assert.deepEqual(await resolveStrategicMedia(tx,worldId,1,2),[]);
  });
  assert.equal((await readStrategicMedia(db.pool,a)).recent[0]?.outcome,"EXPOSED");
  assert.equal((await readStrategicMedia(db.pool,a)).recent[0]?.demandEffect,-1);
  assert.equal((await readStrategicMedia(db.pool,b)).recent[0]?.outcome,"SUBSTANTIATED");
  assert.equal((await readStrategicMedia(db.pool,b)).recent[0]?.demandEffect,1);
  assert.deepEqual((await readStrategicMedia(db.pool,b)).sources,[]);
 }finally{await db.close();}
});

test("Television promotions protect the mystery, reconcile the selected show and preserve independent demand",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const db=postgresPool(url!,4),worldId="pc3-television-"+randomUUID();
 const a={worldId,promotionId,playerId:managerId},b={worldId,promotionId:rivalPromotionId,playerId:rivalManagerId};
 const {submitMediaPlay,readStrategicMedia,resolveStrategicMedia,televisionGambitForDraftSql,mediaDemandEffectSql}
  =await import("../src/db/strategic-media.js");
 try{
  await seedMilestone8World(db.pool,worldId,{companies:2,secondManager:true,commercial:true});
  async function play(owner:typeof a,kind:string,targetShow:string,personA?:string){
   const {revision}=await readStrategicMedia(db.pool,owner);
   return submitMediaPlay(db.pool,{...owner,requestId:randomUUID(),expectedRevision:revision,kind,targetShow,personA});
  }
  assert.deepEqual((await readStrategicMedia(db.pool,a)).upcomingTv.map(s=>s.id),["tv-2"]);
  await assert.rejects(play(a,"TV_TITLE","atlas-2"),/funded television date/);
  await assert.rejects(play(a,"MYSTERY_DEBUT","tv-2","talent-1-0"),/eligible signed wrestlers/);
  assert.equal((await play(a,"MYSTERY_DEBUT","tv-2","alex-shelley")).status,"APPLIED");
  assert.equal((await play(b,"TV_TITLE","atlas-2")).status,"APPLIED");
  await withWorldTransaction(db.pool,async tx=>{
   const teaser=await resolveStrategicMedia(tx,worldId,1,1);
   assert.ok(teaser.some(s=>s.title==="Crown Wrestling teases a mystery debut"&&s.key.endsWith("tv-slot-3-20")));
   assert.ok(teaser.some(s=>s.title==="Atlas Wrestling promises a championship main event"));
   assert.doesNotMatch(JSON.stringify(teaser),/Alex Shelley|tv-2|alex-shelley/);
   await tx.query("UPDATE ppw_worlds SET week=2 WHERE world_id=$1",[worldId]);
   await tx.query("UPDATE ppw_booking_drafts SET status='SUBMITTED' WHERE world_id=$1 AND draft_id='tv-2'",[worldId]);
   await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
    VALUES($1,'tv-2','debut',0,'SEGMENT','{"actorIds":["alex-shelley"]}')`,[worldId]);
   await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,
    resolution_id,crowd_response,receipt_json,receipt_digest)
    VALUES($1,$2,'tv-2',1,2,'pc3-media-cert',72,'{}',repeat('e',64))`,[worldId,promotionId]);
   await tx.query(`INSERT INTO ppw_completed_show_segments(world_id,show_id,slot_id,position,kind,authored_outcome,crowd_response)
    VALUES($1,'tv-2','debut',0,'DEBUT','HAPPENS',83)`,[worldId]);
   await tx.query(`INSERT INTO ppw_show_economics(world_id,show_id,promotion_id,year,week,
    attendance,expected_demand,gate_revenue,venue_cost,production_cost,travel_cost,
    appearance_fees,total_cost,net_result,incremental_cash,audience_format,tv_household_rating,estimated_viewers,
    tv_campaign_delivered,tv_campaign_rating_change)
    VALUES($1,'tv-2',$2,1,2,1000,1200,24000,8500,8200,0,1500,18200,5800,7300,'TV',.25,420000,true,.02)`,[worldId,promotionId]);
   assert.deepEqual(await tx.query(`SELECT draft_id,coalesce(campaign.production_cost,0) AS cost FROM ppw_booking_drafts d
    LEFT JOIN LATERAL (${televisionGambitForDraftSql("d")}) campaign ON true
    WHERE world_id=$1 AND draft_id IN ('tv-1','tv-2','the-lottery') ORDER BY draft_id`,[worldId]),
    [{draft_id:"the-lottery",cost:0},{draft_id:"tv-1",cost:0},{draft_id:"tv-2",cost:200}]);
   const verdict=await resolveStrategicMedia(tx,worldId,1,2);
   assert.ok(verdict.some(s=>s.showId==="tv-2"&&/Alex Shelley/.test(s.summary)));
   assert.ok(verdict.some(s=>s.title==="Atlas Wrestling misses its television promise"));
   assert.deepEqual(await resolveStrategicMedia(tx,worldId,1,2),[]);
   await tx.query(`INSERT INTO ppw_press_reactions(world_id,show_id,promotion_id,question_id,effect_week,demand_effect)
    VALUES($1,'tv-2',$2,'a',2,1),($1,'tv-2',$2,'b',2,1)`,[worldId,promotionId]);
   assert.deepEqual(await tx.query(`SELECT ${mediaDemandEffectSql("d")} AS effect FROM ppw_booking_drafts d
    WHERE world_id=$1 AND draft_id='tv-3'`,[worldId]),[{effect:2}]);
  });
  await assert.rejects(play(a,"TV_SHOWCASE","tv-3"),/Allow four weeks/);
  assert.deepEqual((await readStrategicMedia(db.pool,a)).recent[0],{kind:"MYSTERY_DEBUT",playedWeek:0,dueWeek:1,outcome:"DELIVERED",demandEffect:0,ratingChange:.02});
  assert.deepEqual((await readStrategicMedia(db.pool,b)).recent[0],{kind:"TV_TITLE",playedWeek:0,dueWeek:1,outcome:"MISSED",demandEffect:0,ratingChange:null});
 }finally{await db.close();}
});

test("An invited invasion grants only the two managers' exact television appearance",{skip:!url},async()=>{
 const db=postgresPool(url!,4),worldId="pc3-invasion-"+randomUUID();
 const crown={worldId,promotionId,playerId:managerId};
 const atlas={worldId,promotionId:rivalPromotionId,playerId:rivalManagerId};
 const {advanceTalentPactAtLock,guestRightExistsSql}=await import("../src/db/talent-sharing.js");
 try{
  await seedMilestone8World(db.pool,worldId,{companies:3,secondManager:true,commercial:true});
  const act=async(owner:typeof crown,action:Record<string,unknown>)=>changeTalentPact(db.pool,{
   ...owner,action,requestId:randomUUID(),expectedRevision:(await readTalentSharing(db.pool,owner)).revision});
  const terms=[{lender:rivalPromotionId,personId:"talent-1-2",dates:1,fee:750,invitedShowId:"tv-2"}];
  await assert.rejects(act(atlas,{kind:"PROPOSE",programme:"INVASION",terms,weeks:2}),/eligible dates/);
  const proposed=await act(crown,{kind:"PROPOSE",programme:"INVASION",terms,weeks:2});
  assert.equal(proposed.status,"APPLIED");
  if(proposed.status!=="APPLIED")throw Error("Expected an invasion proposal");
  const {id:pactId,version}=proposed.result;
  const right=async(showId:string,week:number,borrower=promotionId)=>withWorldTransaction(db.pool,async tx=>{
   const [row]=await tx.query<{allowed:boolean}>(`SELECT ${guestRightExistsSql("c","$2","$3","$4")} AS allowed
    FROM ppw_contracts c WHERE c.world_id=$1 AND c.contract_id='deal-talent-1-2'`,[worldId,borrower,week,showId]);
   return row!.allowed;
  });
  assert.equal(await right("tv-2",1),false);
  await assert.rejects(act(crown,{kind:"APPROVE",pactId,version}),/other manager/);
  assert.equal((await readTalentSharing(db.pool,atlas)).pact?.terms[0]?.invitedShowName,"Ascension");
  assert.equal((await act(atlas,{kind:"APPROVE",pactId,version})).status,"APPLIED");
  await withWorldTransaction(db.pool,tx=>advanceTalentPactAtLock(tx,worldId,0));
  assert.equal(await right("tv-2",1),true);
  assert.equal(await right("tv-3",2),false);
  assert.equal(await right("tv-2",1,"rival-2"),false);
  await withWorldTransaction(db.pool,tx=>advanceTalentPactAtLock(tx,worldId,3));
  assert.equal(await right("tv-2",1),false);
 }finally{await db.close();}
});

test("An excursion credits certified development and return momentum exactly once",{skip:!url},async()=>{
 const db=postgresPool(url!,4),worldId="pc3-excursion-"+randomUUID();
 const crown={worldId,promotionId,playerId:managerId};
 const atlas={worldId,promotionId:rivalPromotionId,playerId:rivalManagerId};
 const {advanceTalentPactAtLock,closeTalentPactAfterWeek,settleGuestAppearance}=await import("../src/db/talent-sharing.js");
 try{
  await seedMilestone8World(db.pool,worldId,{companies:2,secondManager:true,commercial:true});
  const propose=await changeTalentPact(db.pool,{...crown,requestId:randomUUID(),
   expectedRevision:(await readTalentSharing(db.pool,crown)).revision,
   action:{kind:"PROPOSE",programme:"EXCURSION",weeks:2,terms:[{lender:rivalPromotionId,personId:"talent-1-2",dates:2,fee:750}]}});
  assert.equal(propose.status,"APPLIED");
  if(propose.status!=="APPLIED")throw Error("Expected an excursion proposal");
  const {id:pactId,version}=propose.result;
  await changeTalentPact(db.pool,{...atlas,requestId:randomUUID(),expectedRevision:propose.revision,
   action:{kind:"APPROVE",pactId,version}});
  await withWorldTransaction(db.pool,async tx=>{
   await advanceTalentPactAtLock(tx,worldId,0);
   for(const week of [2,3]){
    const showId="tv-"+week;
    await settleGuestAppearance(tx,{worldId,promotionId,showId,year:1,week},
     {pact_id:pactId,version,lender:rivalPromotionId,loan_fee:750});
    await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,
     resolution_id,crowd_response,receipt_json,receipt_digest)
     VALUES($1,$2,$3,1,$4::integer,'excursion-cert-'||$4::integer,78,'{}',repeat('f',63)||$4::integer)`,[worldId,promotionId,showId,week]);
    await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
     VALUES($1,$2,'bout',0,'MATCH','{"participants":[{"personId":"talent-1-2"}]}')`,[worldId,showId]);
    await tx.query(`INSERT INTO ppw_completed_show_matches(world_id,show_id,match_id,position,crowd_response,actual_finish,actual_winner_side)
     VALUES($1,$2,'bout',0,78,'CLEAN_PIN','A')`,[worldId,showId]);
    await tx.query(`INSERT INTO ppw_completed_match_report_facts(world_id,show_id,match_id,rating_stars,execution_quality,chemistry_modifier,actual_minutes)
     VALUES($1,$2,'bout',3.5,78,0,14)`,[worldId,showId]);
   }
   await closeTalentPactAfterWeek(tx,worldId,2);
   await closeTalentPactAfterWeek(tx,worldId,2);
   assert.deepEqual(await tx.query(`SELECT match_craft,momentum FROM ppw_people WHERE world_id=$1 AND person_id='talent-1-2'`,[worldId]),
    [{match_craft:85.8,momentum:67}]);
   assert.deepEqual(await tx.query(`SELECT cash::int FROM ppw_promotions WHERE world_id=$1 ORDER BY cash`,[worldId]),
    [{cash:2398500},{cash:2401500}]);
   assert.deepEqual(await tx.query(`SELECT payload->>'certifiedDates' AS dates FROM ppw_ledger_events
    WHERE world_id=$1 AND event_type='TALENT_EXCURSION_RETURN'`,[worldId]),[{dates:"2"}]);
  });
 }finally{await db.close();}
});
