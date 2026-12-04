import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {postgresPool} from "../src/db/postgres.js";
import {withWorldTransaction} from "../src/db/transaction.js";
import {createWorld,addPromotion} from "../src/db/world-operations.js";
import {settleLivingWrestlerCareers} from "../src/db/living-world-career-settlement.js";
import {settleLivingMorale,settleAnnualLivingTalentTrust}
 from "../src/db/living-world-morale.js";
import {settleLivingPromotionSurvival,settleAnnualPromotionScale}
 from "../src/db/living-world-promotions.js";
import {validatePortablePersona} from "../src/domain/portable-persona.js";
import {MeasuredQuerySession} from "../src/db/query-meter.js";
const url=process.env.PPW_NEON_TEST_URL;
/** This is a disposable 156-week relational lifecycle replay, not a mock
 * player session. Existing certified-card and World Lock suites independently
 * cover match authorship, simultaneous managers, finish and replay guarantees.
 */
test("two independently owned promotions survive 26/52 weeks and 3 years of evolving talent",{
 skip:!url?"No disposable PostgreSQL":false
},async()=>{
 const db=postgresPool(url!,3),world="living-"+randomUUID();
 const players=["human-1-"+randomUUID(),"human-2-"+randomUUID()];
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:world,name:"Disposable Living World",seed:67,rulesetVersion:"test"});
   await tx.query(`INSERT INTO ppw_markets(world_id,market_id,name,
    audience_potential,wrestling_interest,spending_index)
    VALUES($1,'territory','Territory',65,70,100)`,[world]);
   for(const [id,tier] of [["human-one","LOCAL"],["human-two","INDEPENDENT"],
    ["computer","LOCAL"]] as const)await addPromotion(tx,world,{
     id,name:id,tier});
   await tx.query(`UPDATE ppw_promotions SET
    home_market_id='territory',management_mode=CASE WHEN promotion_id='computer'
     THEN 'AI' ELSE 'HUMAN' END,
    event_cadence_weeks=2,weekly_fixed_overhead=12000,
    weekly_media_income=0,weekly_sponsor_income=0,
    financial_distress='CRISIS',cash=0,media_reach=20
    WHERE world_id=$1`,[world]);
   await tx.query(`UPDATE ppw_worlds SET talent_population_target=24
    WHERE world_id=$1`,[world]);
   for(const player of players){
    await tx.query("INSERT INTO ppw_players(player_id) VALUES($1)",[player]);
    await tx.query(`INSERT INTO ppw_memberships(world_id,player_id,status)
     VALUES($1,$2,'ACTIVE')`,[world,player]);
   }
   await tx.query(`INSERT INTO ppw_promotion_controls(world_id,player_id,promotion_id)
    VALUES($1,$2,'human-one'),($1,$3,'human-two')`,[world,...players]);
   await tx.query(`INSERT INTO ppw_promotion_market_states(world_id,promotion_id,market_id,
    awareness,live_strength,loyalty)
    SELECT world_id,promotion_id,'territory',40,35,30 FROM ppw_promotions
    WHERE world_id=$1`,[world]);
   const people=Array.from({length:24},(_,i)=>({id:"living-person-"+i,
    name:"Veteran "+i,age:i<20?74:25,experience:i<20?80:25,
    wear:i<20?98:8,popularity:i<20?25:18,recognition:i<20?30:15,
    stage:i<20?"VETERAN":"PRIME",
    promotion:i<12?"human-one":i<22?"human-two":"computer"}));
   await tx.query(`
    INSERT INTO ppw_people(world_id,person_id,name,career_stage,
     biological_age,career_experience,development_aptitude,
     popularity,recognition,wear,fatigue,morale,momentum,
     in_ring_quality,match_craft,presentation,stamina,safety,
     contract_priorities,status)
    SELECT $1,x.id,x.name,x.stage,x.age,x.experience,70,
     x.popularity,x.recognition,x.wear,0,62,45,65,65,65,70,70,
     '{"money":50,"role":50,"prestige":50,"schedule":50,"loyalty":50,"exposure":50}'::jsonb,
     'ACTIVE'
    FROM jsonb_to_recordset($2::jsonb) x(
     id text,name text,stage text,age double precision,experience double precision,
     popularity double precision,recognition double precision,wear double precision)`,
    [world,JSON.stringify(people)]);
   await tx.query(`
    INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,
     status,family,start_week_index,expires_week_index,weekly_guarantee,
     remaining_dates,role_expectation)
    SELECT $1,'contract-'||x.id,x.id,x.promotion,'SIGNED','EXCLUSIVE',0,255,
     1000,NULL,'REGULAR'
    FROM jsonb_to_recordset($2::jsonb) x(id text,promotion text)`,
    [world,JSON.stringify(people)]);
  });
  let generated=0,retired=0;
  const measured=new MeasuredQuerySession("certified-living-world-week");
  for(let index=0;index<156;index++){
   const year=Math.floor(index/52)+1,week=index%52+1;
   const output=await withWorldTransaction(db.pool,async tx=>{
    const measuredTx=index===1?{
     query:<T extends Record<string,unknown>>(sql:string,args:readonly unknown[])=>
      measured.execute(()=>tx.query<T>(sql,args))
    }:tx;
    const survival=await settleLivingPromotionSurvival(measuredTx,world,year,week);
    const careers=await settleLivingWrestlerCareers(measuredTx,world,year,week);
    await settleLivingMorale(measuredTx,world,year,week);
    if(week===52){
     await settleAnnualLivingTalentTrust(measuredTx,world,year,week);
     await settleAnnualPromotionScale(measuredTx,world,year,week);
    }
    return {survival,careers};
   });
   retired+=output.careers.retired;generated+=output.careers.generated;
   if(index===25||index===51||index===155){
    const progress=await withWorldTransaction(db.pool,tx=>tx.query<{
     active:number;generated:number;retired:number;owned:number;dormant:number
    }>(`
     SELECT
      (SELECT count(*)::integer FROM ppw_people
       WHERE world_id=$1 AND status<>'RETIRED') AS active,
      (SELECT count(*)::integer FROM ppw_people
       WHERE world_id=$1 AND generated_talent) AS generated,
      (SELECT count(*)::integer FROM ppw_people
       WHERE world_id=$1 AND status='RETIRED') AS retired,
      (SELECT count(*)::integer FROM ppw_promotion_controls
       WHERE world_id=$1 AND active) AS owned,
      (SELECT count(*)::integer FROM ppw_promotions
       WHERE world_id=$1 AND lifecycle='DORMANT') AS dormant`,[world]));
    assert.equal(progress[0]!.owned,2,"Neither human manager can be deposed");
    assert.ok(progress[0]!.active>=23,"Two prospects restore original 96% floor");
    if(index===155){
     assert.ok(progress[0]!.retired>0,"Old and worn careers change over multiple years");
     assert.ok(progress[0]!.generated>0,"Fictional next generation replaces veterans");
     assert.equal(progress[0]!.dormant,1,"AI insolvency can suspend operations");
    }
   }
  }
  const metrics=measured.assertBudget({maxQueries:12,maxResultBytes:24000});
  console.log("PPW 24-person certified career/morale SQL measurement: "+JSON.stringify(metrics));
  assert.ok(metrics.queryCount>=4,"One measured World week does actual relational work");
  assert.ok(generated>=1&&retired>=1);
  const status=await withWorldTransaction(db.pool,tx=>tx.query<{
   person_id:string;name:string;persona:unknown;gimmick:string;
  }>(`SELECT p.person_id,p.name,persona.persona,p.portable_gimmick_id AS gimmick
    FROM ppw_people p JOIN ppw_portable_personas persona
     ON persona.world_id=p.world_id AND persona.person_id=p.person_id
    WHERE p.world_id=$1 AND p.generated_talent ORDER BY p.person_id`,[world]));
  assert.equal(status.length,generated);
  for(const row of status){
   const identity=validatePortablePersona(row.persona,row.name);
   assert.equal(identity.gimmickId,row.gimmick);
   assert.ok(identity.signatureMoves.length>0&&identity.finishingMoves.length>0);
   assert.ok(identity.primaryStyle);
  }
  const publicEvents=await withWorldTransaction(db.pool,tx=>tx.query<{
   event_type:string;n:number
  }>(`SELECT event_type,count(*)::integer AS n FROM ppw_ledger_events
   WHERE world_id=$1 GROUP BY event_type`,[world]));
  const news=new Map(publicEvents.map(x=>[x.event_type,x.n]));
  assert.ok((news.get("WRESTLER_RETIRED")??0)>=1);
  assert.ok((news.get("WRESTLER_DEBUTED")??0)>=1);
  assert.ok((news.get("PROMOTION_ENTERED_DORMANCY")??0)>=1);
  const release=await withWorldTransaction(db.pool,tx=>tx.query(`
   SELECT p.cash, (SELECT count(*) FROM ppw_contracts c
    WHERE c.world_id=p.world_id AND c.promotion_id=p.promotion_id
     AND c.status='TERMINATED') AS released,
    (SELECT sum((e.payload->>'settlement')::bigint) FROM ppw_ledger_events e
     WHERE e.world_id=p.world_id AND e.event_type='CONTRACT_TERMINATED_DURING_RESTRUCTURING'
      AND e.payload->>'promotionId'=p.promotion_id) AS settlement
   FROM ppw_promotions p WHERE p.world_id=$1 AND p.promotion_id='computer'`,[world]));
  assert.deepEqual(release,[{cash:"-2000",released:"2",settlement:"2000"}],
   "Dormancy pays the original release settlement exactly once");
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const name of [
    "ppw_promotion_talent_trust","ppw_promotion_survival","ppw_ledger_events",
    "ppw_portable_persona_history","ppw_portable_personas",
    "ppw_contract_renewal_proposals","ppw_contract_offers","ppw_contracts",
    "ppw_medical_absences","ppw_tag_team_members","ppw_people",
    "ppw_promotion_controls","ppw_memberships",
    "ppw_promotion_market_states","ppw_promotions","ppw_markets"])
    await tx.query("DELETE FROM "+name+" WHERE world_id=$1",[world]);
   await tx.query("DELETE FROM ppw_players WHERE player_id=ANY($1::text[])",[players]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[world]);
  }).finally(()=>db.close());
 }
});


test("643-person weekly career/morale settlement stays one bounded batch without polling",{
 skip:!url?"No disposable PostgreSQL":false
},async()=>{
 const db=postgresPool(url!,2),world="living-budget-"+randomUUID();
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:world,name:"643-person career budget",seed:643,
    rulesetVersion:"test"});
   await tx.query(`
    INSERT INTO ppw_people(world_id,person_id,name,status,career_stage,
     biological_age,career_experience,development_aptitude,wear,
     recognition,popularity,momentum,fatigue,morale,
     in_ring_quality,match_craft,presentation,stamina,safety)
    SELECT $1,'budget-'||n,'Budget person '||n,'ACTIVE',
     CASE WHEN n<=50 THEN 'VETERAN' ELSE 'PRIME' END,
     CASE WHEN n<=50 THEN 43.0 ELSE 29.0 END,60,65,12,
     48,42,50,0,72,62,60,63,68,70
    FROM generate_series(1,643) n`,[world]);
  });
  const meter=new MeasuredQuerySession("643-person-certified-weekly-career-morale");
  let requestBytes=0;
  const result=await withWorldTransaction(db.pool,async tx=>{
   const wrapped={
    query:async<T extends Record<string,unknown>>(sql:string,args:readonly unknown[])=>{
     requestBytes+=Buffer.byteLength(JSON.stringify(args),"utf8");
     return meter.execute(()=>tx.query<T>(sql,args));
    }
   };
   const career=await settleLivingWrestlerCareers(wrapped,world,1,2);
   const morale=await settleLivingMorale(wrapped,world,1,2);
   return {career,morale};
  });
  assert.equal(result.career.evolved,643);
  assert.equal(result.career.missingOriginal,0);
  assert.equal(result.morale.evaluated,643);
  const metrics=meter.assertBudget({maxQueries:6,maxResultBytes:400_000});
  assert.ok(requestBytes<=350_000,
   "World-week batch parameters must not exceed 350 kB of encoded request JSON");
  console.log("PPW 643-person career/morale application SQL budget: "+
   JSON.stringify({...metrics,requestParameterBytes:requestBytes}));
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_ledger_events","ppw_promotion_talent_trust",
    "ppw_promotion_survival","ppw_people"])
    await tx.query("DELETE FROM "+table+" WHERE world_id=$1",[world]);
   await tx.query("DELETE FROM ppw_worlds WHERE world_id=$1",[world]);
  }).finally(()=>db.close());
 }
});

test("prospects continue at the original identity limit and through a century-old World with retired records",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const world="career-archive-"+randomUUID(),db=postgresPool(url!,2);
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:world,name:"Century of wrestling",seed:204,rulesetVersion:"test"});
   await tx.query("UPDATE ppw_worlds SET talent_population_target=6 WHERE world_id=$1",[world]);
   await tx.query("INSERT INTO ppw_markets(world_id,market_id,name,audience_potential,wrestling_interest,spending_index) VALUES($1,'territory','Territory',65,70,100)",[world]);
   await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,status)
    SELECT $1,'former-'||i,'Retired wrestler '||i,'RETIRED'
    FROM generate_series(1,2500) i`,[world]);
   await addPromotion(tx,world,{id:"historic",name:"Historic Wrestling",tier:"LOCAL"});
   await tx.query(`INSERT INTO ppw_championships(world_id,promotion_id,championship_id,name,division,status,prestige)
    VALUES($1,'historic','historic-title','Historic Championship','SINGLES','ACTIVE',55)`,[world]);
   await tx.query(`INSERT INTO ppw_championship_reigns(world_id,promotion_id,championship_id,reign_id,
    holder_type,person_id,status,start_week_index,ended_week_index,defenses)
    VALUES($1,'historic','historic-title','historic-reign','PERSON','former-1','ENDED',0,5,2)`,[world]);
   await tx.query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,status)
    VALUES($1,'historic-card','historic',1,5,'SUBMITTED')`,[world]);
   await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,
    resolution_id,crowd_response,receipt_json,receipt_digest)
    VALUES($1,'historic','historic-card',1,5,'historic-receipt',75,'{}',repeat('a',64))`,[world]);
   await tx.query(`INSERT INTO ppw_completed_show_matches(world_id,show_id,match_id,position,
    crowd_response,actual_finish,actual_winner_side)
    VALUES($1,'historic-card','historic-match',0,75,'CLEAN_PIN','A')`,[world]);
   await tx.query(`INSERT INTO ppw_individual_field_career_effects(world_id,show_id,match_id,person_id,
    actual_winner_side,performer_side,won,before_stats,after_stats)
    VALUES($1,'historic-card','historic-match','former-1','A','A',true,'{}','{}')`,[world]);
  });
  const read=(sql:string)=>withWorldTransaction(db.pool,tx=>tx.query(sql,[world]));
  const historySql=`SELECT to_jsonb(p) AS identity,to_jsonb(r) AS reign,
   to_jsonb(c) AS result,to_jsonb(e) AS record
   FROM ppw_people p JOIN ppw_championship_reigns r USING(world_id,person_id)
   JOIN ppw_individual_field_career_effects e USING(world_id,person_id)
   JOIN ppw_completed_shows c USING(world_id,show_id)
   WHERE p.world_id=$1 AND p.person_id='former-1'`;
  const retiredIdentity=await read(historySql);
  assert.equal(retiredIdentity.length,1);
  const settle=(year:number,week:number)=>withWorldTransaction(db.pool,
   tx=>settleLivingWrestlerCareers(tx,world,year,week));
  assert.deepEqual(await settle(100,51),{evolved:0,missingOriginal:0,retired:0,generated:2});
  await read(`INSERT INTO ppw_people(world_id,person_id,name,status)
   SELECT $1,'former-'||i,'Retired wrestler '||i,'RETIRED'
   FROM generate_series(2501,5200) i`);
  assert.deepEqual(await settle(100,52),{evolved:2,missingOriginal:0,retired:0,generated:2});
  assert.deepEqual(await settle(101,1),{evolved:4,missingOriginal:0,retired:0,generated:2});
  assert.deepEqual(await settle(101,2),{evolved:6,missingOriginal:0,retired:0,generated:0});
  assert.deepEqual(await read(`SELECT count(*) FILTER(WHERE p.status='RETIRED')::int AS retired,
   count(*) FILTER(WHERE p.generated_talent AND persona.persona IS NOT NULL)::int AS prospects
   FROM ppw_people p LEFT JOIN ppw_portable_personas persona USING(world_id,person_id)
   WHERE p.world_id=$1`),[{retired:5200,prospects:6}]);
  assert.deepEqual(await read(historySql),retiredIdentity);
 }finally{await db.close();}
});

test("active Legends do not mask regular-talent depletion below the 96% population floor",{
 skip:!url?"No disposable PostgreSQL":false,
},async()=>{
 const world="career-legend-floor-"+randomUUID(),db=postgresPool(url!,2);
 try{
  await withWorldTransaction(db.pool,async tx=>{
   await createWorld(tx,{id:world,name:"Legend floor check",seed:312,rulesetVersion:"test"});
   await tx.query("UPDATE ppw_worlds SET talent_population_target=100 WHERE world_id=$1",[world]);
   await tx.query("INSERT INTO ppw_markets(world_id,market_id,name,audience_potential,wrestling_interest,spending_index) VALUES($1,'m0','Territory',65,70,100)",[world]);
   // 94 regular active wrestlers (< 96 floor) + 10 active Legends = 104 total alive.
   // Floor replenishment MUST still trigger because regular pool is 94 < 96.
   await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,status,career_stage,biological_age,
     career_experience,development_aptitude,wear,popularity,recognition,in_ring_quality,match_craft,safety,stamina,presentation)
    SELECT $1,'reg-'||i,'Regular '||i,'ACTIVE','PRIME',28,8,60,10,50,50,70,70,80,80,70 FROM generate_series(1,94) i`,[world]);
   await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,status,career_stage,biological_age,
     career_experience,development_aptitude,wear,popularity,recognition,in_ring_quality,match_craft,safety,stamina,presentation)
    SELECT $1,'legend:l-'||i,'Legend '||i,'ACTIVE','SPECIAL_ATTRACTION',46,24,40,20,85,90,78,84,82,70,88 FROM generate_series(1,10) i`,[world]);
  });
  const res=await withWorldTransaction(db.pool,tx=>settleLivingWrestlerCareers(tx,world,1,10));
  assert.equal(res.generated,2,"Regular pool below 96% target must replenish even when Legends push total alive above target");
 }finally{
  await withWorldTransaction(db.pool,async tx=>{
   for(const table of ["ppw_ledger_events","ppw_portable_personas","ppw_people","ppw_markets","ppw_worlds"])
    await tx.query(`DELETE FROM ${table} WHERE world_id=$1`,[world]);
  }).finally(()=>db.close());
 }
});
