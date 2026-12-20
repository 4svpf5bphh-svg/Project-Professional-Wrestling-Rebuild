import {revealAllOwnedResults} from "../fixtures/reveal-results.js";
import {randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {expect,test,type Page} from "@playwright/test";
import sharp from "sharp";
import {annualPosterShowId} from "../../src/db/custom-ppv-posters.js";
import {MAX_POSTER_BYTES,MAX_POSTER_INPUT_BYTES,ppvPosterUrl} from "../../src/domain/custom-ppv-poster.js";
import {applyKayfabeAction} from "../../src/db/kayfabe-points.js";
import {postgresPool,withSqlClient} from "../../src/db/postgres.js";
import type {PpvPosterStorage} from "../../src/web/ppv-poster-storage.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,rivalManagerId,rivalPromotionId,
 seedMilestone8World} from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Requires disposable signed PostgreSQL.");
const showId="the-lottery";
const evidence=process.env.PPW_M8_EVIDENCE;
const button=(page:Page,label:string|RegExp)=>page.getByRole("button",{name:label,exact:typeof label==="string"});

test("signed PPV posters stay scoped and optional through booking, cleanup and certification",async({page,browser,request})=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const db=postgresPool(database);
 const worldId="a3-poster-"+randomUUID();
 const files=new Map<string,Buffer>();
 let writes=0,reads=0,failUpload=false,failRead=false,failDelete=false;
 const storage:PpvPosterStorage={
  async put(id,data){
   writes++;
   expect(files.has(id)).toBe(false);
   files.set(id,data);
   if(failUpload)throw new Error("Lost response after writing the object");
  },
  async get(id,bytes){
   reads++;
   if(failRead)throw new Error("The test store is unavailable");
   const data=files.get(id);
   return data?.length===bytes?new Blob([new Uint8Array(data)]).stream():null;
  },
  async delete(id){
   if(failDelete)throw new Error("The test store refuses deletion");
   files.delete(id);
  }
 };
 try{
  await seedMilestone8World(db.pool,worldId,{secondManager:true,commercial:true});
  await withSqlClient(db.pool,tx=>tx.query(`INSERT INTO ppw_kp_wallets(player_id,balance,lifetime_earned)
   VALUES($1,4000,4000) ON CONFLICT(player_id) DO UPDATE SET balance=GREATEST(4000,ppw_kp_wallets.balance)`,[managerId]));
  const scope={worldId,promotionId,playerId:managerId};
  for(const sku of ["RESULTS_RETRO_BOOKER_02","POSTER_INFERNO"] as const){
   const owns=await withSqlClient(db.pool,tx=>tx.query<{sku:string}>(
    "SELECT sku FROM ppw_kp_entitlements WHERE player_id=$1 AND sku=$2",[managerId,sku]));
   if(!owns.length)await applyKayfabeAction(db.pool,scope,{kind:"BUY",sku,requestId:randomUUID()});
  }
  await applyKayfabeAction(db.pool,scope,
   {kind:"APPLY_RESULTS_SKIN",sku:"RESULTS_RETRO_BOOKER_02",requestId:randomUUID()});
  await applyKayfabeAction(db.pool,scope,
   {kind:"SET_SERIES_EVENT_POSTER",seriesId:"lottery-series",sku:"POSTER_INFERNO",requestId:randomUUID()});
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,worldId,managerId,storage);
  const visitor=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844}});
  try{
   const rival=await visitor.newPage();
   async function login(view:Page,player:string){
    await view.goto(host.origin+"/#/home");
    await view.getByRole("textbox",{name:"Player ID"}).fill(player);
    await view.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
    await button(view,"Sign in").click();
    await expect(view.locator(".ppw-shell-brand strong")).toContainText("Wrestling");
    const session=await (await view.request.get(host.origin+"/api/session")).json();
    return {origin:host.origin,"x-ppw-csrf":session.csrfToken as string};
   }
   const owner=await login(page,managerId),opponent=await login(rival,rivalManagerId);
   const image=await sharp({create:{width:1100,height:720,channels:3,background:"#28647e"}})
    .composite([{input:{create:{width:360,height:720,channels:3,background:"#a5803a"}},left:0,top:0}])
    .withMetadata({density:180}).png().toBuffer();
   const revision=async()=>Number((await (await page.request.get(host.origin+"/api/session?view=revision")).json()).revision);
   async function poster(action:string,fields:Record<string,string>,data?:Buffer,
    view=page,headers=owner){
    const query=new URLSearchParams({poster:action,promotionId,showId,...fields});
    return view.request.post(host.origin+"/api/card?"+query,{
     headers:{...headers,"content-type":"image/png"},data
    });
   }
   const change=async(requestId=randomUUID())=>({fit:"fit",requestId,expectedRevision:String(await revision())});
   const card=async(view:Page,headers:typeof owner,company:string,event:string,method:string,extra={})=>
    (await (await view.request.post(host.origin+"/api/card",{headers,
     data:{worldId,promotionId:company,showId:event,method,...extra}})).json());
   const imageUrl=(id:string,company=promotionId)=>host.origin+ppvPosterUrl(company,showId,id);
   const calendar=()=>page.goto(host.origin+"/#/calendar");
   const posterButton=()=>page.getByRole("region",{name:"Week 2 shows and booking"})
    .getByRole("button",{name:/^(Upload PPV poster|Change poster|View poster)$/});
   const dialog=page.getByRole("dialog",{name:"PPV poster for The Lottery"});
   const accept=dialog.getByRole("button",{name:"Save poster"});
   await calendar();
   await button(page,"Annual PPV plan").click();
   await button(page,/^Year 1 week 2 .*The Lottery/).click();
   await posterButton().click();
   await expect(accept).toBeDisabled();
   await dialog.getByLabel("Choose image").setInputFiles({name:"test artwork.png",mimeType:"image/png",buffer:image});
   const preview=dialog.getByRole("img",{name:"Selected poster preview"});
   await expect(preview).toHaveCSS("object-fit","contain");
   await dialog.getByRole("radio",{name:"Centre crop"}).check();
   await expect(preview).toHaveCSS("object-fit","cover");
   if(evidence){
    await mkdir(evidence,{recursive:true});
    for(const width of [320,390,430,1280]){
     await page.setViewportSize({width,height:844});
     await expect.poll(()=>dialog.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
     await page.screenshot({path:resolve(evidence,"poster-preview-"+width+".png"),animations:"disabled"});
    }
    await page.setViewportSize({width:390,height:844});
   }
   await accept.click();
   await expect(dialog).toHaveCount(0);
   await expect(posterButton()).toBeFocused();
   const [first]=[...files.keys()];
   expect(first).toBeTruthy();
   if(!first)throw new Error("Upload missing from the test store");
   const delivered=await page.request.get(imageUrl(first));
   expect(delivered.status()).toBe(200);
   expect(delivered.headers()["cache-control"]).toContain("no-store");
   expect(delivered.headers()["content-type"]).toBe("image/webp");
   const posterBytes=(await delivered.body()).length;
   expect(posterBytes).toBeLessThanOrEqual(MAX_POSTER_BYTES);
   expect(host.samples.at(-1)).toMatchObject({sqlStatements:1,bytes:posterBytes});
   expect((await rival.request.get(imageUrl(first,rivalPromotionId))).status()).toBe(404);
   expect((await request.get(imageUrl(first))).status()).toBe(401);
   expect((await poster("upload",await change(),image,rival,opponent)).status()).toBe(404);
   expect((await poster("cleanup",{},undefined,rival,opponent)).status()).toBe(404);
   expect((await poster("upload",{...await change(),showId:"tv-1"},image)).status()).toBe(404);
   expect((await poster("upload",await change(),image,page,{...owner,"x-ppw-csrf":"wrong"})).status()).toBe(403);
   expect((await poster("upload",await change(),Buffer.from("<svg />"))).status()).toBe(422);
   expect((await poster("upload",await change(),Buffer.alloc(MAX_POSTER_INPUT_BYTES+1))).status()).toBe(413);

   const retry=await change();
   failUpload=true;
   expect((await poster("upload",retry,image)).status()).toBe(503);
   expect((await page.request.get(imageUrl(first))).status()).toBe(200);
   failUpload=false;
   const replacement=await (await poster("upload",retry,image)).json();
   expect(replacement.status).toBe("APPLIED");
   const second=replacement.result.poster.id as string;
   expect(second).not.toBe(first);
   expect((await page.request.get(imageUrl(first))).status()).toBe(404);
   expect(await (await poster("upload",retry,image)).json()).toMatchObject({status:"REPLAYED",result:replacement.result});
   expect(writes).toBe(3);
   const removal=await (await poster("remove",await change())).json();
   expect(removal).toMatchObject({status:"APPLIED",result:{poster:null}});
   expect((await page.request.get(imageUrl(second))).status()).toBe(404);

   const published=await (await poster("upload",await change(),image)).json();
   const finalId=published.result.poster.id as string;
   expect(published.status).toBe("APPLIED");
   const ageQueue=()=>withSqlClient(db.pool,tx=>tx.query(`UPDATE ppw_ppv_poster_assets SET cleanup_after=statement_timestamp()
    WHERE world_id=$1 AND state='QUEUED'`,[worldId]));
   await ageQueue();
   failDelete=true;
   expect(await (await poster("cleanup",{})).json()).toMatchObject({removed:0,retry:3});
   failDelete=false;
   await ageQueue();
   expect(await (await poster("cleanup",{})).json()).toMatchObject({removed:3,retry:0});
   expect([...files.keys()]).toEqual([finalId]);
   for(let attempt=0;attempt<3;attempt++)
    expect((await poster("upload",await change(),Buffer.from("invalid"))).status()).toBe(422);
   expect((await poster("upload",await change(),image)).status()).toBe(429);

   async function book(view:Page,headers:typeof owner,company:string,event:string,people:[string,string]){
    const current=await card(view,headers,company,event,"load");
    const participants=people.map(personId=>({personId,contractId:"deal-"+personId}));
    const saved=await card(view,headers,company,event,"save",{
     expectedRevision:current.worldRevision,requestId:randomUUID(),runningOrder:["main"],
     matches:[{slotId:"main",payload:{matchType:"SINGLES",participants,scriptedWinner:people[1],
      plannedFinish:"CLEAN_PIN",plannedLengthMinutes:16,intent:"TECHNICAL"}}]
    });
    expect(saved.status).toBe("APPLIED");
    expect((await card(view,headers,company,event,"ready",{
     expectedRevision:saved.revision,requestId:randomUUID(),confirmReadyToRun:true
    })).status).toBe("APPLIED");
   }
   async function publish(week:number){
    for(let step=0;step<8;step++){
     const reply=await page.request.post(host.origin+"/api/playtest-week",{headers:owner,
      data:{confirm:"ADVANCE_SHARED_WORLD",year:1,week}});
     const status=await reply.json();
     if(status.status==="PUBLISHED")return;
     expect(status).toMatchObject({status:"LIMIT_REACHED"});
    }
    throw new Error("World did not publish Week "+week);
   }
   failRead=true;
   await book(page,owner,promotionId,"tv-1",["alex-shelley","chris-sabin"]);
   await book(rival,opponent,rivalPromotionId,"atlas-1",["talent-1-0","talent-1-1"]);
   await publish(1);
   await book(page,owner,promotionId,"tv-2",["aj-styles","kurt-angle"]);
   await book(page,owner,promotionId,showId,["samoa-joe","will-ospreay"]);
   await book(rival,opponent,rivalPromotionId,"atlas-2",["talent-1-0","talent-1-1"]);
   await publish(2);
   await page.goto(host.origin+"/#/home");
   await page.reload();
   const readStoreError=page.waitForResponse(response=>response.url()===imageUrl(finalId)&&response.status()===503);
   await button(page,/^Read The Lottery/).click();
   await readStoreError;
   const results=page.locator(".ppw-results");
   const purchased=results.locator(".ppw-results-event-poster [data-poster='inferno']");
   await expect(purchased).toBeVisible();
   await expect(results.locator(".ppw-custom-poster-stage")).toBeHidden();
   await revealAllOwnedResults(page);
   await expect(results.locator(".sd-report .ppw-result-verdict").last()).toContainText("Will Ospreay");
   failRead=false;
   await page.reload();
   const rendered=results.getByRole("img",{name:"The Lottery poster",exact:true});
   await expect(rendered).toBeVisible();
   await expect.poll(()=>rendered.evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(0);
   // Results skins were retired in MPR13; an owned Retro Booker selection is ignored.
   await expect(results).not.toHaveAttribute("data-results-skin");
   const opening=results.locator(".ppw-results-poster-opening");
   await expect(purchased).toBeHidden();
   await expect(opening.locator(".ppw-custom-poster-stage h1")).toHaveCSS("color","rgb(240, 246, 253)");
   if(evidence){
    for(const width of [320,390,430,1280]){
     await page.setViewportSize({width,height:844});
     await rendered.scrollIntoViewIfNeeded();
     await expect.poll(()=>page.locator("body").evaluate(el=>el.scrollWidth)).toBeLessThanOrEqual(width+1);
     await page.screenshot({path:resolve(evidence,"poster-certified-"+width+".png"),animations:"disabled"});
    }
    await page.setViewportSize({width:390,height:844});
   }
   const beforeDetails=reads;
   await button(page,"After the Bell").click();
   // Show Director returns from After the Bell through its Final Bell action.
   await button(page,"Final Bell").click();
   await expect(rendered).toBeVisible();
   expect(reads).toBe(beforeDetails);
   await expect(results.locator(".sd-report .ppw-result-verdict").last()).toContainText("Will Ospreay");
   expect((await poster("remove",await change())).status()).toBe(409);
   expect((await page.request.get(imageUrl(finalId))).status()).toBe(200);
   expect((await rival.request.get(imageUrl(finalId,rivalPromotionId))).status()).toBe(404);
   expect(await (await poster("cleanup",{})).json()).toMatchObject({removed:0,retry:0});
   expect([...files.keys()]).toEqual([finalId]);
   const beforeArchive=reads;
   await button(page,"Tape Library →").click();
   const archived=page.getByRole("button",{name:/The Lottery.*Read ringside report/});
   await expect(archived.locator(".ppw-certified-poster-thumbnail")).toBeVisible();
   expect(reads).toBe(beforeArchive);
   await page.reload();
   await expect(archived.locator("[data-poster='inferno']")).toBeVisible();
   expect(reads).toBe(beforeArchive);
   await expect(withSqlClient(db.pool,tx=>tx.query(`UPDATE ppw_completed_shows SET custom_poster_id=NULL
    WHERE world_id=$1 AND show_id=$2`,[worldId,showId]))).rejects.toThrow("Certified PPV poster is immutable");
   expect(await withSqlClient(db.pool,tx=>tx.query(`SELECT custom_poster_id FROM ppw_completed_shows
    WHERE world_id=$1 AND show_id=$2`,[worldId,showId]))).toEqual([{custom_poster_id:finalId}]);
   expect(host.providerRequests).toBe(0);
  }finally{await visitor.close();await host.close();}
 }finally{await db.close();}
});

test("signed confirmed PPV poster attaches from Week 38 to the Week 46 edition",async({page,browser})=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const db=postgresPool(database);
 const worldId="d1-annual-art-"+randomUUID();
 const files=new Map<string,Buffer>();
 let writes=0;
 const storage:PpvPosterStorage={
  async put(id,data){writes++;files.set(id,data);},
  async get(id,bytes){const data=files.get(id);return data?.length===bytes?
   new Blob([new Uint8Array(data)]).stream():null;},
  async delete(id){files.delete(id);}
 };
 await seedMilestone8World(db.pool,worldId,{secondManager:true,commercial:true});
 const sql=<T extends Record<string,unknown>=Record<string,unknown>>(query:string,extra:unknown[]=[])=>
  withSqlClient(db.pool,tx=>tx.query<T>(query,[worldId,...extra]));
 const events=(name:string,week=46)=>JSON.stringify([{week,seriesId:"lottery-series",name}]);
 await sql("UPDATE ppw_worlds SET week=38 WHERE world_id=$1");
 await sql("UPDATE ppw_show_series SET name='Showdown' WHERE world_id=$1 AND series_id='lottery-series'");
 await sql(`INSERT INTO ppw_annual_premium_plans(world_id,promotion_id,year,events,tier_at_commit,confirmed_week_index)
  VALUES($1,$2,1,$3,'LOCAL',37),($1,$2,2,$3,'LOCAL',37)`,[promotionId,events("The Lottery")]);
 const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,worldId,managerId,storage);
 const visitor=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844}});
 try{
  async function login(view:Page,id:string){
   await view.goto(host.origin+"/#/home");
   await view.getByRole("textbox",{name:"Player ID"}).fill(id);
   await view.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
   await button(view,"Sign in").click();
   await expect(view.locator(".ppw-shell-brand strong")).toContainText("Wrestling");
   const payload=await (await view.request.get(host.origin+"/api/session")).json();
   return {origin:host.origin,"x-ppw-csrf":payload.csrfToken as string};
  }
  const rival=await visitor.newPage();
  const headers=await login(page,managerId);
  const rivalHeaders=await login(rival,rivalManagerId);
  const card=async(method:string,parameters={})=>page.request.post(host.origin+"/api/card",{
   headers,data:{method,worldId,promotionId,...parameters}
  });
  async function change(){
   const revision=await (await page.request.get(host.origin+"/api/session?view=revision")).json();
   return {requestId:randomUUID(),expectedRevision:Number(revision.revision)};
  }
  const financialState=()=>sql(`SELECT cash,
   (SELECT count(*) FROM ppw_booking_drafts WHERE world_id=$1 AND year=1 AND week=46) AS cards
   FROM ppw_promotions WHERE world_id=$1 AND promotion_id=$2`,[promotionId]);
  const image=await sharp({create:{width:880,height:640,channels:3,background:"#296077"}})
   .composite([{input:{create:{width:240,height:640,channels:3,background:"#b69144"}},left:0,top:0}]).png().toBuffer();
  async function upload(year:number,week:number,command:Awaited<ReturnType<typeof change>>,asRival=false){
   const query=new URLSearchParams({poster:"upload",promotionId,editionYear:String(year),editionWeek:String(week),
    editionSeries:"lottery-series",requestId:command.requestId,expectedRevision:String(command.expectedRevision),fit:"fit"});
   return (asRival?rival:page).request.post(host.origin+"/api/card?"+query,{
    headers:{...(asRival?rivalHeaders:headers),"content-type":"image/png"},data:image
   });
  }
  const url=(event:string,id:string,company=promotionId)=>host.origin+ppvPosterUrl(company,event,id);
  const firstState=await financialState();
  await page.goto(host.origin+"/#/calendar");
  await button(page,"Annual PPV plan").click();
  await button(page,/^Year 1 week 46 .*The Lottery/).click();
  const week=page.getByRole("region",{name:"Week 46 shows and booking"});
  await expect(week.getByText("Recurring series · Showdown")).toBeVisible();
  await expect(week.locator("[data-event-type=MAJOR]").getByText(/Booking opens/)).toBeVisible();
  await week.getByRole("button",{name:"Upload PPV poster",exact:true}).click();
  const dialog=page.getByRole("dialog",{name:"PPV poster for The Lottery"});
  await dialog.getByLabel("Choose image").setInputFiles({name:"edition.png",mimeType:"image/png",buffer:image});
  await expect(dialog.getByRole("img",{name:"Selected poster preview"})).toBeVisible();
  if(evidence){
   await mkdir(evidence,{recursive:true});
   for(const width of [320,390,430,1280]){
    await page.setViewportSize({width,height:844});
    await expect.poll(()=>dialog.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
    await page.screenshot({path:resolve(evidence,"d1-annual-poster-"+width+".png"),animations:"disabled"});
   }
  }
  await dialog.getByRole("button",{name:"Save poster",exact:true}).click();
  await expect(week.getByRole("button",{name:"Change poster",exact:true})).toBeFocused();
  expect(await financialState()).toEqual(firstState);
  const [early]=await sql<{show_id:string;asset_id:string}>(
   "SELECT show_id,asset_id FROM ppw_annual_ppv_posters WHERE world_id=$1 AND year=1");
  expect((await page.request.get(url(early!.show_id,early!.asset_id))).status()).toBe(200);
  expect(host.samples.at(-1)).toMatchObject({sqlStatements:1});
  expect((await rival.request.get(url(early!.show_id,early!.asset_id,rivalPromotionId))).status()).toBe(404);
  expect((await upload(1,46,await change(),true)).status()).toBe(404);
  expect((await upload(1,45,await change())).status()).toBe(404);
  const secondYear=await change();
  const uploadReply=await upload(2,46,secondYear);
  expect(uploadReply.status(),await uploadReply.text()).toBe(200);
  const attached=await uploadReply.json();
  const replay=await upload(2,46,secondYear);
  expect(await replay.json()).toMatchObject({status:"REPLAYED",result:attached.result});
  expect(writes).toBe(2);
  const [other]=await sql<{show_id:string;asset_id:string}>(
   "SELECT show_id,asset_id FROM ppw_annual_ppv_posters WHERE world_id=$1 AND year=2");
  expect(other!.show_id).not.toBe(early!.show_id);
  await sql("UPDATE ppw_annual_premium_plans SET events=$2 WHERE world_id=$1 AND year=2",[events("Renamed")]);
  expect((await page.request.get(url(other!.show_id,other!.asset_id))).status()).toBe(200);
  await sql("UPDATE ppw_annual_premium_plans SET events=$2 WHERE world_id=$1 AND year=2",[events("Rescheduled",47)]);
  expect((await page.request.get(url(other!.show_id,other!.asset_id))).status()).toBe(404);
  expect(await sql("SELECT state FROM ppw_ppv_poster_assets WHERE world_id=$1 AND asset_id=$2",[other!.asset_id]))
   .toEqual([{state:"QUEUED"}]);
  const shifted=await upload(2,47,await change());
  expect(shifted.ok(),await shifted.text()).toBe(true);
  const moved=(await shifted.json()).result;
  expect(moved.showId).toBe(annualPosterShowId(promotionId,{year:2,week:47,seriesId:"lottery-series"}));
  const removal=await change();
  const removeQuery=new URLSearchParams({poster:"remove",promotionId,editionYear:"2",editionWeek:"47",
   editionSeries:"lottery-series",requestId:removal.requestId,expectedRevision:String(removal.expectedRevision)});
  const removed=await page.request.post(host.origin+"/api/card?"+removeQuery,{headers});
  expect(await removed.json()).toMatchObject({status:"APPLIED",result:{poster:null}});
  expect((await page.request.get(url(moved.showId,moved.poster.id))).status()).toBe(404);
  await sql("UPDATE ppw_annual_premium_plans SET events='[]'::jsonb WHERE world_id=$1 AND year=2");
  expect((await upload(2,47,await change())).status()).toBe(404);
  const input={year:1,week:46,day:7,eventType:"MAJOR",marketId:"home",venueId:"arena-0",
   ticketStrategy:"STANDARD",showSeriesId:"lottery-series"};
  expect((await card("planShow",{...input,...await change()})).ok()).toBe(false);
  await sql("UPDATE ppw_worlds SET week=40 WHERE world_id=$1");
  const [tv]=await sql<{series_id:string}>("SELECT series_id FROM ppw_show_series WHERE world_id=$1 AND promotion_id=$2 AND event_type='REGULAR'",[promotionId]);
  const television=await card("planShow",{...input,day:3,eventType:"REGULAR",showSeriesId:tv!.series_id,...await change()});
  expect(television.ok(),await television.text()).toBe(true);
  const book=await card("planShow",{...input,...await change()});
  expect(book.ok(),await book.text()).toBe(true);
  const {result}=await book.json();
  expect(await sql("SELECT custom_poster_id,show_name FROM ppw_booking_drafts WHERE world_id=$1 AND draft_id=$2",[result.draftId]))
   .toEqual([{custom_poster_id:early!.asset_id,show_name:"The Lottery"}]);
  expect(await sql("SELECT count(*)::int FROM ppw_booking_drafts WHERE world_id=$1 AND year=1 AND week=46 AND custom_poster_id IS NOT NULL"))
   .toEqual([{count:1}]);
  expect((await page.request.get(url(early!.show_id,early!.asset_id))).status()).toBe(404);
  expect((await page.request.get(url(result.draftId,early!.asset_id))).status()).toBe(200);
  expect((await rival.request.get(url(result.draftId,early!.asset_id,rivalPromotionId))).status()).toBe(404);
  expect(writes).toBe(3);
  await page.reload();
  await button(page,"Annual PPV plan").click();
  await button(page,/^Year 1 week 46 .*The Lottery/).click();
  await week.getByRole("button",{name:"Change poster",exact:true}).click();
  await expect(dialog.getByRole("img",{name:"The Lottery poster",exact:true})).toBeVisible();
  expect(host.providerRequests).toBe(0);
 }finally{await visitor.close();await host.close();await db.close();}
});
