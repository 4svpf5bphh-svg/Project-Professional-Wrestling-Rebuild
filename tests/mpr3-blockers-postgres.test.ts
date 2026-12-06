import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {handleCardHttp,type CardHttpDependencies} from "../src/web/card-http.js";
import {MeasuredQuerySession} from "../src/db/query-meter.js";
import type {TransactionPool} from "../src/db/transaction.js";

const url=process.env.PPW_NEON_TEST_URL;

function postCard(deps:CardHttpDependencies,payload:Record<string,unknown>){
 return handleCardHttp(new Request("https://ppw.example/api/card",{
  method:"POST",
  headers:{
   origin:"https://ppw.example",
   host:"ppw.example",
   "content-type":"application/json",
   "x-ppw-csrf":"csrf-token"
  },
  body:JSON.stringify(payload)
 }),deps);
}

test("MPR3 blocker 1: solo story with follow-up, eight chapters and simultaneous active rivalry supports all programme actions through /api/card",{
 skip:!url?"No disposable PostgreSQL":false
},async()=>{
 const db=postgresPool(url!,4),suffix=randomUUID();
 const worldId="mpr3-b1-"+suffix,promotionId="cwa-"+suffix;
 const ownerId="owner-"+suffix,outsiderId="outsider-"+suffix;
 const taker="taker-"+suffix,joe="joe-"+suffix,foil="foil-"+suffix;
 const showW40="show-w40-"+suffix,promoSlot="slot-solo-promo",matchSlot="slot-solo-match";
 const soloProgrammeId="prog-solo-"+suffix,rivalryProgrammeId="prog-rivalry-"+suffix;

 const deps=(playerId:string):CardHttpDependencies=>({
  expectedWorldId:worldId,
  authenticate:async()=>({context:{pool:db.pool,actor:{playerId}},csrfToken:"csrf-token"}),
  allowRequest:async()=>true
 });
 const call=async(playerId:string,method:string,extra:Record<string,unknown>={})=>{
  const response=await postCard(deps(playerId),{
   worldId,promotionId,showId:showW40,method,...extra
  });
  return {status:response.status,body:await response.json() as Record<string,unknown>};
 };

 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"MPR3 Blocker 1",seed:175,rulesetVersion:"test"});
   await tx.query("UPDATE ppw_worlds SET year=1,week=40 WHERE world_id=$1",[worldId]);
   await addPromotion(tx,worldId,{id:promotionId,name:"CWA",tier:"RISING"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1),($2)",[ownerId,outsiderId]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE'),($1,$3,'ACTIVE')",
    [worldId,ownerId,outsiderId]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id) VALUES($1,$2,$3)",
    [worldId,ownerId,promotionId]);
   await tx.query("INSERT INTO ppw_markets(world_id,market_id,name,audience_potential,wrestling_interest,spending_index) VALUES($1,'home','Home',70,75,100)",[worldId]);
   await tx.query("INSERT INTO ppw_venues(world_id,venue_id,name,market_id) VALUES($1,'arena','Arena','home')",[worldId]);
   for(const [personId,name,control] of [
    [taker,"The Undertaker","FULL_APPROVAL"],
    [joe,"Samoa Joe","NONE"],
    [foil,"Foil Wrestler","NONE"]
   ] as const){
    await tx.query("INSERT INTO ppw_people(world_id,person_id,name,booking_division,morale,fatigue,contract_priorities) VALUES($1,$2,$3,'MEN',88,8,$4::jsonb)",
     [worldId,personId,name,JSON.stringify({money:40,role:50,prestige:60,schedule:40,loyalty:85,exposure:50})]);
    await tx.query("INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,family,status,remaining_dates,start_week_index,expires_week_index,creative_control,role_expectation) VALUES($1,$2,$3,$4,'LIMITED_NON_EXCLUSIVE','SIGNED',20,0,60,$5,'MAIN_EVENT')",
     [worldId,"deal-"+personId,personId,promotionId,control]);
   }
   // Reproduce live facts: ACTIVE SOLO programme with 8 activities, custom creative intent,
   // and BUILD_ON_REACTION follow-up from week index 34, plus separate active RIVALRY with Joe (0 activities).
   await tx.query(`
    INSERT INTO ppw_programmes(world_id,promotion_id,programme_id,status,programme_format,
     heat,repetition,activity_count,match_count,segment_count,started_week_index,programme_key,creative_intent)
    VALUES
     ($1,$2,$3,'ACTIVE','SOLO',74,10,8,0,8,30,$4,$5::jsonb),
     ($1,$2,$6,'ACTIVE','RIVALRY',NULL,0,0,0,0,38,$7,NULL)
   `,[worldId,promotionId,soloProgrammeId,"SOLO:PERSON:"+taker,JSON.stringify({
    blueprintId:"CUSTOM",
    motivation:"A lone reckoning",
    audienceGoal:"Dread and anticipation",
    destination:"An unmissable final proclamation",
    followUp:{choice:"BUILD_ON_REACTION",sourceShowId:"show-w35",sourceSlotId:"beat-8",sourceWeekIndex:34}
   }),rivalryProgrammeId,"RIVALRY:PERSON:"+joe+"|PERSON:"+taker]);
   await tx.query(`
    INSERT INTO ppw_programme_side_refs(world_id,promotion_id,programme_id,side,position,ref_kind,ref_id)
    VALUES
     ($1,$2,$3,'A',0,'PERSON',$4),
     ($1,$2,$5,'A',0,'PERSON',$4),
     ($1,$2,$5,'B',0,'PERSON',$6)
   `,[worldId,promotionId,soloProgrammeId,taker,rivalryProgrammeId,joe]);
   await tx.query(`
    INSERT INTO ppw_programme_participants(world_id,promotion_id,programme_id,person_id,side)
    VALUES
     ($1,$2,$3,$4,'A'),
     ($1,$2,$5,$4,'A'),
     ($1,$2,$5,$6,'B')
   `,[worldId,promotionId,soloProgrammeId,taker,rivalryProgrammeId,joe]);
   for(let i=0;i<8;i++){
    const week=28+i;
    await tx.query(`
     INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
     VALUES($1,$2,$3,1,$4,$5,76,'{}'::jsonb,$6)
    `,[worldId,promotionId,"hist-"+i+"-"+suffix,week,"res-"+i+"-"+suffix,String(i).padStart(64,"a")]);
    await tx.query(`
     INSERT INTO ppw_programme_resolved_activities(world_id,promotion_id,programme_id,show_id,slot_id,kind,week_index,crowd_response,impact,signature)
     VALUES($1,$2,$3,$4,$5,'SEGMENT',$6,78,80,$7)
    `,[worldId,promotionId,soloProgrammeId,"hist-"+i+"-"+suffix,"beat-"+(i+1),week-1,"sig-"+i]);
   }
   await tx.query(`
    INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,venue_id,market_id,booking_class,show_name)
    VALUES($1,$2,$3,1,40,'DRAFT',4,'arena','home','REGULAR','CWA Live')
   `,[worldId,showW40,promotionId]);
  });

  // 1. Read programme workspace: both active programmes exist, and SOLO does not advertise invalid standing rivalry consent.
  const loaded=await call(ownerId,"programmes");
  assert.equal(loaded.status,200);
  const programmes=loaded.body.programmes as Array<{
   programmeId:string;programmeFormat:string;activityCount:number;
   eligibleCreativePeople:{personId:string}[];
   creativeIntent:{followUp?:{choice:string;sourceWeekIndex:number};motivation:string}|null;
  }>;
  const solo=programmes.find(p=>p.programmeId===soloProgrammeId)!;
  const rivalry=programmes.find(p=>p.programmeId===rivalryProgrammeId)!;
  assert.equal(solo.activityCount,8);
  assert.equal(solo.creativeIntent?.followUp?.choice,"BUILD_ON_REACTION");
  assert.equal(solo.creativeIntent?.followUp?.sourceWeekIndex,34);
  assert.deepEqual(solo.eligibleCreativePeople,[],"Solo programme must not offer two-sided standing rivalry consent");
  assert.equal(rivalry.activityCount,0);
  assert.equal(rivalry.eligibleCreativePeople.length,1,"Simultaneous rivalry retains standing consent eligibility");
  let rev=loaded.body.worldRevision as number;

  // 2. Edit creative direction on SOLO programme preserving BUILD_ON_REACTION follow-up.
  const editedIntent=await call(ownerId,"saveProgrammeCreativeIntent",{
   requestId:"intent-1-"+suffix,expectedRevision:rev,programmeId:soloProgrammeId,
   creativeIntent:{
    blueprintId:"CUSTOM",
    motivation:"Updated solo motivation",
    audienceGoal:"Respect",
    destination:"Final promo",
    followUp:{choice:"BUILD_ON_REACTION",sourceShowId:"show-w35",sourceSlotId:"beat-8",sourceWeekIndex:34}
   }
  });
  assert.equal(editedIntent.status,200);
  assert.equal(editedIntent.body.status,"APPLIED");
  rev=editedIntent.body.revision as number;

  // 3. Save a card with an angle AND a match explicitly linked to the SOLO story while simultaneous RIVALRY exists.
  const savedCard=await call(ownerId,"save",{
   requestId:"save-solo-"+suffix,expectedRevision:rev,
   matches:[{
    slotId:matchSlot,programmeId:soloProgrammeId,
    payload:{
     matchType:"SINGLES",family:"INDIVIDUAL",
     sides:[
      {sideId:"A",participants:[{personId:taker,contractId:"deal-"+taker}]},
      {sideId:"B",participants:[{personId:foil,contractId:"deal-"+foil}]}
     ],
     participants:[{personId:taker,contractId:"deal-"+taker},{personId:foil,contractId:"deal-"+foil}],
     scriptedWinnerSide:"A",plannedFinish:"CLEAN_PIN",intent:"COMPETITIVE",plannedLengthMinutes:14
    }
   }],
   segments:[{
    slotId:promoSlot,programmeId:soloProgrammeId,
    payload:{
     kind:"PROMO",actorIds:[taker],targetIds:[],outcome:"HAPPENS",
     participants:[{personId:taker,contractId:"deal-"+taker}],
     durationMinutes:6,
     scene:{location:"IN_RING",visual:"NONE",purpose:"REVEAL_MOTIVATION"},
     creativeBeat:{kind:"PROMO",purpose:"STATEMENT_OF_INTENT"}
    }
   }],
   runningOrder:[promoSlot,matchSlot]
  });
  assert.equal(savedCard.status,200);
  assert.equal(savedCard.body.status,"APPLIED");
  rev=savedCard.body.revision as number;

  // 4. Plan FINAL_CHAPTER on-screen finale on the SOLO story's promo angle through POST /api/card!
  const plannedFinale=await call(ownerId,"planProgrammeFinale",{
   requestId:"finale-solo-"+suffix,expectedRevision:rev,
   programmeId:soloProgrammeId,targetShowId:showW40,targetSlotId:promoSlot,
   payoff:"FINAL_CHAPTER"
  });
  assert.equal(plannedFinale.status,200,"FINAL_CHAPTER angle finale must be accepted through /api/card");
  assert.equal(plannedFinale.body.status,"APPLIED");
  rev=plannedFinale.body.revision as number;

  // 5. Clear planned finale, then also verify invalid payoff and unauthorised actor get safe rejection codes.
  const clearedFinale=await call(ownerId,"planProgrammeFinale",{
   requestId:"finale-clear-"+suffix,expectedRevision:rev,
   programmeId:soloProgrammeId,targetShowId:null,targetSlotId:null,payoff:null
  });
  assert.equal(clearedFinale.status,200);
  assert.equal(clearedFinale.body.status,"APPLIED");
  rev=clearedFinale.body.revision as number;

  const badPayoff=await call(ownerId,"planProgrammeFinale",{
   requestId:"finale-bad-"+suffix,expectedRevision:rev,
   programmeId:soloProgrammeId,targetShowId:showW40,targetSlotId:promoSlot,payoff:"BOGUS_ENDING"
  });
  assert.equal(badPayoff.status,400);
  assert.equal(badPayoff.body.code,"PROGRAMME_ACTION");

  const soloStanding=await call(ownerId,"standingProgrammeConsent",{
   requestId:"solo-standing-"+suffix,expectedRevision:rev,
   programmeId:soloProgrammeId,personId:taker,
   matchType:"SINGLES",permittedOutcome:"WIN_ONLY",termWeeks:3
  });
  assert.equal(soloStanding.status,400);
  assert.equal(soloStanding.body.code,"PROGRAMME_ACTION");

  const unauthorised=await call(outsiderId,"endProgramme",{
   requestId:"intruder-end-"+suffix,expectedRevision:rev,programmeId:soloProgrammeId
  });
  assert.equal(unauthorised.status,400);
  assert.equal(unauthorised.body.code,"PROGRAMME_ACCESS");

  // 6. Standing agreement on the simultaneous RIVALRY with Joe works, and ending SOLO preserves RIVALRY.
  const rivalryConsent=await call(ownerId,"standingProgrammeConsent",{
   requestId:"rivalry-standing-"+suffix,expectedRevision:rev,
   programmeId:rivalryProgrammeId,personId:taker,
   matchType:"SINGLES",permittedOutcome:"WIN_ONLY",termWeeks:3
  });
  assert.equal(rivalryConsent.status,200);
  assert.equal(rivalryConsent.body.status,"APPLIED");
  rev=rivalryConsent.body.revision as number;

  const endedSolo=await call(ownerId,"endProgramme",{
   requestId:"end-solo-"+suffix,expectedRevision:rev,programmeId:soloProgrammeId
  });
  assert.equal(endedSolo.status,200);
  assert.equal(endedSolo.body.status,"APPLIED");
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of [
    "ppw_programme_finales","ppw_programme_postshow_directions",
    "ppw_programme_resolved_activities","ppw_programme_match_activities",
    "ppw_programme_creative_agreements","ppw_programme_talent_baselines",
    "ppw_programme_side_refs","ppw_programme_participants","ppw_programmes",
    "ppw_completed_shows","ppw_card_slots","ppw_booking_drafts",
    "ppw_ledger_events","ppw_command_receipts","ppw_contracts",
    "ppw_promotion_controls","ppw_memberships","ppw_venues",
    "ppw_promotion_market_states","ppw_people","ppw_promotions","ppw_markets"
   ])await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=ANY($1::text[])",[[ownerId,outsiderId]]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[worldId]);
  }).finally(()=>db.close());
 }
});

test("MPR3 blocker 2: creative consent works for advance-window drafts, UPDATING phase, unsaved proposedMatch, overlapping contracts and genuine refusal rebooking",{
 skip:!url?"No disposable PostgreSQL":false
},async()=>{
 const db=postgresPool(url!,4),suffix=randomUUID();
 const worldId="mpr3-b2-"+suffix,promotionId="cwa-"+suffix;
 const ownerId="owner-"+suffix,outsiderId="outsider-"+suffix;
 const takeshita="takeshita-"+suffix,perfect="perfect-"+suffix,otherA="other-a-"+suffix,otherB="other-b-"+suffix;
 const showW40="show-w40-"+suffix,showW41="show-w41-"+suffix;

 const deps=(playerId:string):CardHttpDependencies=>({
  expectedWorldId:worldId,
  authenticate:async()=>({context:{pool:db.pool,actor:{playerId}},csrfToken:"csrf-token"}),
  allowRequest:async()=>true
 });
 const call=async(playerId:string,showId:string,method:string,extra:Record<string,unknown>={})=>{
  const response=await postCard(deps(playerId),{
   worldId,promotionId,showId,method,...extra
  });
  return {status:response.status,body:await response.json() as Record<string,unknown>};
 };

 const buildSlot4=(takeshitaContract:string,finish="CLEAN_PIN",winner:"A"|"B"="B")=>({
  matchType:"SINGLES",family:"INDIVIDUAL",
  sides:[
   {sideId:"A",participants:[{personId:takeshita,contractId:takeshitaContract}]},
   {sideId:"B",participants:[{personId:perfect,contractId:"deal-perfect-"+suffix}]}
  ],
  participants:[
   {personId:takeshita,contractId:takeshitaContract},
   {personId:perfect,contractId:"deal-perfect-"+suffix}
  ],
  scriptedWinnerSide:winner,plannedFinish:finish,intent:"COMPETITIVE",plannedLengthMinutes:14
 });

 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:worldId,name:"MPR3 Blocker 2",seed:175,rulesetVersion:"test"});
   await tx.query("UPDATE ppw_worlds SET year=1,week=40 WHERE world_id=$1",[worldId]);
   await addPromotion(tx,worldId,{id:promotionId,name:"CWA",tier:"RISING"});
   await tx.query("INSERT INTO ppw_players(player_id) VALUES($1),($2)",[ownerId,outsiderId]);
   await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE'),($1,$3,'ACTIVE')",
    [worldId,ownerId,outsiderId]);
   await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id) VALUES($1,$2,$3)",
    [worldId,ownerId,promotionId]);
   await tx.query("INSERT INTO ppw_markets(world_id,market_id,name,audience_potential,wrestling_interest,spending_index) VALUES($1,'home','Home',70,75,100)",[worldId]);
   await tx.query("INSERT INTO ppw_venues(world_id,venue_id,name,market_id) VALUES($1,'arena','Arena','home')",[worldId]);
   for(const [personId,name,morale,fatigue,loyalty,role] of [
    [takeshita,"Konosuke Takeshita",90,10,85,40],
    [perfect,"Mr. Perfect",80,12,70,50],
    [otherA,"Opener A",80,10,70,50],
    [otherB,"Opener B",80,10,70,50]
   ] as const){
    await tx.query("INSERT INTO ppw_people(world_id,person_id,name,booking_division,morale,fatigue,contract_priorities) VALUES($1,$2,$3,'MEN',$4,$5,$6::jsonb)",
     [worldId,personId,name,morale,fatigue,JSON.stringify({money:45,role,prestige:55,schedule:45,loyalty,exposure:50})]);
   }
   // Takeshita: limited non-exclusive, PROTECTED_FINISHES, 33 dates remaining, plus an older overlapping contract to test tie-break.
   await tx.query(`
    INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,family,status,remaining_dates,start_week_index,expires_week_index,creative_control,role_expectation)
    VALUES
     ($1,$2,$3,$4,'LIMITED_NON_EXCLUSIVE','SIGNED',33,10,60,'PROTECTED_FINISHES','UPPER_CARD'),
     ($1,$5,$3,$4,'LIMITED_NON_EXCLUSIVE','SIGNED',5,0,50,'PROTECTED_FINISHES','UPPER_CARD'),
     ($1,$6,$7,$4,'LIMITED_NON_EXCLUSIVE','SIGNED',32,0,60,'CONSULTATION','UPPER_CARD'),
     ($1,$8,$9,$4,'LIMITED_NON_EXCLUSIVE','SIGNED',20,0,60,'NONE','REGULAR'),
     ($1,$10,$11,$4,'LIMITED_NON_EXCLUSIVE','SIGNED',20,0,60,'NONE','REGULAR')
   `,[worldId,
    "z-deal-takeshita-new-"+suffix,takeshita,promotionId,
    "a-deal-takeshita-old-"+suffix,
    "deal-perfect-"+suffix,perfect,
    "deal-oa-"+suffix,otherA,
    "deal-ob-"+suffix,otherB]);
   await tx.query(`
    INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day,venue_id,market_id,booking_class,show_name)
    VALUES
     ($1,$2,$3,1,40,'DRAFT',4,'arena','home','REGULAR','CWA Week 40'),
     ($1,$4,$3,1,41,'DRAFT',4,'arena','home','REGULAR','CWA Week 41')
   `,[worldId,showW40,promotionId,showW41]);
  });

  // A. Fresh unsaved W40 card using Takeshita's newer contract (which readBookableCardTalent selects) with proposedMatch.
  const newerContract="z-deal-takeshita-new-"+suffix;
  const draftConsent=await call(ownerId,showW40,"creativeConsent",{
   requestId:"draft-ask-"+suffix,expectedRevision:0,
   slotId:"slot-4",personId:takeshita,
   proposedMatch:buildSlot4(newerContract,"CLEAN_PIN","B")
  });
  assert.equal(draftConsent.status,200,"Unsaved draft consent must succeed even when wrestler has an older overlapping contract");
  assert.equal(draftConsent.body.status,"APPLIED");
  assert.equal((draftConsent.body.result as {decision:string}).decision,"APPROVED");
  let rev=draftConsent.body.revision as number;

  // B. Save W41 advance-window card (48/60 min: 28 min matches, 20 min angles) with Takeshita vs Mr. Perfect on slot 4.
  const saveW41=await call(ownerId,showW41,"save",{
   requestId:"save-w41-"+suffix,expectedRevision:rev,
   matches:[
    {slotId:"slot-1",payload:{
     matchType:"SINGLES",family:"INDIVIDUAL",
     sides:[{sideId:"A",participants:[{personId:otherA,contractId:"deal-oa-"+suffix}]},
      {sideId:"B",participants:[{personId:otherB,contractId:"deal-ob-"+suffix}]}],
     participants:[{personId:otherA,contractId:"deal-oa-"+suffix},{personId:otherB,contractId:"deal-ob-"+suffix}],
     scriptedWinnerSide:"A",plannedFinish:"CLEAN_PIN",intent:"COMPETITIVE",plannedLengthMinutes:14
    }},
    {slotId:"slot-4",payload:buildSlot4(newerContract,"CLEAN_PIN","B")}
   ],
   segments:[
    {slotId:"slot-2",payload:{kind:"PROMO",actorIds:[takeshita],targetIds:[],outcome:"HAPPENS",
     participants:[{personId:takeshita,contractId:newerContract}],durationMinutes:10}},
    {slotId:"slot-3",payload:{kind:"INTERVIEW",actorIds:[perfect],targetIds:[],outcome:"HAPPENS",
     participants:[{personId:perfect,contractId:"deal-perfect-"+suffix}],durationMinutes:10}}
   ],
   runningOrder:["slot-1","slot-2","slot-3","slot-4"]
  });
  assert.equal(saveW41.status,200);
  assert.equal(saveW41.body.status,"APPLIED");
  rev=saveW41.body.revision as number;

  // Verify load shows AWAITING ANSWER for Takeshita and canEdit=true on W41.
  const loadedW41=await call(ownerId,showW41,"load");
  assert.equal(loadedW41.status,200);
  assert.equal(loadedW41.body.canEdit,true);
  const w41Concerns=loadedW41.body.creativeConcerns as Array<{personId:string;decision:string;requiresConsent:boolean}>;
  assert.equal(w41Concerns.find(c=>c.personId===takeshita)?.decision,"NOT_REQUESTED");
  assert.equal(w41Concerns.find(c=>c.personId===takeshita)?.requiresConsent,true);
  assert.equal(w41Concerns.some(c=>c.personId===perfect),false,"Winning CONSULTATION wrestler needs no approval");

  // Press "Ask Konosuke Takeshita" on the saved W41 advance-window draft!
  const askW41=await call(ownerId,showW41,"creativeConsent",{
   requestId:"ask-w41-"+suffix,expectedRevision:rev,
   slotId:"slot-4",personId:takeshita
  });
  assert.equal(askW41.status,200,"Ask Takeshita must work for advance-window drafts in the 6-week window");
  assert.equal(askW41.body.status,"APPLIED");
  assert.equal((askW41.body.result as {decision:string}).decision,"APPROVED");
  rev=askW41.body.revision as number;

  // Idempotent replay on same requestId.
  const replayedW41=await call(ownerId,showW41,"creativeConsent",{
   requestId:"ask-w41-"+suffix,expectedRevision:rev-1,
   slotId:"slot-4",personId:takeshita
  });
  assert.equal(replayedW41.status,200);
  assert.equal(replayedW41.body.status,"REPLAYED");

  // Confirm W41 ready succeeds now that Takeshita agreed.
  const readyW41=await call(ownerId,showW41,"ready",{
   requestId:"ready-w41-"+suffix,expectedRevision:rev
  });
  assert.equal(readyW41.status,200);
  assert.equal(readyW41.body.status,"APPLIED");
  rev=readyW41.body.revision as number;

  // C. Test UPDATING phase + genuine refusal + legal rebooking on W40.
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_worlds SET phase='UPDATING' WHERE world_id=$1",[worldId]);
   await tx.query("UPDATE ppw_people SET morale=5,fatigue=92,contract_priorities=$2::jsonb WHERE world_id=$1 AND person_id=$3",
    [worldId,JSON.stringify({money:40,role:95,prestige:60,schedule:40,loyalty:10,exposure:50}),takeshita]);
  });
  const saveW40=await call(ownerId,showW40,"save",{
   requestId:"save-w40-"+suffix,expectedRevision:rev,
   matches:[{slotId:"slot-4",payload:buildSlot4(newerContract,"SUBMISSION","B")}],
   segments:[],runningOrder:["slot-4"]
  });
  assert.equal(saveW40.status,200);
  rev=saveW40.body.revision as number;

  const declinedW40=await call(ownerId,showW40,"creativeConsent",{
   requestId:"ask-w40-decline-"+suffix,expectedRevision:rev,
   slotId:"slot-4",personId:takeshita
  });
  assert.equal(declinedW40.status,200,"Creative consent must work in UPDATING phase when booking is open");
  assert.equal(declinedW40.body.status,"APPLIED");
  assert.equal((declinedW40.body.result as {decision:string}).decision,"DECLINED");
  rev=declinedW40.body.revision as number;

  // Refusal MUST still block confirmation (cannot bypass creative authority!).
  const blockedReady=await call(ownerId,showW40,"ready",{
   requestId:"blocked-w40-"+suffix,expectedRevision:rev
  });
  assert.equal(blockedReady.status,400);
  assert.equal(blockedReady.body.code,"CONSENT");

  // Legal rebooking (protected finish) clears the refusal and allows confirmation.
  const rebookW40=await call(ownerId,showW40,"save",{
   requestId:"rebook-w40-"+suffix,expectedRevision:rev,
   matches:[{slotId:"slot-4",payload:buildSlot4(newerContract,"PROTECTED_FINISH","B")}],
   segments:[],runningOrder:["slot-4"]
  });
  assert.equal(rebookW40.status,200);
  rev=rebookW40.body.revision as number;
  const confirmW40=await call(ownerId,showW40,"ready",{
   requestId:"confirm-w40-"+suffix,expectedRevision:rev
  });
  assert.equal(confirmW40.status,200);
  assert.equal(confirmW40.body.status,"APPLIED");
  rev=confirmW40.body.revision as number;

  // D. Negative tests: confirmed card, unauthorised actor -> safe error codes, no leaks.
  const afterConfirm=await call(ownerId,showW40,"creativeConsent",{
   requestId:"after-confirm-"+suffix,expectedRevision:rev,
   slotId:"slot-4",personId:takeshita
  });
  assert.equal(afterConfirm.status,400);
  assert.equal(afterConfirm.body.code,"CONFIRMED");

  const intruder=await call(outsiderId,showW40,"creativeConsent",{
   requestId:"intruder-ask-"+suffix,expectedRevision:rev,
   slotId:"slot-4",personId:takeshita
  });
  assert.equal(intruder.status,400);
  assert.equal(intruder.body.code,"CONFIRMED");
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of [
    "ppw_match_creative_consents","ppw_card_slots","ppw_booking_drafts",
    "ppw_ledger_events","ppw_command_receipts","ppw_contracts",
    "ppw_promotion_controls","ppw_memberships","ppw_venues",
    "ppw_promotion_market_states","ppw_people","ppw_promotions","ppw_markets"
   ])await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=ANY($1::text[])",[[ownerId,outsiderId]]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[worldId]);
  }).finally(()=>db.close());
 }
});
