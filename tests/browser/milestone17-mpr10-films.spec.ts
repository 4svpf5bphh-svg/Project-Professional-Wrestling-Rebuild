import {randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {join,resolve} from "node:path";
import {expect,test,type Locator} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,seedMilestone8World} from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Disposable PostgreSQL only");

test("signed MPR10 films play Premium Live and the borderless milestone preview",async({page},info)=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const worldId="phone-films-"+randomUUID(),db=postgresPool(database);
 await seedMilestone8World(db.pool,worldId);
 const host=await startMilestone8Host(resolve("."),database,worldId);
 try{
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto(host.origin+"/#/home");
  await page.getByLabel("Player ID").fill(managerId);
  await page.getByLabel("Private access code").fill(accessCode);
  await page.getByRole("button",{name:"Sign in",exact:true}).click();
  await expect(page.locator(".ppw-shell-brand strong")).toHaveText("Crown Wrestling");
  await page.emulateMedia({reducedMotion:"no-preference"});

  const evidence=process.env.PPW_M8_EVIDENCE??info.outputPath("screens");
  await mkdir(evidence,{recursive:true});
  const play=async(dialog:Locator)=>{
   const film=dialog.locator("video");
   await expect(film).toHaveJSProperty("playsInline",true);
   await expect(film).toHaveJSProperty("muted",true);
   const manual=dialog.getByRole("button",{name:"Play video"});
   if(await manual.isVisible())await manual.click();
   await expect.poll(()=>film.evaluate(node=>(node as HTMLVideoElement).currentTime)).toBeGreaterThan(0);
   return film;
  };
  const capture=async(dialog:Locator,name:string)=>{
   for(const width of [320,390,430]){
    await page.setViewportSize({width,height:844});
    const layout=await dialog.evaluate(node=>{
     const controls=node.querySelector(".ppw-cinematic-controls")!.getBoundingClientRect();
     const bounds=node.getBoundingClientRect();
     return {width:bounds.width,height:bounds.height,border:getComputedStyle(node).borderRadius,
      left:controls.left,right:controls.right,bottom:controls.bottom,
      fit:getComputedStyle(node.querySelector("video")!).objectFit};
    });
    // MPR13: portrait broadcast intros fill the phone (cover); other films keep contain.
    const fit=await dialog.evaluate(node=>node.hasAttribute("data-broadcast-intro"))?"cover":"contain";
    expect(layout).toMatchObject({width,height:844,border:"0px",fit});
    expect(layout.left).toBeGreaterThanOrEqual(0);
    expect(layout.right).toBeLessThanOrEqual(width);
    expect(layout.bottom).toBeLessThanOrEqual(844);
    await dialog.screenshot({path:join(evidence,name+"-"+width+".png")});
   }
  };

  await page.goto(host.origin+"/#/kayfabe");
  await page.getByRole("button",{name:"Animated PPV posters"}).click();
  const shop=page.locator(".ppw-kp-event-posters");
  await expect(shop.getByText("Uses the standard Premium Live intro.")).toBeVisible();
  const preview=shop.getByRole("button",{name:"Preview video intro"});
  const before=host.samples.length;
  await preview.focus();
  await preview.click();
  const intro=page.locator('dialog[data-broadcast-intro="premium-live"]');
  const film=await play(intro);
  expect(await film.evaluate(node=>new URL((node as HTMLVideoElement).currentSrc).search)).toBe("?v=2");
  await expect(film).toHaveJSProperty("videoWidth",540);
  await expect(film).toHaveJSProperty("videoHeight",960);
  const seekFromEnd=async(offset:number)=>film.evaluate(async(node,seconds)=>{
   const video=node as HTMLVideoElement;
   video.pause();
   const seeked=new Promise<void>(resolve=>video.addEventListener("seeked",()=>resolve(),{once:true}));
   video.currentTime=video.duration-seconds;
   await seeked;
  },offset);
  const names=intro.locator(".ppw-broadcast-intro-names");
  await seekFromEnd(3.15);
  await expect(names).toBeHidden();
  await seekFromEnd(2.2);
  await expect(names).toBeVisible();
  await expect(intro.locator(".ppw-broadcast-intro-promotion")).toHaveText("Crown Wrestling");
  await expect(intro.locator(".ppw-broadcast-intro-show")).toHaveText("Thunder Strike");
  await capture(intro,"premium-live");
  await intro.getByRole("button",{name:"Sound off"}).click();
  await expect(film).toHaveJSProperty("muted",false);
  await intro.getByRole("button",{name:"Skip intro"}).click();
  await expect(preview).toBeFocused();
  expect(host.samples).toHaveLength(before);

  const overview=page.waitForResponse(response=>response.url()===host.origin+"/api/card"&&
   response.request().postDataJSON()?.method==="overview"&&response.ok());
  await page.goto(host.origin+"/#/home");
  await overview;
  await page.getByRole("button",{name:"Promoter profile",exact:true}).click();
  await page.getByRole("button",{name:"Game Settings",exact:true}).click();
  const previewMilestone=page.getByRole("button",{name:"Preview · The Five-Star Club",exact:true});
  const beforeMilestone=host.samples.length;
  await previewMilestone.focus();
  await previewMilestone.click();
  const milestone=page.getByRole("dialog",{name:"The Five-Star Club cinematic",exact:true});
  const classic=await play(milestone);
  await classic.evaluate(node=>(node as HTMLVideoElement).pause());
  await capture(milestone,"five-star");
  await milestone.getByRole("button",{name:"Skip cinematic"}).click();
  await expect(previewMilestone).toBeFocused();
  expect(host.samples).toHaveLength(beforeMilestone);
  expect(host.providerRequests).toBe(0);
 }finally{await host.close();await db.close()}
});
