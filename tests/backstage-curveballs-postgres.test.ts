import assert from "node:assert/strict";
import test from "node:test";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {addPromotion,createWorld} from "../src/db/world-operations.js";
import {publishBackstageCurveballs,settleBackstageCurveballs} from "../src/db/backstage-curveballs.js";
import {readWorldMail} from "../src/db/backstage-world-mail.js";
import {dispatchCardRpc} from "../src/web/card-rpc.js";

const url=process.env.PPW_NEON_TEST_URL;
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
