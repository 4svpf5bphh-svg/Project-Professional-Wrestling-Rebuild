import {revealAllOwnedResults} from "../fixtures/reveal-results.js";
import {randomUUID} from "node:crypto";
import {mkdir,writeFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {expect,test,type Locator} from "@playwright/test";
import {postgresPool,withSqlClient} from "../../src/db/postgres.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,promotionId,seedMilestone8World}
 from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use migrated disposable PostgreSQL.");

test("a signed new manager compares promotions, books, confirms and reads certified results",async({page})=>{
 const url=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const db=postgresPool(url);
 const baseline=process.env.PPW_M8_BASELINE==="1";
 const art=process.env.PPW_M8_EVIDENCE;
 const worldId="m17-first-show-"+randomUUID();
 const managerId="first-show-manager-"+randomUUID();
 async function capture(name:string,visible?:Locator){
  if(!art)return;
  await mkdir(art,{recursive:true});
  for(const width of [320,390,430,1280]){
   await page.setViewportSize({width,height:width>=1000?900:844});
   await page.evaluate(async()=>{await document.fonts.ready;});
   if(visible)await visible.scrollIntoViewIfNeeded();
   else await page.evaluate(()=>window.scrollTo(0,0));
   expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),name+" "+width).toBeLessThanOrEqual(1);
   await page.screenshot({path:join(art,name+"-"+width+".png"),animations:"disabled"});
  }
  await page.setViewportSize({width:390,height:844});
 }
 try{
  await seedMilestone8World(db.pool,worldId,{coldStart:true,commercial:true});
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),url,worldId,managerId);
  try{
   await page.goto(host.origin+"/#/home");
   await page.getByRole("textbox",{name:"Player ID"}).fill(managerId);
   await page.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
   await page.getByRole("button",{name:"Sign in",exact:true}).click();
   await page.getByRole("textbox",{name:"Your manager name"}).fill("Jamie Mercer");
   await page.getByRole("button",{name:"Enter the wrestling world"}).click();
   await page.getByRole("button",{name:"Join World"}).click();
   const company=page.locator(".ppw-access-promotion").filter({hasText:"Crown Wrestling"});
   if(!baseline){
    await expect(company).toContainText("Starting cash");
    await expect(company).toContainText("Featured talent");
    await expect(company).toContainText("Crown World Championship");
    await expect(company).toContainText("Broadcast");
    await expect(company).toContainText("Broadcast · Signed with VibeFlix");
    await expect(company).toContainText("Weekly margin unavailable");
    await expect(company.locator(".ppw-access-margin")).toHaveCount(0);
   }
   await capture("promotion-comparison",company);
   await company.getByRole("button",{name:"Run this promotion"}).click();
   await page.getByRole("button",{name:"Keep Crown Wrestling"}).click();
   const guide=page.getByRole("complementary",{name:"First show guide"});
   await expect(guide).toBeVisible();
   await capture("first-show-home",guide);
   const nav=page.getByRole("navigation",{name:"Promotion navigation"});
   if(!baseline){
    await guide.getByRole("button",{name:"Open Business Desk"}).click();
    await expect(page.getByRole("heading",{name:"Business Office",exact:true})).toBeVisible();
    await capture("business");
    await page.getByRole("button",{name:"← Back",exact:true}).click();
    await guide.getByRole("button",{name:"View roster"}).click();
    const search=page.getByRole("searchbox").first();
    await expect(page.locator(".ppw-directory-list .ppw-wrestler-card").first()).toBeVisible();
    await capture("roster");
    await search.fill("Shelley");
    await search.press("Enter");
    await page.locator(".ppw-directory-list .ppw-wrestler-card").filter({hasText:"Alex Shelley"}).first().click();
    const dossier=page.getByRole("dialog",{name:"Wrestler dossier"});
    await expect(dossier.getByRole("heading",{name:"Alex Shelley",level:1})).toBeVisible();
    await capture("dossier");
    await page.keyboard.press("Escape");
    await expect(search).toHaveValue("Shelley");
    await page.getByRole("button",{name:"Sort wrestlers"}).click();
    await expect(page.getByRole("dialog",{name:"Sort wrestlers"})).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("dialog",{name:"Sort wrestlers"})).toHaveCount(0);
    await expect(guide.getByRole("button",{name:"Open Contract Desk"})).toBeVisible();
    const returnStart=host.samples.length;
    await page.goForward();
    await expect(search).toHaveValue("Shelley");
    expect(host.samples.length).toBe(returnStart);
    await page.goBack();
    await guide.getByRole("button",{name:"Open Contract Desk"}).click();
    await expect(page.getByRole("heading",{name:"Contract Desk",exact:true})).toBeVisible();
    await capture("contract-desk");
    await page.goBack();
    await expect(guide.getByRole("button",{name:"Skip to booking"})).toBeVisible();
   }
   if(!baseline){
    await page.goto(host.origin+"/#/backstage");
    await page.getByRole("button",{name:/Alex Shelley/}).first().click();
    const thread=page.getByLabel("Conversation with Alex Shelley");
    const reply=thread.locator(".ppw-backstage-reply-choice").first();
    await expect(reply).toBeVisible();
    const contrast=await reply.evaluate(button=>{
     const luminance=(color:string)=>{
      const channels=color.match(/\d+(?:\.\d+)?/g)!.slice(0,3).map(n=>Number(n)/255)
       .map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);
      return .2126*channels[0]!+.7152*channels[1]!+.0722*channels[2]!;
     };
     const statement=button.querySelector(".ppw-backstage-reply-statement")!;
     const tones=[luminance(getComputedStyle(button).backgroundColor),luminance(getComputedStyle(statement).color)];
     return (Math.max(...tones)+.05)/(Math.min(...tones)+.05);
    });
    expect(contrast).toBeGreaterThanOrEqual(4.5);
    await capture("backstage-actionable-reply",reply);
    await thread.getByText("Conversation options",{exact:true}).click();
    await capture("backstage-conversation-options",thread.getByRole("button",{name:"Archive conversation"}));
    await page.goBack();
    await expect(guide.getByRole("button",{name:"Skip to booking"})).toBeVisible();
   }
   const before=host.samples.length;
   const startingAt=Date.now();
   if(baseline){
    await nav.getByRole("link",{name:"Book",exact:true}).click();
    await page.getByRole("button",{name:"Edit card",exact:true}).first().click();
   }else await guide.getByRole("button",{name:"Skip to booking"}).click();
   await expect(page.getByRole("heading",{name:"The Card"})).toBeVisible();
   const content=page.getByRole("button",{name:"+ Add match"});
   await expect(content).toBeEnabled();
   const entrySamples=host.samples.slice(before);
   const bookingEntryMilliseconds=Date.now()-startingAt;
   expect(entrySamples.filter(sample=>sample.path==="/api/card")).toHaveLength(2);
   await capture("booking-room");
   await content.click();
   const editor=page.getByRole("dialog",{name:"Edit match"});
   await expect(editor.locator(".ppw-v22-editor-scroll")).toBeVisible();
   await capture("match-editor");
   const picker=page.getByRole("dialog",{name:"Choose wrestler"});
   for(const [index,name] of ["Alex Shelley","Chris Sabin"].entries()){
    if(!await picker.isVisible())await editor.locator(".ppw-side .ppw-picker-button").nth(index).click();
    const choice=picker.locator(".ppw-wrestler-card").filter({hasText:name}).first();
    await expect(choice).toBeVisible();
    if(index===0){
     if(!baseline){
      await expect(choice.locator(".ppw-wrestler-booking-stats")).toContainText("Fatigue");
      await expect(choice.locator(".ppw-wrestler-media")).toBeVisible();
     }
     await capture("participant-picker",choice);
    }
    await choice.click();
   }
   const creative=editor.getByRole("button",{name:"Next · Creative",exact:true});
   if(await creative.isVisible()){
    await creative.click();
    await editor.getByRole("group",{name:"Choose winner"}).getByRole("button",{name:"Chris Sabin",exact:true}).click();
    await editor.getByRole("button",{name:"Next · Psychology",exact:true}).click();
   }else{
    await editor.getByRole("button",{name:/^Scripted winner ·/}).click();
    await page.getByRole("dialog",{name:"Scripted winner",exact:true})
     .getByRole("button",{name:"Chris Sabin",exact:true}).click();
    await editor.getByRole("button",{name:"Add to card",exact:true}).click();
   }
   await editor.getByRole("button",{name:"Complete match",exact:true}).click();
   await page.getByRole("button",{name:"+ Add angle",exact:true}).click();
   const angle=page.getByRole("dialog",{name:"Edit angle"});
   await expect(angle.locator(".ppw-v22-editor-scroll")).toBeVisible();
   await capture("angle-editor");
   await angle.getByRole("button",{name:"Select wrestler",exact:true}).click();
   await picker.locator(".ppw-wrestler-card").filter({hasText:"Alex Shelley"}).first().click();
   await angle.getByRole("button",{name:/^(Review booking|Next · Staff briefing)$/}).click();
   await angle.getByRole("button",{name:"Complete angle",exact:true}).click();
   const rail=page.getByRole("group",{name:"Save and confirm show"});
   if(!baseline){
    await capture("booking-actions-and-dock",rail);
    // The capture restores the phone viewport after a desktop screenshot.
    // Scroll the static action group into reach in that viewport before
    // checking it against the fixed navigation dock.
    await rail.evaluate(node=>node.scrollIntoView({block:"center",behavior:"instant"}));
    const [railBox,dockBox]=await Promise.all([rail.boundingBox(),nav.boundingBox()]);
    expect(railBox!.y+railBox!.height).toBeLessThanOrEqual(dockBox!.y);
   }
   const saveStart=host.samples.length;
   const confirmStarted=Date.now();
   if(baseline){
    await page.getByRole("button",{name:"Save changes",exact:true}).click();
    await expect(page.getByText("Show card saved",{exact:true})).toBeVisible();
    await page.getByRole("button",{name:"Confirm show",exact:true}).click();
   }else await page.getByRole("button",{name:"Save & confirm show",exact:true}).click();
   await expect(page.getByRole("button",{name:"Confirmed",exact:true})).toBeDisabled();
   const confirmMilliseconds=Date.now()-confirmStarted;
   const saveSamples=host.samples.slice(saveStart);
   expect(saveSamples).toHaveLength(4);
   await capture("confirmed-card",page.getByRole("button",{name:"Confirmed",exact:true}));
   if(!baseline){
    await page.getByRole("button",{name:"← Back"}).click();
    await expect(guide.getByRole("heading",{name:/Your card is confirmed/})).toBeVisible();
    await guide.getByRole("button",{name:"World readiness"}).click();
   }else await page.goto(host.origin+"/#/admin");
   await expect(page.getByRole("heading",{name:"Control Room"})).toBeVisible();
   await capture("world-readiness");
   if(baseline)page.once("dialog",dialog=>dialog.accept());
   await page.getByRole("button",{name:"Advance Week",exact:true}).click();
   if(!baseline)await page.getByRole("dialog",{name:"Advance the shared World?"}).getByRole("button",{name:"Advance Week",exact:true}).click();
   await expect(page.getByRole("button",{name:"See certified results"})).toBeVisible({timeout:60_000});
   await page.goto(host.origin+"/#/home");
   if(!baseline){
    await expect(guide.getByRole("heading",{name:/Read your results/})).toBeVisible();
    const recap=page.getByRole("region",{name:"Weekly recap"});
    if(await recap.count())await capture("weekly-recap",recap);
    await guide.getByRole("button",{name:"Open show results"}).click();
    await revealAllOwnedResults(page);
   }else await page.getByRole("button",{name:/Read Ascension/}).first().click();
   await expect(page.locator(".ppw-results")).toBeVisible();
   await expect(page.locator(".ppw-results")).toContainText("Chris Sabin");
   await capture("certified-results");
   if(!baseline){
    await page.goBack();
    await expect(guide).toHaveCount(0);
   }
   if(!baseline&&art){
    await page.goto(host.origin+"/#/ratings-war");
    const ratings=page.locator(".ppw-ratings-war-desk");
    await expect(ratings).toBeVisible();
    await capture("certified-ratings-war",ratings.getByRole("link",{name:"Ratings War",exact:true}));
   }
   const facts=await withSqlClient(db.pool,tx=>tx.query<{week:number;published:number}>(
    "SELECT week,(SELECT count(*)::int FROM ppw_completed_shows WHERE world_id=$1 AND promotion_id=$2) AS published FROM ppw_worlds WHERE world_id=$1",
    [worldId,promotionId],
   ));
   expect(facts).toEqual([{week:2,published:1}]);
   expect(host.providerRequests).toBe(0);
   expect(host.overlappingSqlQueries).toBe(0);
   if(art)await writeFile(join(art,"journey.json"),JSON.stringify({
    bookingEntryInteractions:baseline?2:1,confirmInteractions:baseline?2:1,
    bookingEntryMilliseconds,confirmMilliseconds,entrySamples,saveSamples,
    providerRequests:host.providerRequests,
   },null,2)+"\n");
  }finally{await host.close();}
 }finally{await db.close();}
});
