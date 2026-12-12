import {randomUUID} from "node:crypto";
import {resolve} from "node:path";
import {expect,test,type Page} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import {seedFidelityWorld} from "../fixtures/mpr81-world.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,rivalManagerId,rivalPromotionId}
 from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use migrated disposable PostgreSQL.");
test("two signed managers retain sealed terms across stale revisions and a lost receipt",async({page,browser})=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const worldId="fidelity-"+randomUUID(),db=postgresPool(database);
 await seedFidelityWorld(db.pool,worldId);
 const host=await startMilestone8Host(resolve("."),database,worldId);
 const other=await browser.newContext({ignoreHTTPSErrors:true});
 const rival=await other.newPage();
 const signIn=async(p:Page,id:string)=>{
  await p.goto(host.origin+"/#/home");
  await p.getByLabel("Player ID").fill(id);
  await p.getByLabel("Private access code").fill(accessCode);
  await p.getByRole("button",{name:"Sign in",exact:true}).click();
  await expect(p.getByRole("navigation",{name:"Promotion navigation"})).toBeVisible();
  return {origin:host.origin,"x-ppw-csrf":(await (await p.request.get(host.origin+"/api/session")).json()).csrfToken};
 };
 try{
  await signIn(page,managerId);
  const headers=await signIn(rival,rivalManagerId);
  const act=(method:string,fields:Record<string,unknown>={})=>rival.request.post(host.origin+"/api/card",
   {headers,data:{worldId,method,promotionId:rivalPromotionId,showId:"atlas-1",...fields}});
  expect((await act("lockerRoom",{promotionId})).ok()).toBe(false);
  expect(await (await act("lockerRoom")).json()).toMatchObject({ties:[],projects:[]});
  const revise=async()=>{
   const draft=await (await act("load")).json();
   const result=await act("planShow",{year:1,week:1,day:5,draftId:"atlas-1",venueId:"arena-1",marketId:"home",
    eventType:"REGULAR",ticketStrategy:"STANDARD",showSeriesId:rivalPromotionId+"-flagship",
    expectedRevision:draft.worldRevision,requestId:randomUUID()});
   expect(await result.json()).toMatchObject({status:"APPLIED"});
  };
  const button=(name:string)=>page.getByRole("button",{name,exact:true}).first();
  await page.goto(host.origin+"/#/backstage");
  await button("Locker Room").tap();
  const room=page.locator(".ppw-backstage-locker");
  await expect(room).toContainText("With Chris Sabin · Trust 78");
  await expect(room).toContainText("Mentor: AJ Styles");
  await room.locator("[data-talk='chris-sabin']").first().click();
  await button("Back to Locker Room").click();
  await expect(room).toContainText("Awaiting reply");
  await page.goto(host.origin+"/#/roster");
  const joe=page.locator(".ppw-directory-list .ppw-wrestler-card").filter({hasText:"Samoa Joe"}).first();
  await joe.click();
  const dialog=page.getByRole("dialog",{name:"Wrestler dossier"});
  await button("Character").click();
  await dialog.getByText("Signature moves & finishers",{exact:true}).click();
  const moves=dialog.getByLabel("Signature moves (one move per line)");
  await moves.fill("Island Driver");
  await button("Save move names").click();
  await expect(dialog.locator(".ppw-profile-message").first()).toBeVisible();
  await dialog.getByRole("button",{name:"‹ Back"}).click();
  await joe.click();
  await button("Character").click();
  await dialog.getByText("Signature moves & finishers",{exact:true}).click();
  await expect(moves).toHaveValue("Island Driver");
  await page.goto(host.origin+"/#/business-territories");
  await page.getByText("Touring strategy",{exact:true}).click();
  await button("Compare the next four weeks").click();
  for(const route of ["Home residency","Regional circuit","National touring"]){
   await button(route).click();
   const totals=new Set<string>();
   for(const scenario of ["Cautious","Expected","Strong"]){
    await page.locator(".ppw-event-options button").filter({hasText:scenario}).click();
    await expect(page.getByText(scenario+" net",{exact:true})).toBeVisible();
    await expect(page.getByText("Break-even tickets",{exact:true}).first()).toBeVisible();
    totals.add(await button(route).innerText());
   }
   expect(totals.size).toBe(3);
  }
  await page.goto(host.origin+"/#/finances");
  await page.getByText("Investment",{exact:true}).first().click();
  await button("Compare next draft").click();
  for(const level of ["Lean","Standard","Premium"]){
   await page.locator(".ppw-event-options button").filter({hasText:level}).click();
   await expect(page.getByText(level+" production",{exact:true})).toBeVisible();
  }
  await page.goto(host.origin+"/#/market");
  const calls:{requestId:string;terms:unknown}[]=[];
  await page.route("**/api/card",async route=>{
   const data=route.request().postDataJSON();
   if(data.method==="submitContractOffer"){
    calls.push(data);
    if(calls.length===3){
     const sent=await route.fetch();
     expect(await sent.json()).toMatchObject({status:"APPLIED"});
     await route.abort();return;
    }
   }
   await route.continue();
  });
  const entry=page.locator(".ppw-directory-card").filter({hasText:"Wrestler 1-10"}).first();
  await entry.getByRole("button",{name:"Make contract offer"}).click();
  await button("Customise this offer").click();
  await page.getByLabel("Signing bonus ($)").fill("1300");
  for(const label of ["Submit offer","Reconfirm offer"]){
   await revise();
   await button(label).click();
   await expect(page.locator(".ppw-offer-notice")).toContainText("World changed");
   await expect(page.getByLabel("Signing bonus ($)")).toHaveValue("1300");
  }
  await button("Reconfirm offer").click();
  await expect(page.locator(".ppw-offer-notice")).toContainText("Network unavailable");
  await button("Reconfirm offer").click();
  await expect(page.getByText(/Offer sent/)).toBeVisible();
  expect(calls).toHaveLength(4);
  expect(new Set(calls.map(x=>x.requestId)).size).toBe(3);
  expect(calls[3].requestId).toBe(calls[2].requestId);
  for(const call of calls)expect(call.terms).toEqual(calls[0].terms);
  const rows=await withWorldTransaction(db.pool,tx=>tx.query(`SELECT count(*)::int AS offers FROM ppw_contract_offers
   WHERE world_id=$1 AND promotion_id=$2 AND person_id='talent-1-10'`,[worldId,promotionId]));
  expect(rows).toEqual([{offers:1}]);
  expect(host.providerRequests).toBe(0);
 }finally{await other.close();await host.close();await db.close();}
});
