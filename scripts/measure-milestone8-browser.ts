import assert from "node:assert/strict";
import {resolve} from "node:path";
import {chromium, type Locator, type Page, type Request} from "@playwright/test";
import {postgresPool} from "../src/db/postgres.js";
import {startMilestone8Host} from "../tests/fixtures/milestone8-local-host.js";
import {accessCode, disposableDatabaseUrl, managerId, seedMilestone8World}
 from "../tests/fixtures/milestone8-local-world.js";

const [appRoot=".",sampleLabel="one"]=process.argv.slice(2);
if(!/^[a-z0-9]{1,16}$/.test(sampleLabel))throw new Error("Invalid sample label");
const companies=Number(process.env.PPW_M17_BENCHMARK_COMPANIES??2);
assert.ok([2,8,13].includes(companies));
const idleSeconds=Number(process.env.PPW_M17_IDLE_SECONDS??4);
assert.ok(Number.isInteger(idleSeconds)&&idleSeconds>=4&&idleSeconds<=120);
const repetitions=Number(process.env.PPW_M17_BROWSER_REPETITIONS??3);
assert.ok(Number.isInteger(repetitions)&&repetitions>=1&&repetitions<=3);
const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
const worldId="m8-frontend-comparison-"+sampleLabel;
const db=postgresPool(database);

async function measure(page:Page,open:()=>Promise<unknown>){
 await open();
 await page.locator("#game .ppw-home-phase-tag").waitFor();
 return page.evaluate(()=>{
  const entries=performance.getEntriesByType("resource") as PerformanceResourceTiming[];
  const sizes={jsEncodedBytes:0,cssEncodedBytes:0,jsTransferredBytes:0,cssTransferredBytes:0};
  for(const entry of entries){
   const path=new URL(entry.name).pathname;
   if(path.endsWith(".js")){
    sizes.jsEncodedBytes+=entry.encodedBodySize;
    sizes.jsTransferredBytes+=entry.transferSize;
   }else if(path.endsWith(".css")){
    sizes.cssEncodedBytes+=entry.encodedBodySize;
    sizes.cssTransferredBytes+=entry.transferSize;
   }
  }
  const paint=performance.getEntriesByType("paint").find(entry=>entry.name==="first-contentful-paint");
  return {milliseconds:Math.round(performance.now()),firstPaintMs:paint?.startTime??null,...sizes};
 });
}

try{
 await seedMilestone8World(db.pool,worldId,{companies});
 const host=await startMilestone8Host(resolve(appRoot),database,worldId);
 try{
  const browser=await chromium.launch({executablePath:process.env.PPW_M8_CHROMIUM});
  try{
   const entry=await browser.newContext({ignoreHTTPSErrors:true,
    extraHTTPHeaders:{origin:host.origin},serviceWorkers:"block"});
   const login=await entry.request.post(host.origin+"/api/auth",{data:{playerId:managerId,accessCode}});
   if(!login.ok())throw new Error("Disposable manager registration failed: "+login.status());
   const storageState=await entry.storageState();
   await entry.close();

   const samples=[];
   for(let repetition=1;repetition<=repetitions;repetition++){
    const context=await browser.newContext({storageState,ignoreHTTPSErrors:true,
     viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:"block"});
    try{
     const page=await context.newPage();
     const start=host.samples.length;
     const cold=await measure(page,()=>page.goto(host.origin+"/#/home"));
     const warm=await measure(page,()=>page.reload());
     const measuredRequests=(from:number)=>host.samples.slice(from);
     const requests=measuredRequests(start);
     const idleStart=host.samples.length;
     const idleNetwork:string[]=[];
     const captureIdle=(request:Request)=>
      void idleNetwork.push(new URL(request.url()).pathname);
     page.on("request",captureIdle);
     await page.waitForTimeout(idleSeconds*1000);
     page.off("request",captureIdle);
     const idleRequests=measuredRequests(idleStart);
     async function navigate(open:()=>Promise<unknown>,ready:Locator){
      const apiStart=host.samples.length;
      const resourceStart=await page.evaluate(()=>performance.now());
      await open();
      await ready.waitFor();
      const transfer=await page.evaluate(start=>({
       milliseconds:Math.round(performance.now()-start),
       assets:(performance.getEntriesByType("resource") as PerformanceResourceTiming[])
        .filter(entry=>entry.startTime>=start&&/\.(js|css)$/.test(new URL(entry.name).pathname))
        .map(entry=>({name:new URL(entry.name).pathname,bytes:entry.encodedBodySize,
         transferredBytes:entry.transferSize})),
      }),resourceStart);
      return {...transfer,requests:measuredRequests(apiStart)};
     }
     const titleStart=host.samples.length;
     const titleUrl=host.origin+"/#/championships";
     const titleDesk=page.getByRole("heading",{name:"My Champions",exact:true});
     const titleRoute=await navigate(()=>page.goto(titleUrl),titleDesk);
     await page.setViewportSize({width:320,height:844});
     await page.goto(titleUrl);
     await titleDesk.waitFor();
     const championshipRequests=measuredRequests(titleStart);
     assert.equal(championshipRequests.filter(sample=>sample.path==="/api/card").length,1);
     await page.setViewportSize({width:390,height:844});
     const roster=page.locator(".ppw-directory-list .ppw-wrestler-card").first();
     const routes={
      roster:await navigate(()=>page.goto(host.origin+"/#/roster"),roster),
      dossier:await navigate(()=>roster.click(),page.getByRole("dialog",{name:"Wrestler dossier"}).locator(".ppw-profile-tab").first()),
      closeDossier:await page.keyboard.press("Escape"),
      backstage:await navigate(()=>page.goto(host.origin+"/#/backstage"),page.locator(".ppw-pulse-inbox-status")),
      rosterBack:await navigate(()=>page.goBack(),roster),
      business:await navigate(()=>page.goto(host.origin+"/#/business"),page.getByRole("heading",{name:"Operating position",exact:true})),
      career:await navigate(()=>page.goto(host.origin+"/#/career"),page.getByRole("heading",{name:"Project portfolio",exact:true})),
      cosmetics:await navigate(()=>page.goto(host.origin+"/#/kayfabe"),page.locator(".ct-cosmetics-balance")),
      planner:await navigate(()=>page.goto(host.origin+"/#/planner"),page.locator(".ppw-planner-week").first()),
      industry:await navigate(()=>page.goto(host.origin+"/#/industry"),page.getByRole("button",{name:"Promoter Relations",exact:true}).first()),
      results:await navigate(()=>page.goto(host.origin+"/#/results"),page.getByText(/completed shows have been published|completed shows? in this archive/)),
     };
     samples.push({repetition,cold,warm,requests,idleSeconds,idleRequests,idleNetwork,championshipRequests,titleRoute,routes});
    }finally{await context.close();}
   }
   console.log(JSON.stringify({companies,samples,providerRequests:host.providerRequests},null,2));
  }finally{await browser.close();}
 }finally{await host.close();}
}finally{await db.close();}
