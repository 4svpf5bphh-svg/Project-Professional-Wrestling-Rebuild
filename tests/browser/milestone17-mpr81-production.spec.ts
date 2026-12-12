import {randomUUID} from "node:crypto";
import {resolve} from "node:path";
import {expect,test} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import {PRODUCTION_LEVELS} from "../../src/domain/staff-production.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,seedMilestone8World}
 from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use disposable signed host.");
// Each case needs its own host configuration and World.
test.describe.configure({mode:"parallel"});
for(const level of PRODUCTION_LEVELS)test("signed production through settlement "+level,async({page})=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const worldId="production-"+randomUUID(),db=postgresPool(database);
 await seedMilestone8World(db.pool,worldId,{commercial:true});
 const host=await startMilestone8Host(resolve("."),database,worldId);
 try{
  await page.goto(host.origin+"/#/home");
  await page.getByLabel("Player ID").fill(managerId);
  await page.getByLabel("Private access code").fill(accessCode);
  const button=(name:string)=>page.getByRole("button",{name,exact:true}).first();
  await button("Sign in").click();
  await expect(page.getByRole("navigation",{name:"Promotion navigation"})).toBeVisible();
  const session=await (await page.request.get(host.origin+"/api/session")).json();
  const headers={origin:host.origin,"x-ppw-csrf":session.csrfToken};
  const call=async(method:string,fields:Record<string,unknown>={})=>page.request.post(host.origin+"/api/card",
   {headers,data:{method,worldId,promotionId,showId:"tv-1",requestId:randomUUID(),...fields}});
  const input={year:1,week:1,day:3,draftId:"tv-1",venueId:"arena-0",marketId:"home",eventType:"REGULAR",
   ticketStrategy:"STANDARD",showSeriesId:promotionId+"-flagship"};
  const revision=async()=>(await (await call("load")).json()).worldRevision;
  expect((await call("planShow",{...input,productionLevel:"VIP",expectedRevision:await revision()})).status()).toBe(400);
  await page.goto(host.origin+"/#/planner");
  const production=page.getByLabel("Show production");
  const change=page.getByRole("button",{name:"Change venue / date"});
  const save=async()=>{
   await production.selectOption(level);
   const quote=await page.locator(".ppw-planner-finance-figures").innerText();
   await button("Save show").click();
   await expect(production).toHaveCount(0);
   await page.reload();
   return quote;
  };
  await button("Plan Ascension").click();
  const created=await save();
  await change.nth(3).click();
  await expect(production).toHaveValue(level);
  await expect(page.locator(".ppw-planner-finance-figures")).toHaveText(created,{useInnerText:true});
  await button("Cancel").click();
  await change.first().click();
  await expect(production).toHaveValue("STANDARD");
  const quote=await save();
  const legacy=await call("planShow",{...input,expectedRevision:await revision()});
  expect(await legacy.json()).toMatchObject({status:"APPLIED"});
  await page.reload();
  await change.first().click();
  await expect(production).toHaveValue(level);
  await expect(page.locator(".ppw-planner-finance-figures")).toHaveText(quote,{useInnerText:true});
  const cost=Number((await page.getByText("Of which production").locator("+ dd").innerText()).replace(/\D/g,""));
  const participants=["alex-shelley","chris-sabin"].map(personId=>({personId,contractId:"deal-"+personId}));
  const saved=await (await call("save",{expectedRevision:await revision(),runningOrder:["match"],segments:[],
   matches:[{slotId:"match",payload:{matchType:"SINGLES",family:"INDIVIDUAL",participants,
    sides:participants.map((person,i)=>({sideId:i?"B":"A",participants:[person]})),
    scriptedWinnerSide:"B",plannedFinish:"CLEAN_PIN",intent:"COMPETITIVE",plannedLengthMinutes:14}}]})).json();
  expect(saved).toMatchObject({status:"APPLIED"});
  const ready=await (await call("ready",{expectedRevision:saved.revision,confirmReadyToRun:true})).json();
  expect(ready).toMatchObject({status:"APPLIED"});
  for(let batch=0;batch<12;batch++){
   const result=await page.request.post(host.origin+"/api/playtest-week",{headers,data:{confirm:"ADVANCE_SHARED_WORLD",year:1,week:1}});
   const body=await result.json();
   expect(result.ok(),body.error).toBeTruthy();
   if(body.status!=="LIMIT_REACHED")break;
  }
  const rows=await withWorldTransaction(db.pool,tx=>tx.query(`SELECT coalesce(d.production_level,'STANDARD') level,
   e.production_cost::int cost FROM ppw_show_economics e JOIN ppw_booking_drafts d ON d.world_id=e.world_id
   AND d.draft_id=e.show_id WHERE e.world_id=$1 AND e.show_id='tv-1'`,[worldId]));
  console.log(level,cost,rows);
  expect(rows).toEqual([{level,cost}]);
  expect(host.providerRequests).toBe(0);
 }finally{await host.close();await db.close();}
});
