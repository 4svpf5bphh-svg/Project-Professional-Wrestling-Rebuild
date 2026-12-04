import {randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {expect,test,type Page} from "@playwright/test";
import sharp from "sharp";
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
    .getByRole("button",{name:"PPV poster",exact:true});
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
   await page.goto(host.origin+"/#/results");
   const archived=page.getByRole("button",{name:/The Lottery.*Read ringside report/});
   const archivedPoster=archived.locator(".ppw-archive-cover img");
   await expect.poll(()=>archivedPoster.evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(0);
   expect(await archivedPoster.evaluate((img:HTMLImageElement)=>img.src)).toBe(imageUrl(finalId));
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
   await button(page,"View full results").click();
   await expect(results.locator(".ppw-result-verdict")).toContainText("Will Ospreay");
   failRead=false;
   await page.reload();
   const rendered=results.getByRole("img",{name:"The Lottery poster",exact:true});
   await expect(rendered).toBeVisible();
   await expect.poll(()=>rendered.evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(0);
   await expect(results).toHaveAttribute("data-results-skin","retro-booker-02");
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
   const beforeReplay=reads;
   await button(page,"Replay Ringside").click();
   await expect(rendered).toBeVisible();
   await button(page,"Experience Ringside").click();
   expect(reads).toBe(beforeReplay);
   await expect(results.locator(".ppw-result-verdict")).toContainText("Will Ospreay");
   expect((await poster("remove",await change())).status()).toBe(409);
   expect((await page.request.get(imageUrl(finalId))).status()).toBe(200);
   expect((await rival.request.get(imageUrl(finalId,rivalPromotionId))).status()).toBe(404);
   expect(await (await poster("cleanup",{})).json()).toMatchObject({removed:0,retry:0});
   expect([...files.keys()]).toEqual([finalId]);
   await page.goto(host.origin+"/#/results");
   const archived=page.getByRole("button",{name:/The Lottery.*Read ringside report/});
   const archivedPoster=archived.locator(".ppw-archive-cover img");
   await expect.poll(()=>archivedPoster.evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(0);
   expect(await archivedPoster.evaluate((img:HTMLImageElement)=>img.src)).toBe(imageUrl(finalId));
   await expect(withSqlClient(db.pool,tx=>tx.query(`UPDATE ppw_completed_shows SET custom_poster_id=NULL
    WHERE world_id=$1 AND show_id=$2`,[worldId,showId]))).rejects.toThrow("Certified PPV poster is immutable");
   expect(await withSqlClient(db.pool,tx=>tx.query(`SELECT custom_poster_id FROM ppw_completed_shows
    WHERE world_id=$1 AND show_id=$2`,[worldId,showId]))).toEqual([{custom_poster_id:finalId}]);
   expect(host.providerRequests).toBe(0);
  }finally{await visitor.close();await host.close();}
 }finally{await db.close();}
});
