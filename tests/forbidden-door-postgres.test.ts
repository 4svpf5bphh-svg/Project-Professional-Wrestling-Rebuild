import {test} from "node:test";
import {strict as assert} from "node:assert";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {changeSharedSupershow,prepareSharedSupershow} from "../src/db/shared-supershow.js";
import {changeTalentPact,readTalentSharing} from "../src/db/talent-sharing.js";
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
   budget:45000,ticketStrategy:"STANDARD"};
  await assert.rejects(change({...atlas,playerId:managerId},terms),/active human promotion/);
  await assert.rejects(change(crown,{...terms,budget:1}),/budget/);
  const {showId}=await change(crown,terms);
  const keys={showId,termsVersion:1};
  await change(atlas,{...keys,kind:"APPROVE_TERMS"});
  const match=(a:string,b:string)=>({
   participants:[{personId:a},{personId:b}],scriptedWinnerSide:"B",plannedFinish:"CLEAN_PIN",
  });
  await change(crown,{...keys,kind:"SCRIPT",cardVersion:1,allocation:1,share:true,
   match:match("alex-shelley","talent-1-2")});
  await change(atlas,{...keys,kind:"SCRIPT",cardVersion:2,allocation:1,share:true,
   match:match("talent-1-3","talent-1-4")});
  await change(atlas,{...keys,kind:"APPROVE_SLOT",cardVersion:3,slotId:"A1"});
  await change(crown,{...keys,kind:"APPROVE_SLOT",cardVersion:3,slotId:"B1"});
  await change(crown,{...keys,kind:"CONFIRM",cardVersion:3});
  await change(atlas,{...keys,kind:"CONFIRM",cardVersion:3});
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
  await act(a,{...pactKeys,kind:"CANCEL"});
  assert.equal((await readTalentSharing(db.pool,b)).pact?.cancellation,"PARTNER");
  await assert.rejects(act(b,{...pactKeys,kind:"KEEP"}),/your own/);
  await act(b,{...pactKeys,kind:"CANCEL"});
  assert.equal((await readTalentSharing(db.pool,a)).pact?.cancellation,"AGREED");
 }finally{await db.close();}
});
