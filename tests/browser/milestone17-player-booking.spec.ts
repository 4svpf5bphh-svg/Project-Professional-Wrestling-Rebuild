import {revealAllOwnedResults,startArena} from "../fixtures/reveal-results.js";
import {mkdir,writeFile} from "node:fs/promises";
import {resolve} from "node:path";
import {randomUUID} from "node:crypto";
import {expect,test,type Locator,type Page} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {withSqlClient} from "../../src/db/postgres.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,rivalManagerId,rivalPromotionId,
 seedMilestone8World} from "../fixtures/milestone8-local-world.js";

const baseline=process.env.PPW_M8_BASELINE==="1";
const art=process.env.PPW_M8_EVIDENCE;
test.skip(!process.env.PPW_M8_DATABASE_URL,"Requires disposable signed PostgreSQL fixture.");

test("A3 signed booking, TV and PPV Ringside",async({browser})=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const db=postgresPool(database);
 const worldId="a3-player-"+randomUUID();
 await seedMilestone8World(db.pool,worldId,{secondManager:true,commercial:true});
 const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,worldId);
 const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844},
  isMobile:true,hasTouch:true,reducedMotion:"reduce"});
 const second=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:390,height:844},
  isMobile:true,hasTouch:true,reducedMotion:"reduce"});
 const page=await context.newPage(),rival=await second.newPage();
 const action=(view:Page|Locator,label:string|RegExp)=>view.getByRole("button",{name:label,exact:typeof label==="string"});
 const visit=(view:Page,route:string)=>view.goto(host.origin+"/#/"+route);
 async function signIn(view:Page,player:string,name:string){
  await visit(view,"home");
  await view.getByRole("textbox",{name:"Player ID"}).fill(player);
  await view.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
  await action(view,"Sign in").click();
  await expect(view.locator(".ppw-shell-brand strong")).toHaveText(name);
  return (await (await view.request.get(host.origin+"/api/session")).json()).csrfToken as string;
 }
 async function world(){
  const [world]=await withSqlClient(db.pool,tx=>tx.query<{week:number;phase:string}>(
   "SELECT week,phase FROM ppw_worlds WHERE world_id=$1",[worldId]));
  return world;
 }
 const data:{showId:string;taps:number;textEntries:number;ms:number;talentReads:number}[]=[];
 let talentReads=0;
 page.on("request",request=>{
  if(new URL(request.url()).pathname==="/api/card"&&request.postDataJSON()?.method==="talent")talentReads++;
 });
 try{
  const owner=await signIn(page,managerId,"Crown Wrestling");
  const visitor=await signIn(rival,rivalManagerId,"Atlas Wrestling");
  const call=(view:Page,csrf:string,promotion:string,showId:string,method:string,fields:Record<string,unknown>={})=>
   view.request.post(host.origin+"/api/card",{headers:{origin:host.origin,"x-ppw-csrf":csrf},
    data:{worldId,promotionId:promotion,showId,method,...fields}});
  async function bookRival(week:number){
   const showId="atlas-"+week;
   const load=await (await call(rival,visitor,rivalPromotionId,showId,"load")).json();
   const participants=["talent-1-0","talent-1-1"].map(personId=>({personId,contractId:"deal-"+personId}));
   const saved=await (await call(rival,visitor,rivalPromotionId,showId,"save",{
    expectedRevision:load.worldRevision,requestId:randomUUID(),runningOrder:["rival-opener"],
    matches:[{slotId:"rival-opener",payload:{matchType:"SINGLES",participants,
     scriptedWinner:participants[1]!.personId,plannedFinish:"CLEAN_PIN",intent:"TECHNICAL",plannedLengthMinutes:14}}]
   })).json();
   expect(saved.status).toBe("APPLIED");
   const ready=await (await call(rival,visitor,rivalPromotionId,showId,"ready",{
    expectedRevision:saved.revision,requestId:randomUUID(),confirmReadyToRun:true})).json();
   expect(ready.status).toBe("APPLIED");
  }
  async function capture(label:string){
   if(!art||baseline)return;
   await mkdir(art,{recursive:true});
   for(const width of [320,390,430,1280]){
    await page.setViewportSize({width,height:844});
    await expect.poll(()=>page.locator("body").evaluate(el=>el.scrollWidth),{message:label+" at "+width+" px"}).toBeLessThanOrEqual(width+1);
    await page.screenshot({path:resolve(art,label+"-"+width+".png"),animations:"disabled"});
   }
   await page.setViewportSize({width:390,height:844});
  }
  async function book(name:string,showId:string,wrestlers:string[],ids:string[]){
   await visit(page,"home");
   const open=page.locator('[data-ppw-upcoming-show="'+name+'"]').first();
   await expect(open).toBeVisible();
   const start=performance.now(),firstTalentRead=talentReads;
   let taps=0,textEntries=0;
   const tap=async(target:Locator)=>{await target.tap();taps++;};
   await tap(open);
   await tap(action(page,"Quick singles"));
   const pick=page.getByRole("dialog",{name:"Choose wrestler"});
   const search=pick.getByRole("searchbox",{name:"Search wrestlers"});
   await search.fill(wrestlers[0]!);textEntries++;
   await tap(action(pick,"Search"));
   await tap(pick.locator(".ppw-wrestler-card").filter({hasText:wrestlers[0]!}));
   if(baseline){
    await search.fill("");textEntries++;
    await tap(action(pick,"Search"));
   }else await expect(search).toHaveValue("");
   await tap(pick.locator(".ppw-wrestler-card").filter({hasText:wrestlers[1]!}));
   const editor=page.getByRole("dialog",{name:"Edit match"});
   await tap(editor.locator(".ppw-winner-choice").nth(1));
   await tap(action(editor,"Add match to card"));
   await tap(action(page,"Save changes"));
   await expect(page.getByText("Show card saved",{exact:true})).toBeVisible();
   expect((await (await call(page,owner,promotionId,showId,"load")).json()).ready).toBe(false);
   await tap(action(page,"Confirm show"));
   await expect(action(page,"Confirmed")).toBeDisabled();
   data.push({showId,taps,textEntries,ms:Math.round(performance.now()-start),
    talentReads:talentReads-firstTalentRead});
   const [saved]=await withSqlClient(db.pool,tx=>tx.query<{winner:string;people:string[]}>(`
    SELECT payload->>'scriptedWinnerSide' AS winner,
      ARRAY(SELECT item->>'personId' FROM jsonb_array_elements(payload->'participants') item) AS people
    FROM ppw_card_slots WHERE world_id=$1 AND draft_id=$2`,[worldId,showId]));
   expect(saved).toEqual({winner:"B",people:ids});
  }
  async function publish(week:number){
   expect(await world()).toEqual({week,phase:"OPEN"});
   await visit(page,"admin");
   await action(page,"Advance Week").click();
   await action(page.getByRole("dialog",{name:"Advance the shared World?"}),"Advance Week").click();
   await expect(page.locator(".ppw-shell-brand small")).toContainText("Y1 W"+(week+1),{timeout:45_000});
   expect(await world()).toEqual({week:week+1,phase:"OPEN"});
  }
  await book("Ascension","tv-1",["Alex Shelley","Chris Sabin"],["alex-shelley","chris-sabin"]);
  await bookRival(1);await publish(1);
  await book("Ascension","tv-2",["AJ Styles","Kurt Angle"],["aj-styles","kurt-angle"]);
  await book("The Lottery","the-lottery",["Samoa Joe","Will Ospreay"],["samoa-joe","will-ospreay"]);
  await bookRival(2);await publish(2);
  const summary={baseline,providerRequests:host.providerRequests,cards:data};
  console.log("A3 booking "+JSON.stringify(summary));
  if(art){
   await mkdir(art,{recursive:true});
   await writeFile(resolve(art,baseline?"booking-baseline.json":"booking-candidate.json"),JSON.stringify(summary,null,2)+"\n");
  }
  if(!baseline){
   await visit(page,"home");
   await expect(action(page,/^Read Ascension/)).toBeVisible();
   await capture("signed-home");
   await action(page,/^Read Ascension/).click();
   const view=page.locator(".ppw-results");
   await expect(action(view,"Start show")).toBeVisible();
   await expect(view.locator(".ppw-result-entry")).toHaveCount(0);
   await capture("signed-ringside");
   const before=host.samples.length;
   await startArena(view,async label=>{
    const target=view.locator(label==="arena"?".sd-arena.cinematic":".bill");
    if(label==="arena")await expect(target).toContainText("Crown Pavilion");
    else{
     const billingShot=target.locator(".sd-faces > .sd-shot > canvas");
     await expect(billingShot).toBeVisible();
     await expect(billingShot).toHaveAttribute("data-painted","true");
    }
    await target.evaluate(node=>node.scrollIntoView({block:"center",behavior:"instant"}));
    await capture(label);
   });
   await action(view,"Reveal result").click();
   await expect(view.locator(".ppw-result-competitor[data-winner]")).toContainText("Kurt Angle");
   await expect(action(view,"After the Bell")).toBeVisible();
   const story=view.locator(".ppw-result-story");
   const lineup=story.locator(".ppw-result-lineup");
   await expect(lineup).toHaveCount(1);
   await expect(lineup).toBeHidden();
   await story.getByText("Participants",{exact:true}).click();
   await expect(lineup).toBeVisible();
   await expect(lineup).toContainText("AJ Styles");
   await expect(lineup).toContainText("Kurt Angle");
   await expect(view.locator(".meter .number")).toHaveText(/^[0-9.]+ \/ 100$/);
   await expect(view.locator(".charging,.moment")).toHaveCount(0);
   await story.locator(".sd-report").evaluate(node=>node.scrollIntoView({block:"center",behavior:"instant"}));
   await capture("revealed");
   expect(host.samples.slice(before).filter(sample=>sample.path.includes("results-commentary")).length)
    .toBeLessThanOrEqual(1);
   await action(view,/PPV The Lottery/).click();
   await expect(action(view,"Start show")).toBeVisible();
   await revealAllOwnedResults(view);
   await expect(view.locator(".ppw-result-competitor[data-winner]")).toContainText("Will Ospreay");
   await page.reload();
   await expect(view.locator(".ppw-result-competitor[data-winner]")).toContainText("Will Ospreay");
   const denied=await call(rival,visitor,promotionId,"the-lottery","results");
   expect(denied.ok()).toBe(false);
   await visit(rival,"home");
   await rival.reload();
   await action(rival,/^Read Atlas Live/).click();
   await expect(action(rival,"Start show")).toBeVisible();
   await expect(rival.locator(".ppw-result-entry")).toHaveCount(0);
   await visit(page,"contracts");
   await expect(page.getByRole("heading",{name:"Contract Desk"})).toBeVisible();
   await capture("signed-contracts");
   await visit(page,"industry/legends");
   await expect(page.getByRole("heading",{name:"Legends Vault",exact:true})).toBeVisible();
   await expect(page.locator(".ppw-legend-tile")).toHaveCount(12);
   await capture("signed-vault");
  }
  expect(host.providerRequests).toBe(0);

 }finally{await context.close();await second.close();await host.close();await db.close();}
});
