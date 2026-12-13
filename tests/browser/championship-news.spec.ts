import {mkdirSync} from "node:fs";
import {test,expect} from "@playwright/test";
const title={id:"title-reign:show:main:new-reign",championshipId:"world",
 titleName:"World Championship",winnerName:"Alice",holderType:"PERSON",
 personId:"alice",year:1,week:4};
const world={world:{revision:4,name:"Genesis",year:1,week:5,
 phase:"OPEN",nextLockEpoch:Date.now()/1000+5000,serverEpoch:Date.now()/1000},
 membership:"ACTIVE",promotion:{id:"local",name:"Home",tier:"LOCAL",
 cash:3000000,debt:0,lastWeeklyNet:null,financialDistress:"HEALTHY",
 attention:{plannedShows:0,unpreparedShow:false,pendingBackstage:false,
 expiringTalent:false,pendingContractOffers:false,titleNews:[title]}}};
const session={worldId:"genesis",playerId:"booker",csrfToken:"opaque",overview:world,
 availablePromotions:[]};
test("iPhone publishes only verified championship history and links to the title desk",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const methods:string[]=[];
 await page.route("**/api/session",route=>route.fulfill({json:session}));
 await page.route("**/api/card",route=>{
  const req=route.request().postDataJSON() as {method:string};
  methods.push(req.method);
  return route.fulfill({json:req.method==="overview"?world:
   req.method==="championships"?{
    worldName:"Genesis",year:1,week:5,viewerPromotionId:"local",titles:[]} :{}});
 });
 await page.goto("/#/home");
 await expect(page.locator(".ppw-home-updates")).toBeVisible();
 await page.locator(".ppw-home-updates:not([open]) > summary").click();
 await page.getByText("Reveal post-show updates",{exact:true}).click();
 await expect(page.getByRole("heading",{name:"New champions"})).toBeVisible();
 await expect(page.getByText("Alice won World Championship")).toBeVisible();
 await expect(page.getByRole("button",{name:/Next Show/})).toBeVisible();
 expect(methods).toEqual(["overview"]);
 await page.getByRole("button",{name:"Open Championships"}).click();
 await expect(page).toHaveURL(/#\/championships$/);
 await expect(page.getByText("Championships").first()).toBeVisible();
 await expect.poll(()=>methods.filter(x=>x==="championships").length).toBe(1);
 await expect(page.locator(".ppw-title-summary")).toHaveText("0 of 0 championships · 0 active");
});
test("iPhone clears confirmed title and business news but never the unprepared show",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const business={id:"business-update:77",kind:"ANNUAL_REVIEW",year:1,week:4,
  prestigeDelta:2,before:null,after:null};
 let cleared=false;const methods:string[]=[];
 const fresh=()=>({...world,promotion:{...world.promotion,
  attention:{...world.promotion.attention,unpreparedShow:true,
   titleNews:cleared?[]:[title],businessUpdates:cleared?[]:[business]}}});
 await page.route("**/api/session",route=>route.fulfill({json:session}));
 await page.route("**/api/card",route=>{
  const req=route.request().postDataJSON() as {method:string;attentionIds?:string[]};
  methods.push(req.method);
  if(req.method==="dismissAttentionBatch"){
   expect(req.attentionIds).toEqual(["business-update:77","title-reign:show:main:new-reign"]);
   cleared=true;return route.fulfill({json:{dismissed:2,firstDismissals:2}});
  }
  return route.fulfill({json:req.method==="overview"?fresh():{}});
 });
 await page.goto("/#/home");
 await expect(page.locator(".ppw-home-updates")).toBeVisible();
 await page.locator(".ppw-home-updates:not([open]) > summary").click();
 await page.getByText("Reveal post-show updates",{exact:true}).click();
 await expect(page.getByText("Alice won World Championship")).toBeVisible();
 await expect(page.getByRole("button",{name:/Finish your booking card/})).toBeVisible();
 await page.getByRole("button",{name:"Clear all resolved updates"}).click();
 await expect(page.getByText("Alice won World Championship")).toHaveCount(0);
 await expect(page.getByText("Company updates")).toHaveCount(0);
 await expect(page.getByRole("button",{name:/Finish your booking card/})).toBeVisible();
 expect(methods).toEqual(["overview","dismissAttentionBatch"]);
});

test("championship directory shows premium typographic titles, not generic belt artwork",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const calls:string[]=[];
 await page.route("**/api/session",route=>route.fulfill({json:session}));
 await page.route("**/api/card",route=>{
  const method=String(route.request().postDataJSON().method);calls.push(method);
  return route.fulfill({json:method==="championships"?{
   worldName:"Genesis",year:1,week:5,viewerPromotionId:"local",
   titles:[
    {promotionId:"local",championshipId:"singles",promotionName:"Home",
     name:"World Championship",division:"SINGLES",status:"ACTIVE",prestige:90,
     currentReignId:"one",holderId:"alice",holderType:"PERSON",holderName:"Alice",defenses:1},
    {promotionId:"local",championshipId:"tag",promotionName:"Home",
     name:"Tag Team Championship",division:"TAG",status:"ACTIVE",prestige:75,
     currentReignId:null,holderId:null,holderType:null,holderName:null,defenses:0}
   ]
  }:method==="overview"?world:{}});
 });
 await page.goto("/#/championships");
 await expect(page.locator(".ppw-belt-card")).toHaveCount(2);
 await expect(page.locator(".ppw-belt-graphic")).toHaveCount(0);
 const identity=page.locator(".ppw-belt-name");
 await expect(identity).toHaveCount(2);
 await expect(identity.nth(0)).toHaveText("World Championship");
 await expect(identity.nth(1)).toHaveText("Tag Team Championship");
 await expect(page.locator(".ppw-belt-plate")).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
  .toBeLessThanOrEqual(1);
 await expect(page.locator(".ppw-belt-card").first()).toHaveAttribute("data-title-family","world");
 await expect(page.locator(".ppw-belt-card").last()).toHaveAttribute("data-title-family","tag");
 await expect(page.getByText("Alice",{exact:false}).first()).toBeVisible();
 mkdirSync("test-results/presentation-screenshots",{recursive:true});
 await page.screenshot({path:"test-results/presentation-screenshots/championships-390.png",fullPage:true});
 expect(calls).toEqual(["championships"]);
});

test("reigning champion art follows authoritative title transfers on refresh with no cosmetic writes",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 let champion="Cody Rhodes",reignId="reign-a";
 const methods:string[]=[];
 await page.route("**/api/session",route=>route.fulfill({json:session}));
 await page.route("**/api/card",route=>{
  const method=String(route.request().postDataJSON().method);methods.push(method);
  return route.fulfill({json:method==="championships"?{
   worldName:"Genesis",year:1,week:5,viewerPromotionId:"local",titles:[{
    promotionId:"local",championshipId:"world",promotionName:"WWE",
    name:"World Championship",division:"SINGLES",status:"ACTIVE",prestige:97,
    currentReignId:reignId,holderId:reignId,holderType:"PERSON",
    holderName:champion,defenses:3
   }]
  }:world});
 });
 await page.goto("/#/championships");
 await expect(page.locator(".ppw-belt-crowned")).toHaveCount(1);
 await expect(page.locator(".ppw-belt-card")).toHaveAttribute("data-reign","reign-a");
 await expect(page.locator(".ppw-belt-current")).toHaveText("Cody Rhodes");
 champion="Roman Reigns";reignId="reign-b";
 await page.reload();
 await expect(page.locator(".ppw-belt-card")).toHaveAttribute("data-reign","reign-b");
 await expect(page.locator(".ppw-belt-current")).toHaveText("Roman Reigns");
 expect(methods).toEqual(["championships","championships"]);
});


test("champion photos and unavailable photographs use identical named portrait wells at 320px and 390px",async({page})=>{
 const calls:string[]=[];
 await page.route("**/api/session",route=>route.fulfill({json:session}));
 await page.route("**/commons.wikimedia.org/**",route=>route.fulfill({status:404,body:""}));
 await page.route("**/upload.wikimedia.org/**",route=>route.fulfill({status:404,body:""}));
 await page.route("**/api/card",route=>{
  const method=String(route.request().postDataJSON().method);calls.push(method);
  return route.fulfill({json:method==="championships"?{
   worldName:"Genesis",year:1,week:5,viewerPromotionId:"local",titles:[
    {promotionId:"local",championshipId:"world",promotionName:"AEW",
     name:"World Championship",division:"SINGLES",status:"ACTIVE",prestige:93,
     currentReignId:"r1",holderId:"joe",holderType:"PERSON",holderName:"Samoa Joe",defenses:2},
    {promotionId:"local",championshipId:"women",promotionName:"AEW",
     name:"Women's Championship",division:"SINGLES",status:"ACTIVE",prestige:82,
     currentReignId:"r2",holderId:"unknown",holderType:"PERSON",
     holderName:"Unpictured Wrestler",defenses:0}
   ]
  }:world});
 });
 for(const width of [320,390]){
  await page.setViewportSize({width,height:780});
  await page.goto("/#/championships");
  const wells=page.locator(".ppw-belt-champion-well");
  await expect(wells).toHaveCount(2);
  await expect(wells.locator(".ppw-belt-champion-initials")).toHaveText(["SJ","UW"]);
  await expect(page.locator(".ppw-belt-champion-portrait")).toHaveCount(0,{timeout:15000});
  await expect(page.locator(".ppw-belt-current")).toHaveText(["Samoa Joe","Unpictured Wrestler"]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  await expect(page.locator(".ppw-bottom-navigation .ppw-bottom-tab")).toHaveCount(5);
 }
 expect(calls).toEqual(["championships"]);
 // Same-screen re-entry keeps the mounted view: no second Neon read.
});
