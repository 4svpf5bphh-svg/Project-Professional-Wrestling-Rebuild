import {randomUUID} from "node:crypto";
import {resolve} from "node:path";
import {expect,test} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import {seedFidelityWorld} from "../fixtures/mpr81-world.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId} from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Disposable PostgreSQL only");
test.describe.configure({mode:"parallel"});

test("signed Backstage rest omits a wrestler after an agreed rest discussion",async({page})=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const worldId="phone-rest-"+randomUUID(),db=postgresPool(database);
 await seedFidelityWorld(db.pool,worldId);
 await withWorldTransaction(db.pool,tx=>tx.query(`
  UPDATE ppw_people p SET fatigue=48,career_stage='VETERAN'
  WHERE p.world_id=$1 AND EXISTS(SELECT FROM ppw_contracts c
   WHERE (c.world_id,c.person_id)=(p.world_id,p.person_id) AND c.promotion_id=$2)
 `,[worldId,promotionId]));
 const host=await startMilestone8Host(resolve("."),database,worldId);
 try{
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto(host.origin+"/#/home");
  await page.getByLabel("Player ID").fill(managerId);
  await page.getByLabel("Private access code").fill(accessCode);
  await page.getByRole("button",{name:"Sign in",exact:true}).click();
  await expect(page.locator(".ppw-home-priorities")).toBeVisible();
  const session=await (await page.request.get(host.origin+"/api/session")).json();
  const headers={origin:host.origin,"x-ppw-csrf":session.csrfToken};
  const rpc=async(method:string,fields:Record<string,unknown>={})=>{
   const response=await page.request.post(host.origin+"/api/card",{
    headers,data:{worldId,promotionId,showId:"tv-1",method,...fields},
   });
   expect(response.status(),method).toBe(200);
   return response.json();
  };
  const {worldRevision}=await rpc("load");
  const cast=(preview:{matches:{payload:{participants:{personId:string}[]}}[]})=>
   preview.matches.flatMap(match=>match.payload.participants.map(person=>person.personId));
  const initial=await rpc("previewHeadBooker",{requestId:randomUUID(),expectedRevision:worldRevision});
  const [wrestler]=cast(initial);
  expect(wrestler).toBeTruthy();
  const command={requestId:randomUUID(),expectedRevision:worldRevision,personId:wrestler,weeks:2};
  const rest=await rpc("backstageRest",command);
  expect(rest).toMatchObject({status:"APPLIED",result:{agreed:true,decision:"AGREE_REST",dueWeekIndex:2}});
  expect(await rpc("backstageRest",command)).toMatchObject({status:"REPLAYED",result:rest.result});
  const next=await rpc("previewHeadBooker",{requestId:randomUUID(),expectedRevision:rest.revision});
  expect(cast(next).length).toBeGreaterThan(0);
  expect(cast(next)).not.toContain(wrestler);
  expect(host.providerRequests).toBe(0);
 }finally{await host.close();await db.close();}
});
