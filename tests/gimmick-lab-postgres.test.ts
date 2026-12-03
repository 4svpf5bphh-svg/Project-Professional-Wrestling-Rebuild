import assert from "node:assert/strict";
import test from "node:test";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {settleGimmickPresentations} from "../src/db/gimmick-lab-settlement.js";
import {gimmickFreshness} from "../src/domain/gimmick-lab.js";
import type {SegmentCrowdContext} from "../src/simulation/legacy/segment-crowd.js";

const url=process.env.PPW_NEON_TEST_URL;
test("screen-time evidence can keep an old character evergreen, expose cooling or record a new direction",()=>{
 const stage={currentWeek:45,introducedWeek:12,presentations:4,averageCrowd:79};
 assert.equal(gimmickFreshness(stage),"EVERGREEN");
 assert.equal(gimmickFreshness({...stage,currentWeek:145}),"EVERGREEN");
 assert.equal(gimmickFreshness({...stage,averageCrowd:52}),"COOLING");
 assert.equal(gimmickFreshness({...stage,presentations:2,averageCrowd:52}),"ESTABLISHED");
 assert.equal(gimmickFreshness({...stage,introducedWeek:43}),"NEW_DIRECTION");
});

test("only certified launches in the current negotiated era or a real turn earn adjustment",{
 skip:!url?"Disposable PostgreSQL required":false,
},async()=>{
 const db=postgresPool(url!,2),worldId="gimmick-lab-"+randomUUID(),promotionId="booker";
 const run=<T>(work:Parameters<typeof withWorldTransaction<T>>[1])=>withWorldTransaction(db.pool,work);
 try{
  await run(async tx=>{
   await createWorld(tx,{id:worldId,name:"Gimmick launches",seed:31,rulesetVersion:"test"});
   await addPromotion(tx,worldId,{id:promotionId,name:"Booker",tier:"LOCAL"});
   await tx.query("INSERT INTO ppw_people(world_id,person_id,name) VALUES($1,'repackage','New Direction'),($1,'turn','Old Favourite'),($1,'unapproved','Other Wrestler')",[worldId]);
   await tx.query(`
    INSERT INTO ppw_portable_personas(world_id,person_id,revision,persona,provenance,introduced_week_index,changed_by_promotion_id)
    VALUES($1,'repackage',2,'{}'::jsonb,'NEGOTIATED',1,$2)`,[worldId,promotionId]);
   for(const week of [2,3]){
    const showId="show-"+week;
    await tx.query(`
     INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
     VALUES($1,$2,$3,1,$4,$3,66,'{}'::jsonb,repeat('a',64))`,[worldId,promotionId,showId,week]);
    const contexts:SegmentCrowdContext[]=["repackage","turn","unapproved"].map((personId,position)=>({
     segment:{slotId:"slot-"+position,actorIds:[personId],targetIds:[],position,
      kind:personId==="turn"?"TURN":"VIDEO_PACKAGE",outcome:"HAPPENS",
      scene:{purpose:"REINVENT_CHARACTER",location:"PRODUCTION_AREA",visual:"NONE"}},
     performers:[],storylineHeat:50,repetitionCount:0,
    }));
    const receipts=contexts.map(({segment},index)=>({
     slotId:segment.slotId,position:index,kind:segment.kind,outcome:"HAPPENS" as const,
     crowdResponse:index===1?48:83,
    }));
    for(const result of receipts)await tx.query(`
     INSERT INTO ppw_completed_show_segments(world_id,show_id,slot_id,position,kind,authored_outcome,crowd_response)
     VALUES($1,$2,$3,$4,$5,$6,$7)`,
    [worldId,showId,result.slotId,result.position,result.kind,result.outcome,result.crowdResponse]);
    const source={worldId,promotionId,showId,year:1,week};
    const effect=await settleGimmickPresentations(tx,source,contexts,receipts,["turn"]);
    assert.deepEqual(effect,week===2?new Map([["repackage",1],["turn",-.5]]):new Map());
    assert.equal((await settleGimmickPresentations(tx,source,contexts,receipts,["turn"])).size,0);
   }
   const receipts=await tx.query(`
    SELECT person_id,outcome FROM ppw_gimmick_presentations WHERE world_id=$1 ORDER BY person_id`,[worldId]);
   assert.deepEqual(receipts,[{person_id:"repackage",outcome:"CONNECTED"},{person_id:"turn",outcome:"COOL"}]);
  });
 }finally{
  await run(async tx=>{
   for(const table of ["ppw_gimmick_presentations","ppw_completed_show_segments","ppw_completed_shows",
    "ppw_portable_personas","ppw_people","ppw_promotions","ppw_worlds"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[worldId]);
  });
  await db.close();
 }
});
