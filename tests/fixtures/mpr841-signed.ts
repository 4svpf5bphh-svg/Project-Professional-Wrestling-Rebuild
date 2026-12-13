import {expect,test} from "@playwright/test";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {resolve} from "node:path";
import {postgresPool} from "../../src/db/postgres.js";
import {resultsHistoryState} from "../../src/web/host-navigation.js";
import {recapProvenance} from "../../src/domain/terra-editorial-diagnostics.js";
import {accessCode,managerId,promotionId,disposableDatabaseUrl} from "../fixtures/milestone8-local-world.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {revealAllOwnedResults} from "../fixtures/reveal-results.js";
import {pack,publishFixture,sample} from "../fixtures/mpr841.js";


export function signedResults(name:"classic"|"lottery"|"archive"){test("signed Results publication "+name,async({page},info)=>{
 test.skip(!process.env.PPW_M8_DATABASE_URL,"Loopback only");
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href,db=postgresPool(database);
 const out=process.env.PPW_M8_EVIDENCE??info.outputPath("screens");
 mkdirSync(out,{recursive:true});
 const returned=process.env.PPW_RINGSIDE_IMPORT;
 const raw=returned&&name!=="archive"?readFileSync(resolve(returned,name+".json"),"utf8"):sample(name);
 const {worldId,show,request,diagnostics,review}=await publishFixture(db.pool,name,raw).finally(()=>db.close());
 expect(request).toEqual(JSON.parse(readFileSync(pack+"/"+name+".request.json","utf8")));
 const origins=recapProvenance(diagnostics.fields,diagnostics.details);
 const pairs=review.slots.map((slot,i)=>({...origins[i],raw:JSON.parse(raw).slots["card_"+i],published:slot}));
 writeFileSync(resolve(out,name+".comparison.json"),JSON.stringify({mask:diagnostics.fields,pairs},null,2));
 const host=await startMilestone8Host(resolve("."),database,worldId);
 const capture=async(label:string,selector:string)=>{
  const node=page.locator(selector).first();
  await expect(node).toBeVisible();
  for(const width of [320,390,430]){
   await page.setViewportSize({width,height:844});
   await page.evaluate(()=>document.fonts.ready);
   await node.evaluate(n=>n.scrollIntoView({block:"start"}));
   await page.screenshot({animations:"disabled",path:resolve(out,name+"-"+label+"-"+width+".jpg"),quality:78});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  }
 };
 try{
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto(host.origin+"/#/home");
  await page.getByLabel("Player ID").fill(managerId);
  await page.getByLabel("Private access code").fill(accessCode);
  await page.getByRole("button",{name:"Sign in",exact:true}).click();
  await expect(page.locator(".ppw-home-priorities")).toBeVisible();
  await page.evaluate(state=>history.pushState(state,"","#/results"),resultsHistoryState(worldId,promotionId,show.showId));
  await page.reload();
  const next=page.getByRole("button",{name:"Reveal next segment",exact:true});
  await expect(next).toBeVisible();
  await expect(page.locator(".ppw-results")).not.toContainText(review.slots.at(-1)!.recap);
  await capture("sealed",".ppw-ringside-experience-actions");
  await revealAllOwnedResults(page);
  for(const [i,slot] of review.slots.entries()){
   const entry=page.locator(".ppw-result-entry").nth(i);
   await expect(entry.locator(".ppw-ringside-slot")).toHaveAttribute("data-editorial","ready");
   await entry.evaluate(e=>{if(e instanceof HTMLDetailsElement)e.open=true;});
   await expect(entry.locator(".ppw-ringside-slot-paragraph")).toHaveText(slot.recap.split(/\n\s*\n/));
   await capture("slot"+i,'.ppw-result-entry[data-slot-id="'+slot.slotId+'"] .ppw-ringside-slot');
  }
  console.log("Cache reads",host.samples.filter(s=>s.path==="/api/results-commentary"));
  await page.reload();
  await expect(page.locator(".ppw-ringside-slot").last()).toContainText(review.slots.at(-1)!.recap);
  if(name==="lottery"){
   await page.getByRole("button",{name:"After the Bell",exact:true}).click();
   await capture("entry",".ppw-media-scrum");
   await page.locator(".ppw-media-scrum button").click();
   await capture("press",".ppw-press-screen");
  }
  if(!returned)for(const pair of pairs)expect(pair.published.recap).toBe(pair.raw.recap);
  expect(origins.filter(x=>x.source==="engine")).toEqual([]);
 }finally{await host.close();}
});
}
