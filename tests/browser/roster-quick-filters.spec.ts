import {test,expect} from "@playwright/test";

const overview={world:{revision:4,name:"Genesis",year:1,week:5,phase:"OPEN",
 nextLockEpoch:Date.now()/1000+5000,serverEpoch:Date.now()/1000},
 membership:"ACTIVE",promotion:{id:"cwa",name:"Chaotic Wrestling Alliance",
 tier:"LOCAL",cash:5_000_000,debt:0,lastWeeklyNet:0,financialDistress:"HEALTHY"}};
const session={worldId:"world",playerId:"owner",csrfToken:"csrf",
 overview,availablePromotions:[]};
const people=[
 {personId:"rose",name:"Rose Sinclair",ringName:"Rose Sinclair",
  division:"WOMEN",alignment:"FACE",championships:["Women's World"],
  roleExpectation:"MAIN_EVENT",availability:"YOUR_ROSTER",popularity:88,
  recognition:87,momentum:79,overness:83,remainingDates:18,medicalWeeksRemaining:null,
  startsInWeeks:0,weeklyGuarantee:3000,appearanceFee:0},
 {personId:"joe",name:"Samoa Joe",ringName:"Samoa Joe",
  division:"MEN",alignment:"HEEL",championships:[],
  roleExpectation:"FEATURED",availability:"YOUR_ROSTER",popularity:81,
  recognition:79,momentum:75,overness:48,remainingDates:0,medicalWeeksRemaining:null,
  startsInWeeks:0,weeklyGuarantee:2000,appearanceFee:0},
 {personId:"mason",name:"Mason Cole",ringName:"Mason Cole",
  division:"MEN",alignment:"FACE",championships:[],
  roleExpectation:"REGULAR",availability:"YOUR_ROSTER",popularity:61,
  recognition:64,momentum:52,overness:64,remainingDates:null,medicalWeeksRemaining:2,
  startsInWeeks:0,weeklyGuarantee:1500,appearanceFee:0}
];
for(const width of [320,390,1280])test(`${width}px roster quick chips follow booking-picker semantics without another Neon read`,async({page},info)=>{
 await page.setViewportSize({width,height:740});
 const requests:Record<string,unknown>[]=[];
 await page.route("**/api/session",route=>route.fulfill({json:session}));
 await page.route("**/api/card",route=>{
  const req=route.request().postDataJSON() as {method:string;filter?:Record<string,unknown>};
  if(req.method==="wrestlerDirectory"){
   requests.push(req.filter??{});
   const division=req.filter?.division??"ALL";
   return route.fulfill({json:{
    view:"ROSTER",year:1,week:5,currentWeekIndex:4,worldRevision:4,
    canEdit:true,hasMore:false,people:people.filter(p=>
     division==="ALL"||p.division===division)
   }});
  }
  return route.fulfill({json:{}});
 });
 await page.goto("/#/roster");
 const cards=page.locator(".ppw-directory-list .ppw-wrestler-card.ppw-wrestler-roster");
 await expect(cards).toHaveCount(3);
 await page.screenshot({path:info.outputPath("v22-roster-"+width+".png"),fullPage:true});
 await page.getByRole("button",{name:"Compare",exact:true}).click();
 await cards.nth(0).click();await cards.nth(1).click();
 const compareControl=page.getByRole("button",{name:"Compare selected wrestlers"});
 await expect(compareControl).toBeVisible();
 await compareControl.scrollIntoViewIfNeeded();
 const compareBox=await compareControl.boundingBox(),dockBox=await page.locator(".ppw-bottom-navigation").boundingBox();
 expect(compareBox).not.toBeNull();expect(dockBox).not.toBeNull();
 expect(compareBox!.y+compareBox!.height).toBeLessThanOrEqual(dockBox!.y);
 await compareControl.click();
 const compare=page.getByRole("dialog");await expect(compare).toContainText("Rose Sinclair");await expect(compare).toContainText("Samoa Joe");await expect(compare).toContainText("83");await compare.getByRole("button",{name:"Close"}).click();
 await page.getByRole("button",{name:"Compare",exact:true}).click();
 expect(requests).toHaveLength(1);
 await expect(cards.first().locator(".ppw-wrestler-overness")).toHaveCount(0);
 const overness=cards.first().locator(".ppw-pulse-talent-stat").filter({has:page.getByText("Overness",{exact:true})});
 await expect(overness).toBeVisible();
 await expect(overness.locator("strong")).toHaveText("83");
 const lenses=page.getByRole("navigation",{name:"Roster card details"});
 await expect(cards.first().locator(".ppw-pulse-talent-detail")).toContainText("Popularity");
 await lenses.getByRole("button",{name:"Ability",exact:true}).click();
 await expect(cards.first().locator(".ppw-pulse-talent-detail")).toContainText("Match craft");
 await expect(cards.first().locator(".ppw-wrestler-overness")).toHaveCount(0);
 await expect(cards.first().locator(".ppw-wrestler-badges .ppw-wrestler-status")).toHaveCount(0);
 await lenses.getByRole("button",{name:"Contracts",exact:true}).click();
 await expect(cards.first().locator(".ppw-pulse-talent-detail")).toContainText("$3,000");
 await lenses.getByRole("button",{name:"Audience",exact:true}).click();
 expect(requests).toHaveLength(1);
 const frame=page.locator(".ppw-directory-filters .ppw-talent-controls");
 await expect(frame.locator(":scope > .ppw-talent-search")).toBeVisible();
 await expect(frame.locator(":scope > .ppw-talent-sort-row")).toBeVisible();
 await expect(frame.locator(":scope > .ppw-talent-chip-row")).toBeVisible();
 await page.getByRole("button",{name:"Refine filters"}).click();
 const chips=frame.getByRole("group",{name:"Quick roster filters · this page"});
 for(const name of ["Champions","Tag Teams","Trios","Stables"])
  await expect(chips.getByRole("button",{name,exact:true})).toBeVisible();
 await expect(page.getByRole("navigation",{name:"Roster divisions"})).toHaveCount(0);
 await chips.getByRole("button",{name:"Heel",exact:true}).click();
 await expect(chips.getByRole("button",{name:"Heel",exact:true}))
  .toHaveAttribute("aria-pressed","true");
 await expect(cards).toHaveCount(1);
 await expect(cards.first()).toContainText("Samoa Joe");
 await chips.getByRole("button",{name:"Face",exact:true}).click();
 await expect(chips.getByRole("button",{name:"Heel",exact:true}))
  .toHaveAttribute("aria-pressed","false");
 await expect(cards).toHaveCount(2);
 await chips.getByRole("button",{name:"Champions",exact:true}).click();
 await expect(cards).toHaveCount(1);
 await expect(cards.first()).toContainText("Rose Sinclair");
 await chips.getByRole("button",{name:"Has dates"}).click();
 await expect(cards).toHaveCount(1);
 await expect(cards.first().locator(".ppw-wrestler-stats")).toHaveCount(0);
 await expect(cards.first().locator(".ppw-wrestler-fans")).toBeVisible();
 await expect(cards.first().locator(".ppw-wrestler-fans-icon")).toBeVisible();
 const photo=cards.first().locator(".ppw-wrestler-media");
 const bounds=await photo.boundingBox();
 expect(bounds).not.toBeNull();
 expect(bounds!.width).toBeGreaterThanOrEqual(width===320?50:56);
 const nameBounds=await cards.first().locator(".ppw-wrestler-name").boundingBox();
 expect(nameBounds).not.toBeNull();
 expect(bounds!.x+bounds!.width+4).toBeLessThanOrEqual(nameBounds!.x);
 await expect(cards.first().locator(".ppw-wrestler-badges .ppw-wrestler-status")).toHaveCount(0);
 await expect(cards.first().locator(".ppw-v22-roster-status")).toContainText("Ready");
 const dates=cards.first().locator(".ppw-pulse-talent-stat").filter({has:page.getByText("Dates left",{exact:true})});
 await expect(dates.locator("strong")).toHaveText("18");
 const chipsBox=await chips.boundingBox();
 expect(chipsBox).not.toBeNull();
 expect(chipsBox!.x+chipsBox!.width).toBeLessThanOrEqual(width+1);
 expect(requests).toHaveLength(1);
 await page.getByRole("button",{name:"Women",exact:true}).click();
 await expect(cards).toHaveCount(1);
 expect(requests.at(-1)?.division).toBe("WOMEN");
 expect(requests).toHaveLength(2);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
  .toBeLessThanOrEqual(1);
});
