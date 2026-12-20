import {readFileSync} from "node:fs";
import type {AddressInfo} from "node:net";
import {expect,test} from "@playwright/test";
import {createServer,type ViteDevServer} from "vite";
import type {BroadcastIntroId} from "../../src/domain/broadcast-intros.js";

const assets=JSON.parse(readFileSync(new URL("../../broadcast-intros-volume-1.json",import.meta.url),"utf8")).assets as
 Record<BroadcastIntroId,{durationSeconds:number}>;
const fixturePath="/__mpr4-broadcast";
const titles=["War","Ascension","UltramegachampionshipSpectacular","The Night the Territory Stood Still"];
const promotion="Crown Wrestling";
let vite:ViteDevServer,origin:string;

test.beforeAll(async()=>{
 vite=await createServer({server:{host:"127.0.0.1",port:0,hmr:false,watch:null},plugins:[{
  name:"ppw-mpr4-film-fixture",
  configureServer(server){
   server.middlewares.use((request,response,next)=>{
    if(request.url!==fixturePath)return next();
    response.setHeader("Content-Type","text/html");
    response.end(`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="/arena-pulse-cinematic.css">
<script type="module">
import {playBroadcastIntro} from "/@fs/${process.cwd()}/src/ui/cinematic-player.ts";
window.playIntro=playBroadcastIntro;
</script>`);
   });
  }
 }]});
 await vite.listen();
 origin="http://127.0.0.1:"+(vite.httpServer!.address() as AddressInfo).port;
});
test.afterAll(async()=>{await vite?.close();});

declare global {
 interface Window {
  playIntro(branding:{id:BroadcastIntroId;promotion:string;show:string},finished?:(fallback:boolean)=>void):boolean;
 }
}

for(const [id,asset] of Object.entries(assets) as [BroadcastIntroId,{durationSeconds:number}][]){
 test(id+" fits the live titles over the approved film",async({page},info)=>{
  test.setTimeout(60_000);
  const requests=new Set<string>();
  page.on("request",request=>{
   const path=new URL(request.url()).pathname;
   if(path.endsWith(".mp4"))requests.add(path);
  });
  await page.goto(origin+fixturePath);
  await page.waitForFunction(()=>typeof window.playIntro==="function");
  expect(requests.size).toBe(0);
  const dialog=page.getByRole("dialog",{name:"Broadcast introduction"});
  const video=dialog.locator("video");
  const frame=dialog.locator(".ppw-broadcast-intro-frame");
  const names=dialog.locator(".ppw-broadcast-intro-names");
  const showName=names.locator(".ppw-broadcast-intro-show");
  const fit=async()=>{
   const layout=await names.evaluate(area=>{
    const frame=area.parentElement!.getBoundingClientRect();
    const field=area.getBoundingClientRect();
    const text=area.firstElementChild!.getBoundingClientRect();
    const title=area.querySelector(".ppw-broadcast-intro-show")!;
    const words=Array.from(title.children,word=>word.getBoundingClientRect());
    return {
     withinFrame:field.left>=frame.left&&field.right<=frame.right&&field.top>=frame.top&&field.bottom<=frame.bottom,
     fits:words.every(word=>word.left>=field.left-1&&word.right<=field.right+1)
      &&text.top>=field.top-1&&text.bottom<=field.bottom+1,
     intact:Array.from(title.children,word=>word.getClientRects().length).every(count=>count===1),
     lines:new Set(words.map(word=>Math.round(word.top))).size,
    };
   });
   expect(layout).toMatchObject({withinFrame:true,fits:true,intact:true});
   return layout.lines;
  };
  const seek=async(secondsFromEnd:number)=>video.evaluate(async(element,offset)=>{
   const film=element as HTMLVideoElement;
   film.currentTime=film.duration-offset;
   await new Promise<void>(resolve=>film.addEventListener("seeked",()=>resolve(),{once:true}));
  },secondsFromEnd);

  for(const [index,show] of titles.entries()){
   await page.setViewportSize({width:320,height:740});
   expect(await page.evaluate(({id,promotion,show})=>window.playIntro({id,promotion,show}),{id,promotion,show})).toBe(true);
   await expect(video).toHaveJSProperty("muted",true);
   await expect(video).toHaveJSProperty("playsInline",true);
   await expect.poll(()=>video.evaluate(element=>(element as HTMLVideoElement).readyState)).toBeGreaterThanOrEqual(2);
   const meta=await video.evaluate(element=>{
    const film=element as HTMLVideoElement;
    film.pause();
    return {width:film.videoWidth,height:film.videoHeight,duration:film.duration};
   });
   expect(meta).toMatchObject({width:540,height:960});
   expect(meta.duration).toBeCloseTo(asset.durationSeconds,1);
   await seek(3.15);
   await expect(names).toBeHidden();
   await seek(2.2);
   await expect(names).toBeVisible();
   await expect(showName).toHaveText(show);
   await expect(names.locator(".ppw-broadcast-intro-promotion")).toHaveText(promotion);
   const entry=names.first().locator(".ppw-broadcast-intro-type");
   expect(await entry.evaluate(el=>getComputedStyle(el).animationName)).toMatch(/^ppw-intro-/);
   await entry.evaluate(async el=>{await Promise.all(el.getAnimations().map(animation=>animation.finished));});
   for(const width of [320,390,430]){
    await page.setViewportSize({width,height:740});
    const lines=await fit();
    if(show.includes(" "))expect(lines).toBeGreaterThan(1);
    else expect(lines).toBe(1);
    // Portrait phones get a full-screen film: the picture covers the viewport,
    // the names stay inside the visible area and the controls sit below them.
    const controls=await dialog.locator(".ppw-cinematic-controls").boundingBox();
    const picture=await frame.boundingBox();
    const credit=await names.first().boundingBox();
    expect(picture!.x).toBeLessThanOrEqual(0);
    expect(picture!.y).toBeLessThanOrEqual(0);
    expect(picture!.x+picture!.width).toBeGreaterThanOrEqual(width);
    expect(picture!.y+picture!.height).toBeGreaterThanOrEqual(740);
    expect(credit!.x).toBeGreaterThanOrEqual(0);
    expect(credit!.x+credit!.width).toBeLessThanOrEqual(width);
    expect(controls!.x).toBeGreaterThanOrEqual(0);
    expect(controls!.x+controls!.width).toBeLessThanOrEqual(width);
    expect(controls!.y).toBeGreaterThanOrEqual(credit!.y+credit!.height);
    expect(controls!.y+controls!.height).toBeLessThan(740);
    if(index===1||width===[320,390,390,430][index])
     await frame.screenshot({path:info.outputPath(`${id}-${index}-${width}.png`)});
   }
   if(index===2&&id==="bookervision-2002"){
    await page.setViewportSize({width:844,height:390});
    await fit();
    await showName.evaluate(el=>{
     // Change the active fallback without resizing the video frame.
     el.style.fontFamily="Georgia, serif";
     document.fonts.dispatchEvent(new Event("loadingdone"));
    });
    await fit();
   }
   await dialog.getByRole("button",{name:"Skip intro"}).click();
   await expect(dialog).toHaveCount(0);
  }
  expect([...requests]).toEqual([`/cinematics/broadcast-v1/intro-${id}.mp4`]);
 });
}

test("broadcast film respects reduced motion before media fetch",async({page})=>{
 await page.emulateMedia({reducedMotion:"reduce"});
 await page.goto(origin+fixturePath);
 await page.waitForFunction(()=>typeof window.playIntro==="function");
 let requests=0;
 page.on("request",request=>{if(request.url().endsWith(".mp4"))requests++;});
 expect(await page.evaluate(()=>window.playIntro({id:"arena-pulse",promotion:"Crown Wrestling",show:"Ascension"}))).toBe(false);
 await expect(page.getByRole("dialog",{name:"Broadcast introduction"})).toHaveCount(0);
 expect(requests).toBe(0);
});
