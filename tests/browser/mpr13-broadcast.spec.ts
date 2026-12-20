import {expect,test,type Page} from "@playwright/test";
import receipt from "../fixtures/mpr13-preview/ignition.json" with {type:"json"};
import {revealAllOwnedResults,startArena} from "../fixtures/reveal-results.js";

const overview={world:{id:"mpr13",revision:4,name:"Fixture World",year:1,week:13,phase:"OPEN"},
 membership:"ACTIVE",promotion:{id:"preview",name:"PPW",tier:"LOCAL",cash:0,debt:0}};
const session={worldId:"mpr13",playerId:"broadcast-owner",csrfToken:"fixture",overview,availablePromotions:[]};
const show={...receipt,showId:"integrated-ignition"};
const base="ppw-broadcast-intro-preference:";
const match=(text:string)=>({name:text,exact:true});
const control=(page:Page,text:string)=>page.getByRole("button",match(text));

for(const width of [320,390,430,1280]){
 test("MPR13 certified sequence and independent report sections at "+width+"px",async({page},info)=>{
  await page.setViewportSize({width,height:844});
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.addInitScript(key=>localStorage.setItem(key,"off"),base+JSON.stringify(["mpr13","broadcast-owner","TV"]));
  await page.route("**/api/session",route=>route.fulfill({json:session}));
  const calls:string[]=[];
  await page.route("**/api/card",route=>{
   const method=route.request().postDataJSON().method;
   calls.push(method);
   if(method==="resultsArchive")return route.fulfill({json:{items:[{...show,entries:undefined}],nextCursor:null}});
   if(method==="rightHandResults")return route.fulfill({json:{character:"SYBLE",editorialOptIn:false,weekIndex:11,
    continuity:"Allie’s friends Alex Windsor and Miku Aono noticed the broken promise.",
    secondOpinion:{character:"BRICK",category:"BOOK",title:"Plan the opener",copy:"Brick would sort out the opener first."},
    items:[{category:"RESULTS",id:show.showId,title:"Build on the closing stretch",copy:"Give the next programme room.",detail:"The closing match held the room."}]}});
   return route.fulfill({json:show});
  });
  await page.route("**/api/results-commentary",route=>route.fulfill({json:{status:"unavailable"}}));
  await page.goto("/#/results");
  await page.getByRole("button",{name:/Read ringside report/}).click();
  const entries=page.locator(".ppw-result-entry");
  await startArena(page,async phase=>{
   expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
   await page.locator(".ppw-arena-stage .arena-broadcast").screenshot({path:info.outputPath(phase+".png"),animations:"disabled"});
  });
  await expect(entries).toHaveCount(0);
  await expect(page.locator(".sd-faces figcaption").first()).toBeVisible();
  await expect(page.locator(".ppw-arena-stage")).not.toContainText("New champion");
  await control(page,"Reveal result").click();
  await expect(entries).toHaveCount(1);
  await expect(entries.first()).toContainText(show.entries[0]!.summary);
  await expect(page.locator(".charging,.moment")).toHaveCount(0);
  await entries.first().locator(".sd-report").screenshot({path:info.outputPath("result.png")});
  await revealAllOwnedResults(page);
  await expect(entries).toHaveCount(show.entries.length);
  expect(calls.filter(call=>call==="rightHandResults")).toHaveLength(0);
  const final=page.locator(".sd-summary");
  await expect(final).toContainText("Final Bell · Ignition");
  await expect(final).toContainText("Championship changed hands");
  await expect(final.locator(".sd-recap")).toHaveCount(show.entries.length);
  await final.screenshot({path:info.outputPath("final-bell.png")});
  await control(page,"After the Bell").click();
  const manager=page.getByRole("region",match("Post-show review"));
  await expect(manager).toContainText("Syble");
  await expect(manager).toContainText("Brick would sort out the opener first.");
  await expect(manager).toContainText("Alex Windsor and Miku Aono");
  await expect(control(page,"Share show card")).toBeVisible();
  await expect(page.getByLabel("The night in numbers")).toBeVisible();
  await expect(page.getByText("Crew and Gorilla notes",{exact:true})).toBeVisible();
  await expect(page.getByRole("heading",{name:"THE CROWD FLOW",exact:true})).toBeVisible();
  await page.locator(".sd-after").screenshot({path:info.outputPath("after-the-bell.png")});
  await expect.poll(()=>calls.filter(call=>call==="rightHandResults").length).toBe(1);
  await page.reload();
  await expect(entries).toHaveCount(show.entries.length);
  await expect(page.locator(".moment,[data-broadcast-intro][open]")).toHaveCount(0);
 });
}

test("MPR13 trophy announcements observe unlocks without acknowledging other content",async({page},info)=>{
 await page.emulateMedia({reducedMotion:"reduce"});
 await page.route("**/api/session",route=>route.fulfill({json:session}));
 let earned=false;
 const calls:string[]=[];
 await page.route("**/api/card",route=>{
  const method=route.request().postDataJSON().method;
  calls.push(method);
  return route.fulfill({json:{promotionName:"PPW",worldYear:1,week:13,earnedCount:Number(earned),
   total:1,kpBalance:100,rank:"ROOKIE",prestigeScore:Number(earned),
   achievements:[{key:"FIRST_BELL",label:"First Bell",category:"CAREER",description:"Finish your first certified show.",
    tier:"FOUNDATION",metric:"shows",target:1,unit:"shows",progress:Number(earned),earned,percent:earned?100:0}]}});
 });
 await page.goto("/#/achievements");
 await expect(page.getByText("First Bell").first()).toBeVisible();
 await expect(page.getByRole("dialog",{name:/Achievement unlocked/})).toHaveCount(0);
 earned=true;
 await page.reload();
 const announcement=page.getByRole("dialog",{name:"Achievement unlocked · First Bell"});
 await expect(announcement).toBeVisible();
 await expect(announcement).toHaveCSS("animation-name","none");
 const prior=await page.evaluate(()=>({...localStorage}));
 await announcement.screenshot({path:info.outputPath("trophy.png")});
 await page.keyboard.press("Escape");
 await expect(announcement).toHaveCount(0);
 expect(await page.evaluate(()=>({...localStorage}))).toEqual(prior);
 await page.reload();
 await expect(page.getByText("First Bell").first()).toBeVisible();
 await expect(announcement).toHaveCount(0);
 expect(calls).toEqual(["achievements","achievements","achievements"]);
});
