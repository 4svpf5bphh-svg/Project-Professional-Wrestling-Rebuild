import assert from "node:assert/strict";
import test from "node:test";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {addPromotion,createWorld} from "../src/db/world-operations.js";
import {publishBackstageCurveballs,settleBackstageCurveballs} from "../src/db/backstage-curveballs.js";
import {readWorldMail} from "../src/db/backstage-world-mail.js";
import {assertIncidentAvailability,assertWorldIncidentCards,incidentLiveAppearanceSql} from "../src/db/backstage-incident-availability.js";
import {appearancesFromSlots} from "../src/domain/card-participants.js";
import {settleRecurringWorldFinances} from "../src/db/weekly-recurring-finances.js";
import {dispatchCardRpc} from "../src/web/card-rpc.js";
import {replyToBackstageCurveball} from "../src/db/backstage-curveballs.js";
import type {BackstageCurveballResponse} from "../src/domain/backstage-curveballs.js";

const url=process.env.PPW_NEON_TEST_URL;

test("outside filming and negotiated sponsor terms have distinct, once-only consequences",{
 skip:!url?"Disposable PostgreSQL required":false,
},async()=>{
 const db=postgresPool(url!,4),worldId="lw2-curveball-"+randomUUID();
 const run=<T>(work:Parameters<typeof withWorldTransaction<T>>[1])=>withWorldTransaction(db.pool,work);
 const companies=["offsite","remote","pass","ignore","branded","negotiated"];
 const mailId=(company:string)=>"backstage-world:"+companies.indexOf(company).toString(16).padStart(32,"0");
 const authenticated=(company:string)=>worldId+"-"+company;
 const reply=(promotionId:string,decision:BackstageCurveballResponse,expectedRevision:number)=>replyToBackstageCurveball(db.pool,{
  worldId,promotionId,playerId:authenticated(promotionId),mailId:mailId(promotionId),
  requestId:"choice-"+promotionId,expectedRevision,decision,
 });
 try{
  await run(async tx=>{
   await createWorld(tx,{id:worldId,name:"Consequential offers",seed:46,rulesetVersion:"test"});
   await tx.query("UPDATE ppw_worlds SET week=2 WHERE world_id=$1",[worldId]);
   await tx.query(`INSERT INTO ppw_markets(world_id,market_id,name,audience_potential,wrestling_interest,spending_index)
    VALUES($1,'local','Local',65,75,100)`,[worldId]);
   for(const company of companies){
    const sponsor=company==="branded"||company==="negotiated";
    await addPromotion(tx,worldId,{id:company,name:company,tier:sponsor?"NATIONAL":"INDEPENDENT"});
    await tx.query("UPDATE ppw_promotions SET cash=10000,home_market_id='local' WHERE world_id=$1 AND promotion_id=$2",[worldId,company]);
    await tx.query(`INSERT INTO ppw_promotion_market_states(world_id,promotion_id,market_id,awareness,live_strength,loyalty)
     VALUES($1,$2,'local',60,65,60)`,[worldId,company]);
    await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[authenticated(company)]);
    await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,authenticated(company)]);
    await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id) VALUES($1,$2,$3)",[worldId,authenticated(company),company]);
    await tx.query("INSERT INTO ppw_people(world_id,person_id,name,recognition,morale) VALUES($1,$2,$2,72,60)",[worldId,company]);
    await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,promotion_id,person_id,family,status,expires_week_index)
     VALUES($1,$2,$2,$2,'EXCLUSIVE','SIGNED',10)`,[worldId,company]);
    await tx.query("INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week) VALUES($1,$2||'-source',$2,1,1)",[worldId,company]);
    await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
     VALUES($1,$2,$2||'-source',1,1,$2||'-source',80,'{}'::jsonb,repeat('a',64))`,[worldId,company]);
    if(sponsor)await tx.query(`INSERT INTO ppw_commercial_deals(world_id,promotion_id,deal_id,kind,offer_code,
     start_week_index,end_week_index,status,baseline_income,agreed_income,source)
     VALUES($1,$2,$2||'-sponsor','SPONSOR','fixture',0,10,'ACTIVE',1000,2000,'HUMAN')`,[worldId,company]);
    await tx.query(`INSERT INTO ppw_backstage_curveballs(world_id,promotion_id,curveball_id,kind,
     opened_week_index,due_week_index,source_show_id,status,person_id,commercial_deal_id,offered_amount)
     VALUES($1,$2,$3,$4,1,2,$2||'-source','PENDING',$5,$6,$7)`,[worldId,company,mailId(company),
     sponsor?"SPONSOR_CONFLICT":"MEDIA_APPEARANCE",sponsor?null:company,sponsor?company+"-sponsor":null,sponsor?1200:null]);
   }
   await tx.query("INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week) VALUES($1,'pending-card','offsite',1,2)",[worldId]);
   await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
    VALUES($1,'pending-card','p',0,'MATCH','{"participants":[{"personId":"offsite","contractId":"offsite"}]}')`,[worldId]);
  });
  await assert.rejects(reply("offsite","COMMIT",0),/no longer available/);
  await run(tx=>tx.query("DELETE FROM ppw_card_slots WHERE world_id=$1 AND draft_id='pending-card'",[worldId]));
  assert.equal((await reply("offsite","COMMIT",0)).status,"APPLIED");
  assert.equal((await reply("offsite","COMMIT",0)).status,"REPLAYED");
  await reply("remote","NEGOTIATE",1);
  await reply("pass","PASS",2);
  await reply("branded","COMMIT",3);
  await reply("negotiated","NEGOTIATE",4);
  await run(async tx=>{
   await assert.rejects(assertIncidentAvailability(tx,worldId,1,[{participants:[{personId:"offsite",contractId:"offsite"}]}]),/temporarily unavailable/);
   await assertIncidentAvailability(tx,worldId,1,[{participants:[{personId:"remote",contractId:"remote"}]}]);
   for(const [company,crowd] of [["remote",70],["branded",72],["negotiated",62]] as const){
    const show=company+"-result";
    await tx.query("INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week) VALUES($1,$2,$3,1,2)",[worldId,show,company]);
    await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
     VALUES($1,$2,'scene',0,'SEGMENT',jsonb_build_object('actorIds',jsonb_build_array($3::text)))`,[worldId,show,company]);
    await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
     VALUES($1,$3,$2,1,2,$2,$4,'{}'::jsonb,repeat('a',64))`,[worldId,show,company,crowd]);
    await tx.query(`INSERT INTO ppw_completed_show_segments(world_id,show_id,slot_id,position,kind,authored_outcome,crowd_response)
     VALUES($1,$2,'scene',0,'INTERVIEW','HAPPENS',$3)`,[worldId,show,crowd]);
    await tx.query(`INSERT INTO ppw_show_resolutions(world_id,show_id,promotion_id,resolved_week_index,command_request_id,
     performers_count,dates_charged,appearance_person_ids) VALUES($1,$2,$3,1,$2,1,0,jsonb_build_array($3::text))`,[worldId,show,company]);
    await tx.query(`INSERT INTO ppw_show_economics(world_id,show_id,promotion_id,year,week,attendance,expected_demand,
     gate_revenue,venue_cost,production_cost,travel_cost,appearance_fees,total_cost,net_result,incremental_cash,audience_format)
     VALUES($1,$2,$3,1,2,300,300,10000,1000,2000,500,500,4000,6000,6500,'TV')`,[worldId,show,company]);
   }
   await settleBackstageCurveballs(tx,worldId,1,2);
   await settleBackstageCurveballs(tx,worldId,1,2);
   const states=await tx.query<{promotion_id:string;status:string;recognition:number;loyalty:number;cash:string}>(`
    SELECT c.promotion_id,c.status,w.recognition,m.loyalty,p.cash FROM ppw_backstage_curveballs c
    JOIN ppw_promotions p USING(world_id,promotion_id)
    JOIN ppw_promotion_market_states m USING(world_id,promotion_id)
    JOIN ppw_people w ON w.world_id=c.world_id AND w.person_id=c.promotion_id
    WHERE c.world_id=$1`,[worldId]);
   const lookup=(company:string)=>states.find(row=>row.promotion_id===company);
   assert.deepEqual(lookup("offsite"),{promotion_id:"offsite",status:"DELIVERED",recognition:73.25,loyalty:60,cash:"10000"});
   assert.equal(lookup("remote")?.recognition,72.45);
   assert.equal(lookup("pass")?.status,"DECLINED");
   assert.equal(lookup("ignore")?.status,"EXPIRED");
   assert.deepEqual(lookup("branded"),{promotion_id:"branded",status:"DELIVERED",recognition:72,loyalty:59.2,cash:"11200"});
   assert.deepEqual(lookup("negotiated"),{promotion_id:"negotiated",status:"DELIVERED",recognition:72,loyalty:60,cash:"10600"});
  });
 }finally{
  await run(async tx=>{
   for(const table of ["ppw_command_receipts","ppw_ledger_events","ppw_backstage_curveballs","ppw_show_economics",
    "ppw_completed_show_segments","ppw_show_resolutions","ppw_completed_shows","ppw_card_slots","ppw_booking_drafts",
    "ppw_contracts","ppw_people","ppw_commercial_deals","ppw_promotion_controls","ppw_memberships",
    "ppw_promotion_market_states","ppw_promotions","ppw_markets","ppw_worlds"])
    await tx.query(`DELETE FROM ${table} WHERE world_id=$1`,[worldId]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=ANY($1::text[])",[companies.map(authenticated)]);
  }).finally(()=>db.close());
 }
});
test("a rare breakout is private and a certified choice can land, pass or miss",{
 skip:!url?"Disposable PostgreSQL required":false,
},async()=>{
 const db=postgresPool(url!,4),worldId="pc2-curveball-"+randomUUID();
 const run=<T>(work:Parameters<typeof withWorldTransaction<T>>[1])=>withWorldTransaction(db.pool,work);
 const promotions=["coast","inland","island","unsigned"];
 const humanPromotions=promotions.slice(0,3);
 const player=(promotionId:string)=>worldId+"-"+promotionId;
 const person=(promotionId:string)=>promotionId+"-wrestler";
 try{
  await run(async tx=>{
   await createWorld(tx,{id:worldId,name:"Curveball fixture",seed:181,rulesetVersion:"test"});
   for(const promotion of promotions){
    await addPromotion(tx,worldId,{id:promotion,name:promotion,tier:"LOCAL"});
    await tx.query("INSERT INTO ppw_people(world_id,person_id,name,recognition,morale) VALUES($1,$2,$2,40,60)",[worldId,person(promotion)]);
    await tx.query(`
     INSERT INTO ppw_contracts(world_id,contract_id,promotion_id,person_id,family,status,expires_week_index)
     VALUES($1,$2,$3,$4,'EXCLUSIVE','SIGNED',52)`,[worldId,promotion+"-deal",promotion,person(promotion)]);
    if(humanPromotions.includes(promotion)){
     await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[player(promotion)]);
     await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,player(promotion)]);
     await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id) VALUES($1,$2,$3)",[worldId,player(promotion),promotion]);
    }
    const showId=promotion+"-show",slotId="opener";
    await tx.query("INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week) VALUES($1,$2,$3,1,1)",[worldId,showId,promotion]);
    await tx.query(`
     INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
     VALUES($1,$2,$3,0,'MATCH',jsonb_build_object('participants',
      jsonb_build_array(jsonb_build_object('personId',$4::text,'contractId',$5::text))))`,
    [worldId,showId,slotId,person(promotion),promotion+"-deal"]);
    await tx.query(`
     INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
     VALUES($1,$2,$3,1,1,$3,86,'{}'::jsonb,repeat('a',64))`,[worldId,promotion,showId]);
    await tx.query(`
     INSERT INTO ppw_completed_show_matches(world_id,show_id,match_id,position,crowd_response,actual_finish,actual_winner_side)
     VALUES($1,$2,$3,0,86,'PIN','A')`,[worldId,showId,slotId]);
    if(promotion!=="unsigned")await tx.query(`
     INSERT INTO ppw_show_resolutions(world_id,promotion_id,show_id,resolved_week_index,
      command_request_id,performers_count,dates_charged,appearance_person_ids)
     VALUES($1,$2,$3,0,$3,1,0,jsonb_build_array($4::text))`,[worldId,promotion,showId,person(promotion)]);
   }
   const [chosen]=await tx.query<{seed:string}>(`
    SELECT n::text AS seed FROM generate_series(1,10000) n
    WHERE NOT EXISTS(SELECT 1 FROM unnest($1::text[]) promotion
     WHERE left(md5(jsonb_build_array(n::text,promotion,1,'CHANT',promotion||'-show',
      promotion||'-wrestler',NULL)::text),2)>'45')
    ORDER BY n LIMIT 1`,[promotions]);
   assert.ok(chosen);
   await publishBackstageCurveballs(tx,worldId,1,1,chosen.seed);
   await publishBackstageCurveballs(tx,worldId,1,1,chosen.seed);
   await tx.query("UPDATE ppw_worlds SET week=2 WHERE world_id=$1",[worldId]);
  });
  const ids=new Map<string,string>();
  for(const promotionId of humanPromotions){
   const mail=await run(tx=>readWorldMail(tx,{worldId,promotionId,playerId:player(promotionId)}));
   const opportunity=mail.find(message=>message.curveball);
   assert.deepEqual(opportunity?.curveball,{kind:"CHANT",status:"PENDING",dueWeekIndex:2,canRespond:true});
   assert.equal(opportunity.targetPersonId,person(promotionId));
   ids.set(promotionId,opportunity.id);
  }
  const reply=(promotionId:string,actor:string,decision:"COMMIT"|"PASS",revision:number)=>{
   return dispatchCardRpc({pool:db.pool,actor:{playerId:player(actor)}},"respondBackstageCurveball",
    {worldId,promotionId,mailId:ids.get(promotionId),expectedRevision:revision,decision,
     requestId:"curveball-"+promotionId+"-"+actor}) as Promise<{status:string;result?:{status:string}}>;
  };
  await assert.rejects(reply("coast","inland","COMMIT",0),/no longer available/);
  assert.equal((await reply("coast","coast","COMMIT",0)).result?.status,"COMMITTED");
  assert.equal((await reply("coast","coast","COMMIT",0)).status,"REPLAYED");
  assert.equal((await reply("inland","inland","PASS",1)).result?.status,"DECLINED");
  assert.equal((await reply("island","island","COMMIT",2)).result?.status,"COMMITTED");
  await run(async tx=>{
   await tx.query("INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week) VALUES($1,'coast-promo','coast',1,2)",[worldId]);
   await tx.query(`
    INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
    VALUES($1,'coast-promo','angle',0,'SEGMENT',jsonb_build_object('actorIds',jsonb_build_array($2::text)))`,
   [worldId,person("coast")]);
   await settleBackstageCurveballs(tx,worldId,1,2);
   const [before]=await tx.query<{morale:number}>("SELECT morale FROM ppw_people WHERE world_id=$1 AND person_id=$2",[worldId,person("coast")]);
   assert.equal(before?.morale,60);
   await tx.query(`
    INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
    VALUES($1,'coast','coast-promo',1,2,'delivered',76,'{}'::jsonb,repeat('b',64))`,[worldId]);
   await tx.query(`
    INSERT INTO ppw_show_resolutions(world_id,promotion_id,show_id,resolved_week_index,
     command_request_id,performers_count,dates_charged,appearance_person_ids)
    VALUES($1,'coast','coast-promo',1,'delivered',1,0,jsonb_build_array($2::text))`,[worldId,person("coast")]);
   await tx.query(`
    INSERT INTO ppw_completed_show_segments(world_id,show_id,slot_id,position,kind,authored_outcome,crowd_response)
    VALUES($1,'coast-promo','angle',0,'PROMO','HAPPENS',76)`,[worldId]);
   await settleBackstageCurveballs(tx,worldId,1,2);
   await settleBackstageCurveballs(tx,worldId,1,2);
   await settleBackstageCurveballs(tx,worldId,1,3);
   assert.deepEqual(await tx.query(`
    SELECT promotion_id,status,delivery_show_id FROM ppw_backstage_curveballs
     WHERE world_id=$1 ORDER BY promotion_id`,[worldId]),[
    {promotion_id:"coast",status:"DELIVERED",delivery_show_id:"coast-promo"},
    {promotion_id:"inland",status:"DECLINED",delivery_show_id:null},
    {promotion_id:"island",status:"MISSED",delivery_show_id:null},
   ]);
   const morale=await tx.query<{morale:number}>("SELECT morale FROM ppw_people WHERE world_id=$1 ORDER BY person_id",[worldId]);
   assert.deepEqual(morale.map(row=>row.morale),[61,60,60,60]);
  });
 }finally{
  await run(async tx=>{
   for(const table of ["ppw_command_receipts","ppw_ledger_events","ppw_backstage_curveballs","ppw_completed_show_segments",
    "ppw_completed_show_matches","ppw_show_resolutions","ppw_completed_shows","ppw_card_slots","ppw_booking_drafts",
    "ppw_contracts","ppw_people","ppw_promotion_controls","ppw_memberships","ppw_promotions","ppw_worlds"]){
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[worldId]);
   }
   await tx.query("DELETE FROM ppw_players WHERE player_id=ANY($1::text[])",[humanPromotions.map(player)]);
  });
  await db.close();
 }
});

test("Private wellness decisions and travel holds affect live bookings and exact weekly payroll",{
 skip:!url?"Disposable PostgreSQL required":false,
},async()=>{
 const db=postgresPool(url!,4),worldId="pc2-incidents-"+randomUUID();
 const run=<T>(work:Parameters<typeof withWorldTransaction<T>>[1])=>withWorldTransaction(db.pool,work);
 const promotions=["fine","suspend","travel"];
 const player=(p:string)=>worldId+"-"+p;
 const ids=new Map(promotions.map((p,i)=>[p,"backstage-world:"+String(i+1).repeat(32)]));
 const slot=(p:string)=>({participants:[{personId:p+"-wrestler",contractId:p+"-deal"}]});
 try{
  await run(async tx=>{
   await createWorld(tx,{id:worldId,name:"Incident fixture",seed:181,rulesetVersion:"test"});
   for(const p of promotions){
    await addPromotion(tx,worldId,{id:p,name:p,tier:"LOCAL"});
    await tx.query("UPDATE ppw_promotions SET cash=10000 WHERE world_id=$1 AND promotion_id=$2",[worldId,p]);
    await tx.query("INSERT INTO ppw_people(world_id,person_id,name,recognition,morale) VALUES($1,$2,$2,40,60)",[worldId,p+"-wrestler"]);
    await tx.query("INSERT INTO ppw_contracts(world_id,contract_id,promotion_id,person_id,family,status,expires_week_index,weekly_guarantee) VALUES($1,$2,$3,$4,'EXCLUSIVE','SIGNED',52,1000)",[worldId,p+"-deal",p,p+"-wrestler"]);
    await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[player(p)]);
    await tx.query("INSERT INTO ppw_memberships(world_id,player_id,status) VALUES($1,$2,'ACTIVE')",[worldId,player(p)]);
    await tx.query("INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id) VALUES($1,$2,$3)",[worldId,player(p),p]);
    await tx.query("INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week) VALUES($1,$2,$3,1,1)",[worldId,p+"-show",p]);
    await tx.query("INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest) VALUES($1,$2,$3,1,1,$3,75,'{}'::jsonb,repeat('a',64))",[worldId,p,p+"-show"]);
    await tx.query("INSERT INTO ppw_backstage_curveballs(world_id,promotion_id,curveball_id,kind,opened_week_index,due_week_index,source_show_id,person_id,status,fine_contract_id,fine_amount) VALUES($1,$2,$3,$4,1,2,$5,$6,'PENDING',$7,$8)",[worldId,p,ids.get(p),p==="travel"?"TRAVEL":"WELLNESS",p+"-show",p+"-wrestler",p==="travel"?null:p+"-deal",p==="travel"?null:100]);
    await tx.query("INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week) VALUES($1,$2,$3,1,2)",[worldId,p+"-next",p]);
    await tx.query("INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload) VALUES($1,$2,'opener',0,'MATCH',$3::jsonb)",[worldId,p+"-next",JSON.stringify(slot(p))]);
   }
   await tx.query("UPDATE ppw_worlds SET week=2 WHERE world_id=$1",[worldId]);
  });
  const reply=(p:string,actor:string,decision:"COMMIT"|"PASS",revision:number)=>
   dispatchCardRpc({pool:db.pool,actor:{playerId:player(actor)}},"respondBackstageCurveball",{
    worldId,promotionId:p,mailId:ids.get(p),decision,expectedRevision:revision,requestId:"incident-"+p+"-"+actor+"-"+decision
   }) as Promise<{status:string;result?:{status:string}}>;
  const mail=await run(tx=>readWorldMail(tx,{worldId,promotionId:"fine",playerId:player("fine")}));
  assert.equal(mail.find(m=>m.id===ids.get("fine"))?.curveball?.fineAmount,100);
  assert.ok(!mail.some(m=>m.id===ids.get("suspend")||m.id===ids.get("travel")));
  await assert.rejects(reply("fine","suspend","PASS",0),/no longer available/);
  for(const p of promotions)await assert.rejects(run(tx=>assertIncidentAvailability(tx,worldId,1,[slot(p)])),/temporarily unavailable/);
  await assert.rejects(run(tx=>assertWorldIncidentCards(tx,worldId,1,2)),/revised lineup/);
  assert.equal((await reply("fine","fine","PASS",0)).result?.status,"DECLINED");
  assert.equal((await reply("fine","fine","PASS",0)).status,"REPLAYED");
  assert.equal((await reply("suspend","suspend","COMMIT",1)).result?.status,"COMMITTED");
  await assert.rejects(reply("travel","travel","PASS",2),/no longer available/);
  assert.equal((await reply("travel","travel","COMMIT",2)).result?.status,"COMMITTED");
  await run(async tx=>{
   await assertIncidentAvailability(tx,worldId,1,[slot("fine")]);
   // Pre-recorded content has no live appearance.
   await assertIncidentAvailability(tx,worldId,1,[{...slot("travel"),kind:"VIDEO_PACKAGE"}]);
   for(const p of promotions)await assertIncidentAvailability(tx,worldId,2,[slot(p)]);
   // The publication readiness predicate and lock preflight must agree with
   // the canonical live-appearance helper, not simply search every cast ID.
   const subject="travel-wrestler",travel=slot("travel");
   const cases=[
    travel,
    {...travel,kind:"VIDEO_PACKAGE"},
    {...travel,kind:"PROMO",targetIds:[subject]},
    {...travel,kind:"INTERVIEW",targetIds:[subject],targetPresence:"OFF_SCREEN"},
    {...travel,kind:"CHALLENGE",targetIds:[subject],targetPresence:"ON_SCREEN"},
    {participants:[],interference:{personId:subject,contractId:"travel-deal",aidedSide:"A",plannedOutcome:"SUCCESS"}},
    {participants:[],interference:{personId:subject,aidedSide:"A",plannedOutcome:"SUCCESS"}},
    {participants:[]},
   ];
   for(const payload of cases){
    const [row]=await tx.query<{live:boolean}>(`SELECT ${incidentLiveAppearanceSql("$1::jsonb","$2::text")} AS live`,[JSON.stringify(payload),subject]);
    assert.equal(row?.live,appearancesFromSlots([payload]).some(p=>p.personId===subject),JSON.stringify(payload));
   }
   await tx.query("UPDATE ppw_card_slots SET payload=$2::jsonb WHERE world_id=$1 AND draft_id='travel-next'",[worldId,JSON.stringify({...travel,kind:"VIDEO_PACKAGE"})]);
   await tx.query("UPDATE ppw_card_slots SET payload=$2::jsonb WHERE world_id=$1 AND draft_id='suspend-next'",[worldId,JSON.stringify({...slot("suspend"),kind:"PROMO",targetIds:["suspend-wrestler"]})]);
   await assertWorldIncidentCards(tx,worldId,1,2);
   await tx.query("UPDATE ppw_card_slots SET payload=$2::jsonb WHERE world_id=$1 AND draft_id='suspend-next'",[worldId,JSON.stringify({...slot("suspend"),kind:"PROMO",targetIds:["suspend-wrestler"],targetPresence:"ON_SCREEN"})]);
   await assert.rejects(assertWorldIncidentCards(tx,worldId,1,2),/revised lineup/);
   await tx.query("DELETE FROM ppw_card_slots WHERE world_id=$1 AND draft_id='suspend-next'",[worldId]);
   await assertWorldIncidentCards(tx,worldId,1,2);
   await settleRecurringWorldFinances(tx,worldId,1,2);
   await settleBackstageCurveballs(tx,worldId,1,2);
   await settleBackstageCurveballs(tx,worldId,1,2);
   const rows=await tx.query<{promotion_id:string;cash:string}>("SELECT promotion_id,cash::text FROM ppw_promotions WHERE world_id=$1 ORDER BY promotion_id",[worldId]);
   assert.deepEqual(rows.map(r=>[r.promotion_id,Number(r.cash)]),[["fine",9100],["suspend",9000],["travel",9000]]);
   const fines=await tx.query<{amount:string}>("SELECT payload->>'amount' AS amount FROM ppw_ledger_events WHERE world_id=$1 AND event_type='DISCIPLINARY_FINE'",[worldId]);
   assert.deepEqual(fines,[{amount:"100"}]);
   const people=await tx.query<{status:string}>("SELECT status FROM ppw_people WHERE world_id=$1",[worldId]);
   assert.ok(people.every(p=>p.status==="ACTIVE"));
  });
 }finally{
  await run(async tx=>{
   for(const table of ["ppw_command_receipts","ppw_ledger_events","ppw_backstage_curveballs","ppw_completed_show_segments",
    "ppw_completed_show_matches","ppw_show_resolutions","ppw_completed_shows","ppw_card_slots","ppw_booking_drafts",
    "ppw_contracts","ppw_people","ppw_promotion_controls","ppw_memberships","ppw_promotions","ppw_worlds"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[worldId]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=ANY($1::text[])",[promotions.map(player)]);
  });
  await db.close();
 }
});

test("AI chooses both offsite shoots and in-house interviews rationally and scales sponsor offers by tier",{
 skip:!url?"Disposable PostgreSQL required":false,
},async()=>{
 const db=postgresPool(url!,4),worldId="lw3-ai-curveballs-"+randomUUID();
 const run=<T>(work:Parameters<typeof withWorldTransaction<T>>[1])=>withWorldTransaction(db.pool,work);
 try{
  await run(async tx=>{
   await createWorld(tx,{id:worldId,name:"AI curveball rationality",seed:99,rulesetVersion:"test"});
   await tx.query("INSERT INTO ppw_markets(world_id,market_id,name,audience_potential,wrestling_interest,spending_index) VALUES($1,'m0','M0',70,75,100)",[worldId]);
   for(const id of ["deep-nonchamp","champ-keep","sponsor-big","sponsor-small"]){
    await addPromotion(tx,worldId,{id,name:id,tier:id==="sponsor-big"?"GLOBAL":"INDEPENDENT"});
    await tx.query(`UPDATE ppw_promotions SET management_mode='AI',cash=500000,home_market_id='m0' WHERE world_id=$1 AND promotion_id=$2`,[worldId,id]);
    await tx.query(`INSERT INTO ppw_promotion_market_states(world_id,promotion_id,market_id,awareness,live_strength,loyalty)
     VALUES($1,$2,'m0',65,65,$3)`,[worldId,id,id==="sponsor-big"?72:40]);
   }
   // Populate 10 active signed wrestlers in deep-nonchamp and champ-keep so depth >= 10
   for(const pid of ["deep-nonchamp","champ-keep"]){
    for(let i=0;i<10;i++){
     const personId=`${pid}-w${i}`;
     await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,status,recognition,presentation,morale)
      VALUES($1,$2,$2,'ACTIVE',70,$3,70)`,[worldId,personId,i===0?92:50]);
     await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,promotion_id,person_id,family,status,start_week_index,expires_week_index)
      VALUES($1,$2,$3,$4,'EXCLUSIVE','SIGNED',0,20)`,[worldId,`deal-${personId}`,pid,personId]);
    }
    const showId=`${pid}-s1`;
    await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week) VALUES($1,$2,$3,1,1)`,[worldId,showId,pid]);
    await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
     VALUES($1,$2,$3,1,1,$3,78,'{}'::jsonb,repeat('a',64))`,[worldId,pid,showId]);
    await tx.query(`INSERT INTO ppw_show_resolutions(world_id,promotion_id,show_id,resolved_week_index,command_request_id,performers_count,dates_charged,appearance_person_ids)
     VALUES($1,$2,$3,0,$3,1,0,jsonb_build_array($4::text))`,[worldId,pid,showId,`${pid}-w0`]);
   }
   // Make champ-keep-w0 a reigning champion -> AI should keep them on TV (NEGOTIATE) instead of releasing offsite!
   await tx.query(`INSERT INTO ppw_championships(world_id,promotion_id,championship_id,name,division,status,prestige,current_reign_id)
    VALUES($1,'champ-keep','t1','World Title','SINGLES','ACTIVE',80,'r1')`,[worldId]);
   await tx.query(`INSERT INTO ppw_championship_reigns(world_id,promotion_id,championship_id,reign_id,holder_type,person_id,status,start_week_index)
    VALUES($1,'champ-keep','t1','r1','PERSON','champ-keep-w0','ACTIVE',0)`,[worldId]);
   // Sponsor scaling fixtures: Global high-gate profitable with high loyalty vs Independent modest gate profitable with low loyalty
   for(const [pid,dealIncome,gate,net] of [["sponsor-big",25000,400000,50000],["sponsor-small",1000,25000,5000]] as const){
    const showId=`${pid}-s1`;
    await tx.query(`INSERT INTO ppw_commercial_deals(world_id,promotion_id,deal_id,kind,offer_code,start_week_index,end_week_index,status,baseline_income,agreed_income,source)
     VALUES($1,$2,$3,'SPONSOR','f',0,20,'ACTIVE',$4,$4,'AI')`,[worldId,pid,`${pid}-deal`,dealIncome]);
    await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week) VALUES($1,$2,$3,1,1)`,[worldId,showId,pid]);
    await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
     VALUES($1,$2,$3,1,1,$3,78,'{}'::jsonb,repeat('b',64))`,[worldId,pid,showId]);
    await tx.query(`INSERT INTO ppw_show_resolutions(world_id,promotion_id,show_id,resolved_week_index,command_request_id,performers_count,dates_charged,appearance_person_ids)
     VALUES($1,$2,$3,0,$3,0,0,'[]'::jsonb)`,[worldId,pid,showId]);
    await tx.query(`INSERT INTO ppw_show_economics(world_id,show_id,promotion_id,year,week,attendance,expected_demand,
     gate_revenue,venue_cost,production_cost,travel_cost,appearance_fees,total_cost,net_result,incremental_cash,audience_format)
     VALUES($1,$2,$3,1,1,1000,1000,$4,1000,2000,0,0,3000,$5,$5,'TV')`,[worldId,showId,pid,gate,net]);
   }
   const [seedRow]=await tx.query<{seed:string}>(`
    SELECT n::text AS seed FROM generate_series(1,50000) n
    WHERE left(md5(jsonb_build_array(n::text,'deep-nonchamp',1,'MEDIA_APPEARANCE','deep-nonchamp-s1','deep-nonchamp-w0',NULL)::text),2)<='24'
      AND left(md5(jsonb_build_array(n::text,'champ-keep',1,'MEDIA_APPEARANCE','champ-keep-s1','champ-keep-w0',NULL)::text),2)<='24'
      AND left(md5(jsonb_build_array(n::text,'sponsor-big',1,'SPONSOR_OFFER','sponsor-big-s1',NULL,NULL)::text),2)<='45'
      AND left(md5(jsonb_build_array(n::text,'sponsor-small',1,'SPONSOR_OFFER','sponsor-small-s1',NULL,NULL)::text),2)<='45'
    ORDER BY n LIMIT 1`,[]);
   assert.ok(seedRow,"Expected deterministic seed passing curveball gates");
   await publishBackstageCurveballs(tx,worldId,1,1,seedRow.seed);
   const rows=await tx.query<{promotion_id:string;kind:string;response:string|null;offered_amount:number|null}>(`
    SELECT promotion_id,kind,response,offered_amount FROM ppw_backstage_curveballs WHERE world_id=$1 ORDER BY promotion_id`,[worldId]);
   const by=(id:string)=>rows.find(r=>r.promotion_id===id);
   assert.deepEqual(by("deep-nonchamp"),{promotion_id:"deep-nonchamp",kind:"MEDIA_APPEARANCE",response:"COMMIT",offered_amount:null});
   assert.deepEqual(by("champ-keep"),{promotion_id:"champ-keep",kind:"MEDIA_APPEARANCE",response:"NEGOTIATE",offered_amount:null});
   assert.deepEqual(by("sponsor-big"),{promotion_id:"sponsor-big",kind:"SPONSOR_OFFER",response:"COMMIT",offered_amount:7500});
   assert.deepEqual(by("sponsor-small"),{promotion_id:"sponsor-small",kind:"SPONSOR_OFFER",response:"NEGOTIATE",offered_amount:660});
   // Confirm offsite AI commit enforces real availability restriction while negotiated champ remains bookable.
   await assert.rejects(assertIncidentAvailability(tx,worldId,1,[{participants:[{personId:"deep-nonchamp-w0",contractId:"deal-deep-nonchamp-w0"}]}]),/temporarily unavailable/);
   await assertIncidentAvailability(tx,worldId,1,[{participants:[{personId:"champ-keep-w0",contractId:"deal-champ-keep-w0"}]}]);
  });
 }finally{
  await run(async tx=>{
   for(const table of ["ppw_ledger_events","ppw_backstage_curveballs","ppw_show_economics","ppw_show_resolutions",
    "ppw_completed_shows","ppw_booking_drafts","ppw_commercial_deals","ppw_championship_reigns","ppw_championships",
    "ppw_contracts","ppw_people","ppw_promotion_market_states","ppw_promotions","ppw_markets","ppw_worlds"])
    await tx.query(`DELETE FROM ${table} WHERE world_id=$1`,[worldId]);
  });
  await db.close();
 }
});
