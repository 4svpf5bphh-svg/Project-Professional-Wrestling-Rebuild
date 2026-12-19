import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {readWrestlerProfile} from "../src/db/wrestler-profile.js";
import {setWrestlerAlignment} from "../src/db/wrestler-alignment.js";
import {alignmentChangeTerms} from "../src/domain/alignment-change.js";
import {seedMilestone8World,managerId,rivalManagerId,promotionId,rivalPromotionId} from "./fixtures/milestone8-local-world.js";

const url=process.env.PPW_NEON_TEST_URL;
test("alignment change terms: free with a reason, otherwise a stated penalty",()=>{
 const base={preparation:false,currentWeekIndex:10,lastAppearanceWeekIndex:9,recentInjuryWeeks:null};
 assert.equal(alignmentChangeTerms({...base,preparation:true}).reason,"PREPARATION");
 assert.equal(alignmentChangeTerms({...base,lastAppearanceWeekIndex:null}).reason,"JUST_SIGNED");
 assert.equal(alignmentChangeTerms({...base,lastAppearanceWeekIndex:6}).reason,"OFF_TV");
 assert.equal(alignmentChangeTerms({...base,lastAppearanceWeekIndex:7}).free,false);
 assert.equal(alignmentChangeTerms({...base,recentInjuryWeeks:4}).reason,"INJURY");
 assert.deepEqual(alignmentChangeTerms(base),{free:false,reason:null,momentumCost:8,popularityCost:2,method:"OFFSCREEN_SWITCH"});
});

test("dossier alignment change is free before a debut, then costs momentum and popularity",{
 skip:!url?"No disposable PostgreSQL":false
},async()=>{
 const db=postgresPool(url!,3),worldId="alignment-"+randomUUID();
 const scope={worldId,promotionId,playerId:managerId};
 const revision=async()=>withWorldTransaction(db.pool,async tx=>Number((await tx.query<{revision:string}>(
  "SELECT revision FROM ppw_worlds WHERE world_id=$1",[worldId]))[0]!.revision));
 try{
  await seedMilestone8World(db.pool,worldId,{companies:2,secondManager:true});
  const roster=await withWorldTransaction(db.pool,tx=>tx.query<{person_id:string;momentum:number;popularity:number}>(`
   SELECT p.person_id,p.momentum,p.popularity FROM ppw_contracts c JOIN ppw_people p USING(world_id,person_id)
   WHERE c.world_id=$1 AND c.promotion_id=$2 AND c.status='SIGNED' AND p.status='ACTIVE'
    AND NOT p.manager_only AND NOT EXISTS(SELECT FROM ppw_contracts o WHERE o.world_id=c.world_id
     AND o.person_id=c.person_id AND o.promotion_id<>c.promotion_id AND o.status='SIGNED')
   ORDER BY p.person_id LIMIT 1`,[worldId,promotionId]));
  const person=roster[0]!;
  const first=await readWrestlerProfile(db.pool,{...scope,personId:person.person_id});
  assert.equal(first.alignmentChange?.reason,"JUST_SIGNED");
  const flip=(a:string)=>a==="FACE"?"HEEL":"FACE";
  const free=await setWrestlerAlignment(db.pool,{...scope,personId:person.person_id,
   alignment:flip(first.alignment),requestId:randomUUID(),expectedRevision:await revision()});
  assert.equal(free.status,"APPLIED");
  const afterFree=await readWrestlerProfile(db.pool,{...scope,personId:person.person_id});
  assert.equal(afterFree.alignment,flip(first.alignment));
  assert.equal(afterFree.momentum,person.momentum);
  // The rival sees the same, portable alignment.
  const rivalView=await readWrestlerProfile(db.pool,{worldId,promotionId:rivalPromotionId,playerId:rivalManagerId,personId:person.person_id});
  assert.equal(rivalView.alignment,flip(first.alignment));
  assert.equal(rivalView.alignmentChange,null,"only the employer can change it");
  // A certified appearance last week means the crowd knows the character.
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_worlds SET week=week+1 WHERE world_id=$1",[worldId]);
   const w=(await tx.query<{year:number;week:number}>("SELECT year,week FROM ppw_worlds WHERE world_id=$1",[worldId]))[0]!;
   await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status,show_day)
    VALUES($1,'seen',$2,$3,$4,'SUBMITTED',3)`,[worldId,promotionId,w.year,w.week-1]);
   await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
    VALUES($1,'seen','m1',1,'MATCH',jsonb_build_object('participants',jsonb_build_array(jsonb_build_object('personId',$2::text))))`,
    [worldId,person.person_id]);
   await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,crowd_response,receipt_json,receipt_digest)
    VALUES($1,$2,'seen',$3,$4,'r',70,'{}'::jsonb,repeat('c',64))`,[worldId,promotionId,w.year,w.week-1]);
  });
  const known=await readWrestlerProfile(db.pool,{...scope,personId:person.person_id});
  assert.equal(known.alignmentChange?.free,false);
  assert.match(known.alignmentChange?.copy??"",/−8 momentum and −2 popularity/);
  const paid=await setWrestlerAlignment(db.pool,{...scope,personId:person.person_id,
   alignment:first.alignment,requestId:randomUUID(),expectedRevision:await revision()});
  assert.equal(paid.status,"APPLIED");
  const afterPaid=await readWrestlerProfile(db.pool,{...scope,personId:person.person_id});
  assert.equal(afterPaid.alignment,first.alignment);
  assert.equal(afterPaid.momentum,Math.max(0,person.momentum-8));
  assert.equal(afterPaid.popularity,Math.max(0,person.popularity-2));
  const history=await withWorldTransaction(db.pool,tx=>tx.query<{method:string}>(
   "SELECT method FROM ppw_promotion_alignment_changes WHERE world_id=$1 ORDER BY change_id",[worldId]));
  assert.deepEqual(history.map(h=>h.method),["JUST_SIGNED","OFFSCREEN_SWITCH"]);
  await assert.rejects(setWrestlerAlignment(db.pool,{...scope,personId:person.person_id,
   alignment:first.alignment,requestId:randomUUID(),expectedRevision:await revision()}),/already/);
 }finally{await db.close();}
});
