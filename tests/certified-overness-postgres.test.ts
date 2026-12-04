import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {deriveCertifiedOvernessChanges,type CertifiedOvernessMatch} from "../src/domain/certified-overness.js";
import {settleCertifiedTalentOvernessInTransaction}
 from "../src/db/certified-overness-settlement.js";
import {crowdFollowingSql,settleCrowdFollowing} from "../src/db/crowd-following.js";
const url=process.env.PPW_NEON_TEST_URL;
test("certified match+promo changes two present wrestlers in one atomic SQL write, not an off-screen target",{
 skip:!url?"Disposable PostgreSQL required":false},async()=>{
 const id=randomUUID(),world="overness-"+id,db=postgresPool(url!,3);
 const promo="promotion";
 const changes=deriveCertifiedOvernessChanges([{
  slotId:"match",personIds:["a","b"],crowdResponse:85,
  ratingStars:4,winnerIds:["a"]
 }],[{slotId:"promo",actorIds:["a"],targetIds:["c"],
  targetPresence:"MENTIONED",crowdResponse:78,ratingStars:3.75}]);
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:world,name:"Overness integrity",seed:15,
    rulesetVersion:"test"});
   await addPromotion(tx,world,{id:promo,name:"CWA",tier:"LOCAL"});
   await tx.query(`
    INSERT INTO ppw_people(world_id,person_id,name,popularity,momentum)
    VALUES($1,'a','Alpha',40,60),($1,'b','Bravo',90,20),
     ($1,'c','Charlie',65,45)`,[world]);
  });
  const original=await withWorldTransaction(db.pool,tx=>tx.query<{
   person_id:string;overness:number|null;gimmick_reception:number|null}>(`
   SELECT person_id,overness,gimmick_reception FROM ppw_people
   WHERE world_id=$1 ORDER BY person_id`,[world]));
  assert.ok(original.every(x=>x.overness===null&&x.gimmick_reception===null),
   "Migration has no expensive genesis-wide overness backfill");
  const one=await withWorldTransaction(db.pool,tx=>
   settleCertifiedTalentOvernessInTransaction(tx,world,changes));
  assert.equal(one,2);
  const after=await withWorldTransaction(db.pool,tx=>tx.query<{
   person_id:string;overness:number|null;gimmick_reception:number|null}>(`
   SELECT person_id,overness,gimmick_reception FROM ppw_people
   WHERE world_id=$1 ORDER BY person_id`,[world]));
  assert.ok(after[0]!.overness!>49);
  assert.ok(after[1]!.overness!>58.5);
  assert.equal(after[2]!.overness,null);
  assert.ok(after[0]!.gimmick_reception!>50);
  assert.ok(after[1]!.gimmick_reception!>50);
  assert.equal(after[2]!.gimmick_reception,null);
  await assert.rejects(withWorldTransaction(db.pool,tx=>
   settleCertifiedTalentOvernessInTransaction(tx,world,[
    ...changes,{...changes[0]!,personId:"absent"}
   ])),/performer missing/);
  const check=await withWorldTransaction(db.pool,tx=>tx.query<{
   person_id:string;overness:number|null;gimmick_reception:number|null}>(`
   SELECT person_id,overness,gimmick_reception FROM ppw_people
   WHERE world_id=$1 ORDER BY person_id`,[world]));
  assert.deepEqual(check,after,"Missing wrestler must roll back every partial overness award");
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("DELETE FROM ppw_people WHERE world_id=$1",[world]);
   await tx.query("DELETE FROM ppw_promotions WHERE world_id=$1",[world]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[world]);
  }).finally(()=>db.close());
 }
});

test("certified crowd following accumulates across weeks, stays with the audience and decays on quiet weeks",{
 skip:!url?"Disposable PostgreSQL required":false},async()=>{
 const world="crowd-following-"+randomUUID(),db=postgresPool(url!,3);
 const scope={worldId:world,promotionId:"home",year:1,week:1};
 const match:CertifiedOvernessMatch={slotId:"main",personIds:["face","heel"],winnerIds:["heel"],
  crowdResponse:76,ratingStars:3.75,audienceReaction:{taste:"STORIES",reason:"UNDERDOG",investment:67,
   performers:[{personId:"face",kind:"RALLY"}]}};
 const evidence=deriveCertifiedOvernessChanges([match],[]);
 const settle=(week:number)=>withWorldTransaction(db.pool,tx=>settleCrowdFollowing(tx,{...scope,week},evidence));
 const read=async (weekIndex:number)=>withWorldTransaction(db.pool,tx=>tx.query<{
  promotion_id:string;score:number;support:number;resistance:number;
 }>(`SELECT f.promotion_id,${crowdFollowingSql("f","$2::integer")} AS score,f.support,f.resistance
   FROM ppw_crowd_following f WHERE f.world_id=$1 AND f.person_id='face'`,[world,weekIndex]));
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:world,name:"Crowd following",seed:15,rulesetVersion:"test"});
   await addPromotion(tx,world,{id:"home",name:"Home",tier:"LOCAL"});
   await addPromotion(tx,world,{id:"rival",name:"Rival",tier:"LOCAL"});
   await tx.query("INSERT INTO ppw_people(world_id,person_id,name) VALUES($1,'face','Face'),($1,'heel','Heel')",[world]);
  });
  await settle(1);
  const [first]=await read(1);
  await settle(1);
  assert.deepEqual(await read(1),[first],"Another show in the same week gives no repeated boost");
  assert.equal((await read(0))[0]!.score,0,"Current-week results cannot affect another show in that week");
  await settle(2);
  assert.deepEqual(await read(1),[first],"The TV result leaves prior-week demand intact for PPV");
  const after=await read(2);
  assert.ok(after[0]!.score>=1.45);
  assert.deepEqual(after.map(x=>x.promotion_id),["home"]);
  assert.ok((await read(10))[0]!.score<.3,"Quiet weeks cool demand without writing state");
  await assert.rejects(settle(1),/newer certified week/);
  assert.deepEqual(await read(2),after);
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("DELETE FROM ppw_people WHERE world_id=$1",[world]);
   await tx.query("DELETE FROM ppw_promotions WHERE world_id=$1",[world]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[world]);
  }).finally(()=>db.close());
 }
});

test("ordinary credit tapers, established attraction survives a quiet spell, and fresh standout bookings can reach 100",{
 skip:!url?"Disposable PostgreSQL required":false},async()=>{
 const world="overness-curve-"+randomUUID(),db=postgresPool(url!,3);
 const match={slotId:"main",personIds:["prospect","star"],crowdResponse:81,ratingStars:4,
  audienceReaction:{taste:"STORIES" as const,reason:"STYLE_FIT" as const,investment:72}};
 const settle=async (beat:CertifiedOvernessMatch)=>{
  const changes=deriveCertifiedOvernessChanges([beat],[]);
  await withWorldTransaction(db.pool,tx=>settleCertifiedTalentOvernessInTransaction(tx,world,changes));
  return withWorldTransaction(db.pool,tx=>tx.query<{
   person_id:string;overness:number;popularity:number;recognition:number;momentum:number;
  }>(`SELECT person_id,overness,popularity,recognition,momentum FROM ppw_people
   WHERE world_id=$1 ORDER BY person_id`,[world]));
 };
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:world,name:"Overness progression",seed:15,rulesetVersion:"test"});
   await tx.query(`INSERT INTO ppw_people
    (world_id,person_id,name,career_stage,overness,popularity,recognition,momentum)
    VALUES($1,'inactive','Inactive','VETERAN',82,80,84,55),
     ($1,'prospect','Prospect','PROSPECT',54,47,42,62),
     ($1,'star','Star','SPECIAL_ATTRACTION',97,90,92,77)`,[world]);
  });
  const [inactive,prospect,star]=await settle(match);
  assert.ok(prospect!.overness>55);
  assert.equal(star!.overness,97,"Ordinary appearances cannot farm the top of the scale");
  const [,quietProspect,quietStar]=await settle({...match,crowdResponse:30,ratingStars:2});
  assert.ok(quietProspect!.overness<prospect!.overness);
  assert.ok(quietStar!.overness<97&&quietStar!.overness>96);
  const stale={...match,crowdResponse:72,audienceReaction:{...match.audienceReaction,
   reason:"FAMILIAR" as const,investment:53}};
  const [,,firstStale]=await settle(stale);
  const [,,secondStale]=await settle(stale);
  assert.ok(secondStale!.overness<firstStale!.overness&&firstStale!.overness<quietStar!.overness);
  const reinvented={...match,crowdResponse:99,ratingStars:5,
   audienceReaction:{...match.audienceReaction,reason:"ESCALATION" as const,investment:86}};
  const [,,recovered]=await settle(reinvented);
  assert.ok(recovered!.overness>secondStale!.overness);
  await settle(reinvented);
  await settle(reinvented);
  const [stillInactive,,peak]=await settle(reinvented);
  assert.deepEqual(stillInactive,inactive);
  assert.deepEqual(peak,{...star,overness:100});
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("DELETE FROM ppw_people WHERE world_id=$1",[world]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[world]);
  }).finally(()=>db.close());
 }
});
