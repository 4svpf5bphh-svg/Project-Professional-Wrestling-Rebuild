import {randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {join,resolve} from "node:path";
import {expect,test,type Page} from "@playwright/test";
import {findLegend} from "../../src/domain/legends-catalogue.js";
import {settleCertifiedWorldLegends} from "../../src/db/legends-settlement.js";
import {postgresPool,withSqlClient} from "../../src/db/postgres.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,rivalManagerId,seedMilestone8World}
 from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Requires disposable signed PostgreSQL.");
test.use({reducedMotion:"no-preference"});

async function login(page:Page,origin:string,playerId:string){
 await page.context().clearCookies();
 await page.goto("about:blank");
 await page.goto(origin+"/#/home");
 await page.getByRole("textbox",{name:"Player ID"}).fill(playerId);
 await page.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
 await page.getByRole("button",{name:"Sign in",exact:true}).click();
 await expect(page.locator(".ppw-shell-brand strong")).toBeVisible();
}

test("signed Legend discoveries autoplay once and respect a saved opt-out",async({page},info)=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const world="mpr4-legend-"+randomUUID();
 const db=postgresPool(database);
 try{
  await seedMilestone8World(db.pool,world,{secondManager:true,commercial:true});
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,world);
  try{
   const evidence=process.env.PPW_M8_EVIDENCE;
   if(evidence)await mkdir(evidence,{recursive:true});
   async function capture(name:string){
    for(const width of [320,390,430]){
     await page.setViewportSize({width,height:740});
     const snapshot=await page.evaluate(()=>{
      const dialog=document.querySelector("dialog[open]")??document.querySelector(".ppw-legend-reveal");
      const actions=dialog?.querySelector(".ppw-cinematic-controls,.ppw-ceremony-actions")?.getBoundingClientRect();
      return {right:actions?.right??-1,bottom:actions?.bottom??-1,overflow:document.documentElement.scrollWidth-innerWidth};
     });
     expect(snapshot.right).toBeGreaterThan(0);
     expect(snapshot.right).toBeLessThanOrEqual(width+1);
     expect(snapshot.bottom).toBeLessThanOrEqual(741);
     expect(snapshot.overflow).toBeLessThanOrEqual(1);
     await page.screenshot({path:evidence?join(evidence,`legend-${name}-${width}.png`):info.outputPath(`legend-${name}-${width}.png`),animations:"disabled"});
    }
   }
   let filmRequests=0;
   let breakFilm=false;
   await page.route(url=>url.pathname==="/cinematics/legend.mp4",route=>{
    filmRequests++;
    return breakFilm?route.abort():route.continue();
   });
   await page.addInitScript(()=>{
    const play=HTMLMediaElement.prototype.play;
    let rejected=false;
    HTMLMediaElement.prototype.play=function(){
     if(this.src&&new URL(this.src).pathname==="/cinematics/legend.mp4"&&!rejected&&localStorage.getItem("test-reject-legend")==="1"){
      rejected=true;
      return Promise.reject(new DOMException("Gesture required","NotAllowedError"));
     }
     return play.call(this);
    };
   });
   const malenko=findLegend("dean-malenko")!;
   const raven=findLegend("raven")!;
   async function certify(id:string,week:number){
    const legend=findLegend(id)!;
    const unlocked=await withWorldTransaction(db.pool,async tx=>{
     await tx.query(`INSERT INTO ppw_legend_metrics(world_id,metric,value) VALUES($1,$2,$3)
      ON CONFLICT(world_id,metric) DO UPDATE SET value=EXCLUDED.value`,[world,legend.metric,legend.target]);
     await tx.query("INSERT INTO ppw_week_resolution_seals(world_id,year,week,certified_promotions) VALUES($1,1,$2,2)",[world,week]);
     await tx.query("INSERT INTO ppw_world_news_weeks(world_id,year,week) VALUES($1,1,$2)",[world,week]);
     return settleCertifiedWorldLegends(tx,world,1,week);
    });
    expect(unlocked.unlocked).toEqual([id]);
   }
   const film=page.getByRole("dialog",{name:"The Awakening cinematic"});
   const reveal=(name:string)=>page.getByRole("dialog",{name:"Legend unlocked: "+name});
   const finale=(name:string)=>reveal(name).getByRole("button",{name:"Continue to the Vault"});
   async function profile(){
    await page.getByRole("button",{name:"Promoter profile",exact:true}).click();
    await page.getByRole("dialog",{name:"Promoter profile"}).getByRole("button",{name:"Game Settings",exact:true}).click();
    return page.getByRole("region",{name:"Game Settings",exact:true});
   }
   const seenRows=()=>withSqlClient(db.pool,tx=>tx.query<{legend_id:string;player_id:string}>(
    "SELECT legend_id,player_id FROM ppw_legend_reveals_seen WHERE world_id=$1 ORDER BY legend_id,player_id",[world]));
   await login(page,host.origin,managerId);
   let settings=await profile();
   const autoplay=settings.getByRole("checkbox",{name:"Autoplay Legend discoveries"});
   const offers=settings.getByRole("checkbox",{name:"Offer milestone videos"});
   await expect(autoplay).toBeChecked();
   await offers.uncheck();
   await expect(autoplay).toBeDisabled();
   await offers.check();
   await autoplay.check();
   await settings.getByRole("button",{name:"‹ Back",exact:true}).click();
   await page.goto(host.origin+"/#/legends");
   await page.getByRole("searchbox",{name:"Search Legends"}).fill(malenko.clue);
   await expect(page.locator('.ppw-legend-tile[data-unlocked="false"]').filter({hasText:malenko.clue})).toBeVisible();
   await expect(page.locator("[data-legend-id='dean-malenko']")).toHaveCount(0);
   expect(filmRequests).toBe(0);
   await page.evaluate(()=>localStorage.setItem("test-reject-legend","1"));
   await certify(malenko.id,1);
   await page.reload();
   await expect(film).toBeVisible();
   const tap=film.getByRole("button",{name:"Play video"});
   await expect(tap).toBeVisible();
   await expect(film.getByRole("status")).toHaveText(/Tap Play video/);
   await expect(film.locator("video")).toHaveJSProperty("muted",true);
   await expect(film.locator("video")).toHaveJSProperty("playsInline",true);
   await capture("tap");
   await tap.click();
   const video=film.locator("video");
   await expect.poll(()=>video.evaluate(el=>(el as HTMLVideoElement).readyState)).toBeGreaterThanOrEqual(2);
   await capture("playing");
   await video.evaluate(el=>{
    const playback=el as HTMLVideoElement;
    playback.currentTime=playback.duration-.15;
   });
   await expect(film).toHaveCount(0);
   await expect(finale(malenko.name)).toBeFocused();
   await expect(reveal(malenko.name).getByRole("button",{name:"Skip reveal"})).toHaveCount(0);
   await expect(reveal(malenko.name).getByRole("button",{name:"View wrestler dossier"})).toBeVisible();
   await expect(reveal(malenko.name).getByRole("button",{name:"Talent Market"})).toBeVisible();
   expect(await seenRows()).toEqual([]);
   await capture("finale");
   const requestsAfterFirstFilm=filmRequests;
   await page.reload();
   await expect(finale(malenko.name)).toBeVisible();
   await expect(film).toHaveCount(0);
   expect(filmRequests).toBe(requestsAfterFirstFilm);
   await finale(malenko.name).click();
   await expect(reveal(malenko.name)).toHaveCount(0);
   expect(await seenRows()).toEqual([{legend_id:malenko.id,player_id:managerId}]);

   // A different player starts with their own preference and reveal.
   // Save an explicit opt-out before the next discovery.
   await page.evaluate(()=>localStorage.removeItem("test-reject-legend"));
   await login(page,host.origin,rivalManagerId);
   await expect(film).toBeVisible();
   await expect.poll(()=>filmRequests).toBeGreaterThan(requestsAfterFirstFilm);
   await expect.poll(()=>film.locator("video").evaluate(el=>(el as HTMLVideoElement).readyState)).toBeGreaterThanOrEqual(2);
   await film.getByRole("button",{name:"Skip cinematic"}).click();
   await expect(finale(malenko.name)).toBeFocused();
   await finale(malenko.name).click();
   await expect(reveal(malenko.name)).toHaveCount(0);
   settings=await profile();
   await settings.getByRole("checkbox",{name:"Autoplay Legend discoveries"}).uncheck();
   await settings.getByRole("button",{name:"‹ Back",exact:true}).click();

   const requestsBeforeRaven=filmRequests;
   await certify(raven.id,4);
   await page.reload();
   await expect(finale(raven.name)).toBeVisible();
   expect(filmRequests).toBe(requestsBeforeRaven);
   await page.emulateMedia({reducedMotion:"reduce"});
   await page.reload();
   await expect(finale(raven.name)).toBeVisible();
   await expect(reveal(raven.name)).toHaveAttribute("data-motion","reduced");
   expect(filmRequests).toBe(requestsBeforeRaven);
   await page.emulateMedia({reducedMotion:"no-preference"});
   await page.reload();
   await expect(reveal(raven.name)).toHaveAttribute("data-motion","full");
   await expect(finale(raven.name)).toBeFocused();
   expect(filmRequests).toBe(requestsBeforeRaven);
   await finale(raven.name).click();
   await expect(reveal(raven.name)).toHaveCount(0);

   // The second player's decisions didn't consume this discovery for the first.
   breakFilm=true;
   await login(page,host.origin,managerId);
   await expect(finale(raven.name)).toBeVisible();
   await expect(reveal(raven.name).getByRole("status")).toHaveText(/film could not play/i);
   await expect(film).toHaveCount(0);
   await finale(raven.name).click();
   await expect(reveal(raven.name)).toHaveCount(0);
   expect(await seenRows()).toEqual([
    {legend_id:malenko.id,player_id:managerId},{legend_id:malenko.id,player_id:rivalManagerId},
    {legend_id:raven.id,player_id:managerId},{legend_id:raven.id,player_id:rivalManagerId}
   ].sort((a,b)=>a.legend_id.localeCompare(b.legend_id)||a.player_id.localeCompare(b.player_id)));
   expect(host.providerRequests).toBe(0);
   expect(host.samples.reduce((sum,sample)=>sum+sample.sqlChangedRows,0)).toBe(4);
  }finally{await host.close();}
 }finally{await db.close();}
});
