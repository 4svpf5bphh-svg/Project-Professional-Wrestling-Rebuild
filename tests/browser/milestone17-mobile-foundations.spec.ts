import {randomUUID} from "node:crypto";
import {mkdir,writeFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {expect,test,type Locator} from "@playwright/test";
import {postgresPool,withSqlClient} from "../../src/db/postgres.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,seedMilestone8World}
 from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use migrated disposable PostgreSQL.");

test("signed mobile TV and PPV keep booking controls reachable beside the dock",async({page})=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const worldId="lw1-mobile-"+randomUUID();
 const art=process.env.PPW_M8_EVIDENCE;
 const baseline=process.env.PPW_M8_BASELINE==="1";
 const db=postgresPool(database);
 const widths=[320,390,430];
 const measurements:unknown[]=[];
 try{
  await seedMilestone8World(db.pool,worldId,{secondManager:true,commercial:true});
  await withSqlClient(db.pool,async tx=>{
   await tx.query("UPDATE ppw_booking_drafts SET week=1 WHERE world_id=$1 AND draft_id='the-lottery'",[worldId]);
   await tx.query("UPDATE ppw_show_series SET anchor_week=0 WHERE world_id=$1 AND series_id='lottery-series'",[worldId]);
  });
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,worldId);
  try{
   const go=(route:string)=>page.goto(host.origin+"/#/"+route);
   const capture=async(name:string)=>{
    if(!art)return;
    await mkdir(art,{recursive:true});
    await page.screenshot({path:join(art,name+".png"),animations:"disabled"});
   };
   const measure=async(control:Locator)=>{
    await control.scrollIntoViewIfNeeded();
    return control.evaluate(element=>{
     const box=element.getBoundingClientRect();
     const top=document.elementFromPoint(box.x+box.width/2,box.y+box.height/2);
     return {width:Math.round(box.width),height:Math.round(box.height),
      reachable:!!top&&element.contains(top),occludedBy:top?.closest(".ppw-save,.ppw-bottom-navigation,.ppw-card-grip")?.className??null};
    });
   };
   await go("home");
   await page.getByRole("textbox",{name:"Player ID"}).fill(managerId);
   await page.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
   await page.getByRole("button",{name:"Sign in",exact:true}).click();
   await expect(page.locator(".ppw-shell-brand strong")).toHaveText("Crown Wrestling");
   const session=await (await page.request.get(host.origin+"/api/session")).json();
   const pairs=[["samoa-joe","will-ospreay"],["alex-shelley","chris-sabin"],["aj-styles","kurt-angle"],
    ["ricochet","cody-rhodes"],["iyo-sky","mercedes-mone"],["asuka","mickie-james"]];
   for(const showId of ["tv-1","the-lottery"]){
    const request=async(method:string,fields:Record<string,unknown>={})=>(await page.request.post(host.origin+"/api/card",{
     headers:{origin:host.origin,"x-ppw-csrf":session.csrfToken},
     data:{worldId,promotionId,showId,method,...fields}
    })).json();
    const edit=await request("load");
    const matches=pairs.map((ids,index)=>({slotId:"match-"+index,payload:{
     matchType:"SINGLES",intent:"TECHNICAL",plannedLengthMinutes:12,plannedFinish:"CLEAN_PIN",
     scriptedWinner:ids[0],participants:ids.map(personId=>({personId,contractId:"deal-"+personId}))
    }}));
    const saved=await request("save",{requestId:"mobile-card-"+showId,expectedRevision:edit.worldRevision,
     matches,segments:[],runningOrder:matches.map(slot=>slot.slotId)});
    expect(saved).toMatchObject({status:"APPLIED"});
   }

   for(const width of widths){
    await page.setViewportSize({width,height:780});
    await go("home");
    const readiness=page.locator(".ppw-home-recovery");
    const summary=readiness.locator("summary");
    await expect(summary).toContainText("Shared World readiness");
    await summary.scrollIntoViewIfNeeded();
    const panel=await readiness.boundingBox();
    await capture("readiness-"+width);
    if(!baseline){
     await expect(summary).toContainText("0 of 2 promotions ready");
     expect(panel?.height).toBeLessThanOrEqual(80);
     await summary.click();
     await expect(readiness.getByText("Atlas Wrestling",{exact:true})).toBeVisible();
     await expect(readiness.getByText("Card needs attention",{exact:true})).toHaveCount(2);
    }

    await go("contracts");
    await expect(page.getByRole("heading",{name:"Contract Desk",exact:true})).toBeVisible();
    await expect(page.getByText("WEEKLY GUARANTEED PAYROLL",{exact:true})).toBeVisible();
    const back=page.getByRole("button",{name:"← Back",exact:true}).first();
    const backMeasure=await measure(back);
    await capture("contract-back-"+width);
    if(!baseline)expect(backMeasure.reachable).toBe(true);

    for(const show of ["Ascension","The Lottery"]){
     await go("book");
     const event=page.getByRole("article",{name:new RegExp(show)}).first();
     await event.getByRole("button",{name:"Edit card",exact:true}).click();
     await expect(page.getByRole("heading",{name:"The Card"})).toBeVisible();
     const addMatch=page.getByRole("button",{name:"+ Add match",exact:true});
     const addAngle=page.getByRole("button",{name:"+ Add angle",exact:true});
     const group=page.getByRole("region",{name:"Show running order"});
     await expect(group.getByRole("article")).toHaveCount(6);
     await addMatch.scrollIntoViewIfNeeded();
     await capture(show+"-add-"+width);
     const earlier=page.getByRole("button",{name:"Move match in slot 4 earlier",exact:true});
     const grip=page.getByRole("button",{name:"Reorder match in slot 4 with Up and Down arrow keys",exact:true});
     const controls={
      match:await measure(addMatch),angle:await measure(addAngle),
      earlier:await measure(earlier),grip:await measure(grip)
     };
     const save=page.getByRole("group",{name:"Save and confirm show"});
     await capture(show+"-reorder-"+width);
     measurements.push({width,show,readinessHeight:panel?.height,back:backMeasure,...controls});
     if(baseline)continue;
     for(const target of Object.values(controls)){
      expect(target.reachable).toBe(true);
      expect(target.height).toBeGreaterThanOrEqual(44);
      expect(target.width).toBeGreaterThanOrEqual(44);
     }
     await addMatch.click({trial:true});
     await addAngle.click({trial:true});
     await earlier.click();
     await expect(group.getByRole("article").nth(2)).toHaveAttribute("data-booking-slot-id","match-3");
     await page.setViewportSize({width,height:570});
     await page.getByRole("button",{name:"Reorder match in slot 3 with Up and Down arrow keys",exact:true}).press("ArrowDown");
     await expect(group.getByRole("article").nth(3)).toHaveAttribute("data-booking-slot-id","match-3");
     await expect(save.getByRole("button",{name:"Save changes",exact:true})).toBeEnabled();
     await expect(save.getByRole("button",{name:"Save & confirm show",exact:true})).toBeEnabled();
     await save.scrollIntoViewIfNeeded();
     const controlsBox=await save.boundingBox();
     const dock=await page.getByRole("navigation",{name:"Promotion navigation"}).boundingBox();
     expect(controlsBox!.y+controlsBox!.height).toBeLessThanOrEqual(dock!.y);
     await capture(show+"-save-keyboard-"+width);
     expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
     await page.setViewportSize({width,height:780});
    }
   }
   if(art)await writeFile(join(art,"measurements.json"),JSON.stringify(measurements,null,2)+"\n");
   expect(host.providerRequests).toBe(0);
  }finally{await host.close();}
 }finally{await db.close();}
});
