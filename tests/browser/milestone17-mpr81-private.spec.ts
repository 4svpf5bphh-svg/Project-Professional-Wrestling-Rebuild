import {randomUUID} from "node:crypto";
import {resolve} from "node:path";
import {expect,test,type Page} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import {seedCommercialReview,seedFidelityWorld} from "../fixtures/mpr81-world.js";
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
  // Drop exactly one completed response at the fetch boundary. Aborting
  // WebKit's network request can trigger an engine-level transport retry.
  await page.addInitScript(()=>{
   const fetchFromHost=window.fetch.bind(window);
   let submits=0;
   window.fetch=async(input,options)=>{
    const response=await fetchFromHost(input,options);
    if(input==="/api/card"&&typeof options?.body==="string"&&
     JSON.parse(options.body).method==="submitContractOffer"&&++submits===3){
     const receipt=await response.json();
     document.documentElement.dataset.lostReceipt=receipt.status;
     throw new TypeError("Disconnected after commit");
    }
    return response;
   };
  });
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
  page.on("request",request=>{
   if(!request.url().endsWith("/api/card"))return;
   const data=request.postDataJSON();
   if(data.method==="submitContractOffer")calls.push(data);
  });
  const entry=page.locator(".ppw-directory-card").filter({hasText:"Wrestler 1-10"}).first();
  await entry.getByRole("button",{name:"Make contract offer"}).click();
  await button("Customise this offer").click();
  await page.getByLabel("Signing bonus ($)").fill("1300");
  for(const label of ["Submit offer","Reconfirm offer"]){
   await revise();
   const refreshed=page.waitForResponse(response=>response.url().endsWith("/api/card")&&
    response.request().postDataJSON().filter?.personId==="talent-1-10");
   await button(label).click();
   expect((await refreshed).ok()).toBe(true);
   await expect(page.locator(".ppw-offer-notice")).toContainText("World changed");
   await expect(page.getByLabel("Signing bonus ($)")).toHaveValue("1300");
  }
  await button("Reconfirm offer").click();
  await expect(page.locator(".ppw-offer-notice")).toContainText("Network unavailable");
  await expect(page.locator("html")).toHaveAttribute("data-lost-receipt","APPLIED");
  await button("Reconfirm offer").click();
  await expect(page.getByText(/Offer sent/)).toBeVisible();
  expect(calls).toHaveLength(4);
  expect(new Set(calls.map(x=>x.requestId)).size).toBe(3);
  expect(calls[3].requestId).toBe(calls[2].requestId);
  for(const call of calls)expect(call.terms).toEqual(calls[0].terms);
  const rows=await withWorldTransaction(db.pool,tx=>tx.query(`SELECT count(*)::int AS offers FROM ppw_contract_offers
   WHERE world_id=$1 AND promotion_id=$2 AND person_id='talent-1-10'`,[worldId,promotionId]));
  expect(rows).toEqual([{offers:1}]);
  // Loss of eligibility between opening a second proposal and submitting it.
  const second=page.locator(".ppw-directory-card").filter({hasText:"Wrestler 1-6"}).first();
  await second.getByRole("button",{name:"Make contract offer"}).click();
  await button("Customise this offer").click();
  await page.getByLabel("Signing bonus ($)").fill("900");
  await withWorldTransaction(db.pool,tx=>tx.query("UPDATE ppw_people SET status='RETIRED' WHERE world_id=$1 AND person_id='talent-1-6'",[worldId]));
  await revise();
  await button("Submit offer").click();
  await expect(page.locator(".ppw-offer-notice")).toContainText("can no longer be submitted");
  await expect(button("Reconfirm offer")).toBeDisabled();
  await expect(page.getByLabel("Signing bonus ($)")).toHaveValue("900");
  await button("Close proposal").click();
  await expect(second).toHaveCount(0);
  expect(calls).toHaveLength(5);
  await seedCommercialReview(db.pool,worldId);
  await page.goto(host.origin+"/#/commercials");
  const bid=button("Bid for next term");
  await expect(page.getByText("Weekly difference",{exact:true}).first()).toBeVisible();
  await bid.click();
  const confirmation=page.getByRole("dialog",{name:"Submit commercial offer?"});
  await expect(confirmation).toContainText("Current weekly income is $30,000.");
  await confirmation.getByRole("button",{name:"Cancel"}).click();
  await page.getByText("Sponsors",{exact:true}).first().click();
  await bid.click();
  await expect(confirmation).toContainText("Current weekly income is $2,500.");
  await confirmation.getByRole("button",{name:"Submit offer"}).click();
  await expect(page.getByText(/Sealed until World Lock/)).toBeVisible();
  await expect(bid).toHaveCount(0);
  await withWorldTransaction(db.pool,async tx=>{
   const offers=await tx.query("SELECT kind FROM ppw_sealed_commercial_offers WHERE world_id=$1",[worldId]);
   expect(offers).toEqual([{kind:"SPONSOR"}]);
   await tx.query("UPDATE ppw_sealed_commercial_offers SET status='EXPIRED' WHERE world_id=$1",[worldId]);
  });
  await page.reload();
  await page.getByText("Sponsors",{exact:true}).first().click();
  await expect(page.getByText(/Crematorium · Expired/)).toBeVisible();
  expect(host.providerRequests).toBe(0);
 }finally{await other.close();await host.close();await db.close();}
});
