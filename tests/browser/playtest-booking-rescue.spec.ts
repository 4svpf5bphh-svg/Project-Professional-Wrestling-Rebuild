import {test,expect} from "@playwright/test";

test("expired booking offers the authorised Crown operator a shared recovery action",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const base=Date.now()/1000,expired={
  world:{revision:8,name:"PPW Rebuild Genesis",year:1,week:2,phase:"OPEN",
   nextLockEpoch:base-3600,serverEpoch:base},
  membership:"ACTIVE",promotion:{id:"crown",name:"Crown Wrestling",tier:"INDEPENDENT",
   cash:5000000,debt:0,lastWeeklyNet:-49034,attention:{unpreparedShow:true}}};
 const restored={...expired,world:{...expired.world,revision:9,
  nextLockEpoch:base+86400,serverEpoch:base}};
 let reopened=false,extensions=0,readCount=0;
 await page.route("**/api/session",r=>r.fulfill({json:{
  worldId:"genesis",playerId:"operator",csrfToken:"csrf",
  overview:expired,availablePromotions:[],canManualAdvance:true
 }}));
 await page.route("**/api/card",r=>{
  readCount++;
  return r.fulfill({json:reopened?restored:expired});
 });
 await page.route("**/api/playtest-booking",async r=>{
  const body=r.request().postDataJSON();
  expect(body).toMatchObject({confirm:"EXTEND_SHARED_BOOKING",year:1,week:2});
  expect(r.request().headers()["x-ppw-csrf"]).toBe("csrf");
  extensions++;reopened=true;
  await r.fulfill({json:{status:"OPEN",year:1,week:2}});
 });
 await page.route("**/api/admin",route=>route.fulfill({json:{
 plan:{year:1,week:2,action:"WAIT_FOR_WORLD_LOCK",blockers:[],
 ready:{phase:"OPEN",active:1,submitted:0,regularSubmitted:0,
 cleared:null,certified:null,legacyResolved:0,detailedResolved:0}},
 settings:{model:"openai/gpt-oss-120b",voice:"MARTY",detail:"BALANCED",
 creativity:0.92,reasoning:"low",additionalGuidance:"",version:0},
 groqConfigured:false,shows:[]
 }}));
 await page.goto("/#/admin");
 await expect(page.getByRole("heading",{name:"Control Room"})).toBeVisible();
 await expect(page.getByRole("button",{name:"Keep booking open for 5 years"})).toBeVisible();
 await expect(page.locator(".ppw-bottom-navigation .ppw-bottom-tab")).toHaveCount(5);
 await page.getByRole("button",{name:"Keep booking open for 5 years"}).click();
 await page.getByRole("dialog",{name:"Extend the booking deadline?"}).getByRole("button",{name:"Extend booking",exact:true}).click();
 await expect(page.getByText("Booking deadline extended. All saved cards remain intact.",{exact:true})).toBeVisible();
 await expect(page.getByRole("heading",{name:"Control Room"})).toBeVisible();
 await expect(page.getByRole("button",{name:"Keep booking open for 5 years"})).toBeVisible();
 await page.goto("/#/home");
 await expect(page.getByRole("button",{name:/Finish your booking card/})).toBeVisible();
 expect(extensions).toBe(1);
 expect(readCount).toBeGreaterThanOrEqual(1); // Admin GET is separate from World overview
});
test("ordinary manager never sees a shared World booking extension control",async({page})=>{
 const now=Date.now()/1000;
 const overview={world:{revision:8,name:"Genesis",year:1,week:2,
  phase:"OPEN",nextLockEpoch:now-400,serverEpoch:now},membership:"ACTIVE",
  promotion:{id:"human",name:"Guest Promotion",tier:"LOCAL",
  cash:1000000,debt:0,lastWeeklyNet:null}};
 await page.route("**/api/session",r=>r.fulfill({json:{
  worldId:"genesis",playerId:"guest",csrfToken:"guest-csrf",
  overview,availablePromotions:[],canManualAdvance:false}}));
 await page.route("**/api/card",r=>r.fulfill({json:overview}));
 await page.goto("/#/home");
 await expect(page.getByText(/DEADLINE REACHED/)).toBeVisible();
 await expect(page.getByRole("button",{name:"Keep booking open for 5 years"})).toHaveCount(0);
});

test("iPhone shows the single approved cash card and Home fits 320px",async({page})=>{
 await page.setViewportSize({width:320,height:700});
 const t=Date.now()/1000;
 const overview={world:{revision:9,name:"Genesis",year:1,week:2,
  phase:"OPEN",nextLockEpoch:t+3600,serverEpoch:t},
  membership:"ACTIVE",promotion:{id:"crown",name:"Crown Wrestling",
   tier:"INDEPENDENT",cash:5950966,debt:0,lastWeeklyNet:-49034}};
 await page.route("**/api/session",r=>r.fulfill({json:{
  worldId:"genesis",playerId:"operator",csrfToken:"csrf",
  overview,availablePromotions:[],canManualAdvance:true}}));
 await page.route("**/api/card",r=>r.fulfill({json:overview}));
 await page.goto("/#/home");
 // V22 explicitly restores a single cash summary; the dedicated desk still owns details.
 await expect(page.locator(".ppw-home-finances,.ppw-home-stat")).toHaveCount(0);
 await expect(page.locator(".v22-home .minirow .money")).toHaveText("$5,950,966");
 await expect(page.getByText("$5,950,966",{exact:true})).toHaveCount(1);
 await expect(page.locator(".ppw-home-promotion-name")).toHaveText("Crown Wrestling");
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
  .toBeLessThanOrEqual(1);
});
