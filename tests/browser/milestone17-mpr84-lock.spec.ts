import {randomUUID} from "node:crypto";
import {resolve} from "node:path";
import {expect,test,type APIRequestContext} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import {readCanonicalMatchLayout,requireSupportedScoringLayout} from "../../src/domain/match-sides.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,rivalManagerId,rivalPromotionId,seedMilestone8World} from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Disposable PostgreSQL only");
test("delegated shared lock · scarce venue, protected cast, manual priority and a legitimate off-week",async({playwright})=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const worldId="joint-"+randomUUID(),db=postgresPool(database);
 await seedMilestone8World(db.pool,worldId,{commercial:true,secondManager:true});
 const host=await startMilestone8Host(resolve("."),database,worldId);
 const sql=(query:string)=>withWorldTransaction(db.pool,tx=>tx.query(query,[worldId]));
 const clients:APIRequestContext[]=[];
 async function manager(playerId:string,company:string){
  const client=await playwright.request.newContext({baseURL:host.origin,ignoreHTTPSErrors:true,extraHTTPHeaders:{origin:host.origin}});
  clients.push(client);
  expect((await client.post("/api/auth",{data:{playerId,accessCode}})).ok()).toBeTruthy();
  const session=async()=>(await client.get("/api/session")).json();
  const headers={"x-ppw-csrf":(await session()).csrfToken};
  const send=async(method:string,fields:Record<string,unknown>={})=>client.post("/api/card",{headers,data:{
   method,worldId,promotionId:company,requestId:randomUUID(),expectedRevision:(await session()).overview.world.revision,...fields}});
  const card=async(method:string,fields:Record<string,unknown>={})=>{
   const response=await send(method,fields);
   expect(response.status(),method+" "+(await response.text()).slice(0,100)).toBe(200);
   return response.json();
  };
  const advance=async(week:number)=>{
   for(let step=0;step<16;step++){
    const res=await client.post("/api/playtest-week",{headers,data:{year:1,week,confirm:"ADVANCE_SHARED_WORLD"}});
    const body=await res.json();
    if(body.status==="PUBLISHED")return;
    expect(body.status,JSON.stringify(body)).toBe("LIMIT_REACHED");
   }
   throw Error("Did not publish");
  };
  const repeat=(week:number)=>client.post("/api/playtest-week",{headers,data:{year:1,week,confirm:"ADVANCE_SHARED_WORLD"}});
  return {card,send,advance,repeat};
 }
 try{
  const a=await manager(managerId,promotionId),b=await manager(rivalManagerId,rivalPromotionId);
  const policy={allowUnfinishedFallback:false,allowLogisticsFallback:false,permittedDays:[],permittedVenueIds:[],aiHeadBooker:true};
  expect((await a.card("staff")).aiHeadBooker).toBe(false);
  expect((await b.send("setStaffContinuity",{...policy,promotionId})).ok()).toBe(false);
  expect((await b.send("notebook",{promotionId})).ok()).toBe(false);
  const suggest=()=>a.card("previewHeadBooker",{showId:"tv-1"});
  await sql("UPDATE ppw_booking_drafts SET venue_id=NULL WHERE world_id=$1 AND draft_id='tv-1'");
  expect((await suggest()).reason).toMatch(/venue/);
  await sql("UPDATE ppw_booking_drafts SET venue_id='arena-0' WHERE world_id=$1 AND draft_id='tv-1'");
  await sql("UPDATE ppw_promotions SET cash=1 WHERE world_id=$1");
  expect((await suggest()).reason).toMatch(/budget/);
  await sql("UPDATE ppw_promotions SET cash=2400000 WHERE world_id=$1");
  await sql("UPDATE ppw_booking_drafts SET show_day=2 WHERE world_id=$1 AND draft_id='tv-1'");
  expect((await suggest()).reason).toMatch(/broadcast/);
  await sql("UPDATE ppw_booking_drafts SET show_day=3 WHERE world_id=$1 AND draft_id='tv-1'");
  await sql("UPDATE ppw_people SET status='INJURED' WHERE world_id=$1 AND person_id<>'alex-shelley'");
  expect((await suggest()).reason).toMatch(/eligible pair/);
  await sql("UPDATE ppw_people SET status='ACTIVE' WHERE world_id=$1");
  await sql("UPDATE ppw_contracts SET creative_control='FULL_APPROVAL' WHERE world_id=$1 AND person_id='chris-sabin'");
  await sql("UPDATE ppw_booking_drafts SET status='CANCELLED' WHERE world_id=$1 AND draft_id IN ('atlas-1','atlas-2','tv-1')");
  await sql("UPDATE ppw_show_series SET cadence_weeks=2 WHERE world_id=$1 AND promotion_id='promotion-010'");
  await sql("UPDATE ppw_commercial_deals SET airing_day=3 WHERE world_id=$1");
  await sql("UPDATE ppw_booking_drafts SET show_day=3 WHERE world_id=$1 AND draft_id='atlas-3'");
  await b.card("setStaffContinuity",policy);
  expect((await a.card("staff")).aiHeadBooker).toBe(false);
  await a.card("setStaffContinuity",policy);
  expect((await sql("SELECT phase FROM ppw_worlds WHERE world_id=$1"))[0]?.phase).toBe("OPEN");
  const index=host.samples.length;
  await a.advance(1);
  console.log("two automated",host.samples.slice(index).filter(x=>x.path.includes("playtest-week")));
  const shows=await sql(`SELECT d.venue_id,d.show_day,d.booking_origin,count(*) FILTER(WHERE s.kind='MATCH')::int n
   FROM ppw_booking_drafts d JOIN ppw_card_slots s USING(world_id,draft_id)
   WHERE world_id=$1 AND week=1 AND status='SUBMITTED' GROUP BY 1,2,3`);
  expect(shows).toHaveLength(2);
  expect(new Set(shows.map(s=>s.venue_id)).size).toBe(2);
  for(const show of shows){expect(show.show_day).toBe(3);expect(show.n).toBeGreaterThan(1);expect(show.booking_origin).not.toBe("STAFF_FALLBACK");}
  expect((await sql("SELECT status FROM ppw_backstage_requests WHERE world_id=$1 AND request_id='shelley-wants-a-match'"))[0]?.status).toBe("FULFILLED");
  expect((await sql("SELECT remaining_dates FROM ppw_contracts WHERE world_id=$1 AND person_id='chris-sabin'"))[0]?.remaining_dates).toBe(36);
  const showId="tv-2";
  const preview=await a.card("previewHeadBooker",{showId});
  const slot=preview.matches[0];
  const manual={showId,matches:[{...slot,slotId:"manual-lead"}],segments:[],runningOrder:["manual-lead"]};
  await a.card("save",manual);
  await a.card("ready",{showId});
  const before=(await a.card("load",{showId})).slots;
  expect(before).toHaveLength(1);
  // Give the PPV a rested, sustainable contender field around the
  // existing champion while keeping the already confirmed TV card.
  await sql(`UPDATE ppw_promotions SET ai_risk_tolerance=90,ai_match_quality_preference=60,ai_star_preference=40
   WHERE world_id=$1 AND promotion_id='promotion-009'`);
  await sql(`UPDATE ppw_people SET fatigue=5 WHERE world_id=$1
   AND person_id IN (SELECT person_id FROM ppw_contracts WHERE world_id=$1 AND promotion_id='promotion-009')`);
  await sql(`UPDATE ppw_contracts SET remaining_dates=5,expires_week_index=CASE WHEN person_id IN
   ('samoa-joe','aj-styles','kurt-angle','ricochet','will-ospreay') THEN 5 ELSE 51 END
   WHERE world_id=$1 AND promotion_id='promotion-009' AND person_id<>'chris-sabin'`);
  await a.advance(2);
  const certified=await sql(`SELECT s.payload,coalesce(s.payload->>'stipulation','STANDARD') stipulation,
   s.payload->>'championshipId' title
   FROM ppw_completed_show_matches m JOIN ppw_card_slots s
    ON s.world_id=m.world_id AND s.draft_id=m.show_id AND s.slot_id=m.match_id
   WHERE m.world_id=$1 AND m.show_id='the-lottery' ORDER BY m.position`);
  const formats=certified.map(({payload,...match})=>({...match,
   format:requireSupportedScoringLayout(readCanonicalMatchLayout(payload))}));
  expect(formats).toContainEqual({format:"TRIPLE_THREAT",stipulation:"STANDARD",title:null});
  expect(formats).toContainEqual({format:"SINGLES",stipulation:"STANDARD",title:"crown-world"});
  expect(await sql("SELECT slot_id FROM ppw_card_slots WHERE world_id=$1 AND draft_id='tv-2'")).toEqual([{slot_id:"manual-lead"}]);
  const events=await sql("SELECT show_id FROM ppw_completed_shows WHERE world_id=$1 AND week=2 ORDER BY show_id");
  expect(events.map(x=>x.show_id)).toEqual(["the-lottery","tv-2"]);
  expect((await sql("SELECT count(*)::int n FROM ppw_week_resolution_seals WHERE world_id=$1"))[0]?.n).toBe(2);
  const balances=()=>sql("SELECT person_id,remaining_dates FROM ppw_contracts WHERE world_id=$1 ORDER BY contract_id");
  const settled=await balances();
  const duplicate=await a.repeat(2);
  expect([200,409]).toContain(duplicate.status());
  expect(await balances()).toEqual(settled);
  expect((await sql("SELECT week,phase FROM ppw_worlds WHERE world_id=$1"))[0]).toMatchObject({week:3,phase:"OPEN"});
  const replay=await a.card("notebook");
  expect(replay.some((n:{type:string})=>n.type==="SINGLES")).toBe(true);
  const pairs=replay.filter((n:{people:unknown[]})=>n.people.length===2)
   .map((n:{type:string;people:{personId:string}[]})=>[n.type,...n.people.map(p=>p.personId).sort()].join("|"));
  expect(new Set(pairs).size).toBe(pairs.length);
  for(const [mgr,id] of [[a,"tv-3"],[b,"atlas-3"]] as const){
   const proposal=await mgr.card("previewHeadBooker",{showId:id});
   expect(proposal.reason).toBeUndefined();
   const {matches,segments,runningOrder}=proposal;
   await mgr.card("save",{showId:id,matches,segments,runningOrder});
   if(proposal.approvals){
    expect((await mgr.send("ready",{showId:id})).status()).toBe(400);
    const safe=matches.find((m:{payload:{participants:{personId:string}[]}})=>
     m.payload.participants.every(p=>p.personId!=="chris-sabin"));
    expect(safe).toBeDefined();
    await mgr.card("save",{showId:id,matches:[safe],segments:[],runningOrder:[safe.slotId]});
   }
   await mgr.card("ready",{showId:id});
  }
  expect(await sql("SELECT week,phase FROM ppw_worlds WHERE world_id=$1")).toEqual([{week:3,phase:"OPEN"}]);
  expect(await balances()).toEqual(settled);
  expect((await sql("UPDATE ppw_promotion_controls SET active=false WHERE world_id=$1 RETURNING ai_head_booker")).every(x=>x.ai_head_booker===false)).toBe(true);
  expect(host.providerRequests).toBe(0);
 }finally{
  for(const client of clients)await client.dispose();
  await host.close();await db.close();
 }
});
