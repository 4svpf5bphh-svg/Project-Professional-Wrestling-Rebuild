import {expect,test,type Page} from "@playwright/test";

const names=["North District","South Circuit","East Territory","West Region","Central Market","Upper Territory","Lower Circuit","Grand Circuit",
 "River Market","Crown Territory","Iron Territory","Coastal Territory","Metro District","Highland District","Capital District","Lakes Territory",
 "Valley Territory","Midland District","Frontier Territory","Harbour Market"];
const gains:Record<string,[number,number]>={"River Market":[4,0],"Lakes Territory":[3,1],"Valley Territory":[6,0],"Crown Territory":[0,5],
 "East Territory":[1,4],"Capital District":[3,3]};
const war=(extra={})=>({worldRevision:7,season:2,week:4,weeks:12,canAct:true,you:{id:"mine",name:"Northstar"},
 rivals:[{id:"rival",name:"Crown Pro",decided:true}],
 territories:names.map((name,i)=>{const [a,b]=gains[name]??[0,0];
  return {marketId:"m"+i,name,home:name==="River Market"?["Northstar"]:name==="Crown Territory"?["Crown Pro"]:[],gains:{mine:a,rival:b},
   holder:a>b?"mine":b>a?"rival":null,contested:a>0&&a===b,contenders:a>0&&a===b?["mine","rival"]:[],known:20};}),
 held:{mine:3,rival:2},roadWeek:true,hasShow:true,trip:null,
 candidates:[...Array(9)].map((_,i)=>({personId:"p"+i,name:"Wrestler "+i,reason:"A face people know",unavailable:i===8?"Injured":null})),
 stories:[{weekIndex:13,promotionId:"mine",promotionName:"Northstar",personId:"p1",name:"Wrestler 1",marketId:"m8",place:"River Market",clash:"WON",
  story:"Two vans pulled into River Market on the same night. Wrestler 1 drew the crowd."}],
 lastSeason:{season:1,winner:"Northstar",youWon:true,held:{mine:6,rival:4},stipulation:null,
  choices:[{value:"STEEL_CAGE",label:"Steel Cage",summary:""},{value:"LADDER",label:"Ladder Match",summary:""}]},...extra});
const now=()=>Date.now()/1000;
const overview={world:{id:"world",name:"PPW",revision:7,year:1,week:16,phase:"OPEN",day:1,nextLockEpoch:now()+200000,serverEpoch:now()},
 membership:"ACTIVE",sharedWeekReadiness:[{promotionId:"mine",name:"Northstar",ready:false,submitted:false,available:true,scheduledOff:true}],
 promotion:{id:"mine",name:"Northstar",tier:"LOCAL",cash:100000,debt:0,lastWeeklyNet:0,financialDistress:"HEALTHY",homeMarketName:"River Market",
  promoterPrestige:{rank:"ROOKIE PROMOTER",earnedCount:0,total:47,prestigeScore:0},upcomingShows:[],latestShows:[],
  attention:{plannedShows:0,unpreparedShow:false,pendingBackstage:false,backstageUnreadCount:0,expiringTalent:false,pendingContractOffers:false,
   contractAlerts:[],backstageRequests:[],offerResults:[],dateDecisions:[],backstageResults:[],businessUpdates:[],injuryNews:[],medicalClearances:[],
   titleNews:[],worldStories:[]}}};
const business={name:"Northstar",tier:"LOCAL",year:1,week:16,phase:"OPEN",homeMarketName:"River Market",mediaReach:30,cash:100000,debt:0,standing:null,
 weeklyMediaIncome:0,weeklySponsorIncome:0,weeklyFixedOverhead:8000,weeklyGuarantees:0,weeklyStaffPayroll:0,recurringMargin:0,lastWeeklyNet:0,
 runwayWeeks:3,financialDistress:"HEALTHY",shows:[],rollingFourWeeks:{income:0,spending:0,net:0,byCategory:[]},recentTransactions:[],territories:[]};
async function host(page:Page,first=war()){
 const calls:Record<string,unknown>[]=[];let current=first,revision=7;
 // Home reads who is away with everything else it shows.
 const home=()=>({...overview,world:{...overview.world,revision},
  ...(current.trip?{roadTrip:{name:(current.trip as {name:string}).name,place:"Valley Territory"}}:{})});
 await page.route("**/api/session?view=revision",r=>r.fulfill({json:{worldId:"world",playerId:"owner",promotionId:"mine",revision,year:1,week:16}}));
 page.on("pageerror",error=>{throw error;});
 await page.route("**/api/session",r=>r.fulfill({json:{worldId:"world",playerId:"owner",csrfToken:"opaque",overview,availablePromotions:[]}}));
 await page.route("**/api/card",r=>{
  const body=r.request().postDataJSON() as Record<string,string>;calls.push(body);
  if(body.method==="planRoadTrip")revision++;
  if(body.method==="planRoadTrip")current={...current,trip:body.personId?{marketId:body.marketId,personId:body.personId,name:"Wrestler "+body.personId.slice(1)}:null} as never;
  return r.fulfill({json:body.method==="territoryWar"?current:body.method==="business"?business:body.method==="overview"?home():
   ["planRoadTrip","chooseWarStipulation"].includes(body.method)?{status:"APPLIED",revision,result:{}}:{}});
 });
 return calls;
}
for(const width of [320,390,430])test("a promoter reads the map and sends someone at "+width+"px",async({page},info)=>{
 await page.setViewportSize({width,height:844});
 const calls=await host(page);
 await page.goto("/#/home");
 await page.getByRole("button",{name:"Send someone on the road"}).click();
 const region=page.getByRole("region",{name:"Territory War",exact:true});
 await expect(region).toContainText("Season 2 · Week 4 of 12");
 await expect(region).toContainText("Crown Pro: decided");
 await expect(region.getByRole("button",{name:/\. (You hold it|Crown Pro hold it|Too close|Nobody)/})).toHaveCount(20);
 await region.scrollIntoViewIfNeeded();
 await page.screenshot({path:info.outputPath("war.png"),fullPage:true});
 await region.getByRole("button",{name:/^Valley Territory/}).click();
 await expect(region.getByRole("region",{name:"Valley Territory"})).toContainText("+6");
 await region.getByRole("button",{name:"Send someone here"}).click();
 await expect(region.getByRole("button",{name:/^Wrestler \d/})).toHaveCount(6);
 await region.getByRole("button",{name:"See everyone"}).click();
 await expect(region.getByRole("button",{name:/Wrestler 8/})).toBeDisabled();
 await region.getByRole("button",{name:/Wrestler 2/}).click();
 await expect(region).toContainText("Wrestler 2 is going to Valley Territory");
 expect(calls.find(call=>call.method==="planRoadTrip")).toMatchObject({marketId:"m16",personId:"p2",expectedRevision:7});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
 await page.screenshot({path:info.outputPath("sent.png"),fullPage:true});
 // Home says who is away, and changes back when the trip is called off.
 const road=page.locator(".ppw-road-week");
 await page.evaluate(()=>{location.hash="#/home";});
 await expect(road).toContainText("Wrestler 2 is on the road");
 await expect(road).toContainText("Valley Territory");
 await road.scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath("home.png")});
 await road.getByRole("button",{name:"See or change the trip"}).click();
 await region.getByRole("button",{name:"Call off the trip"}).click();
 await expect(region).toContainText("Wrestler 2 can be booked again");
 await expect(region).toContainText("whoever travels misses it");
 await page.evaluate(()=>{location.hash="#/home";});
 await expect(road.getByRole("button",{name:"Send someone on the road"})).toBeVisible();
});
test("a week between trips explains itself and the map works from the keyboard",async({page})=>{
 await host(page,war({roadWeek:false,candidates:[],lastSeason:null,stories:[]}));
 await page.goto("/#/business-territories");
 await page.getByRole("tab",{name:"Territory War"}).click();
 const region=page.getByRole("region",{name:"Territory War",exact:true});
 await expect(region).toContainText("Road trips leave next week");
 const river=region.getByRole("button",{name:/^River Market/});
 await river.focus();await page.keyboard.press("Enter");
 await expect(river).toHaveAttribute("aria-pressed","true");
 await expect(river).toBeFocused();
 await expect(region.getByRole("button",{name:"Send someone here"})).toHaveCount(0);
});
test("eight players each get their own colour and badge on one map",async({page},info)=>{
 await page.setViewportSize({width:390,height:844});
 const rivals=["Crown Pro","Atlas","Iron City","Lucha Sur","Harbour Pro","Kings Road","Neon"].map((name,i)=>({id:"r"+i,name,decided:i%2===0}));
 const ids=["mine",...rivals.map(r=>r.id)];
 const base=war();
 const territories=base.territories.map((t,i)=>({...t,gains:Object.fromEntries(ids.map((id,n)=>[id,n===i%9?4:i%9===8&&n<3?3:0])),
  holder:i%9<8?ids[i%9]!:null,contested:i%9===8,contenders:i%9===8?ids.slice(0,3):[]}));
 await host(page,war({rivals,territories,lastSeason:null,held:Object.fromEntries(ids.map((id,i)=>[id,i<2?3:2]))}));
 await page.goto("/#/business-territories");
 await page.getByRole("tab",{name:"Territory War"}).click();
 const region=page.getByRole("region",{name:"Territory War",exact:true});
 await expect(region).toContainText("4 of 7 rivals have decided");
 const marks=await region.locator(".ppw-war-score .ppw-war-mark").allInnerTexts();
 expect(new Set(marks).size).toBe(8);
 await region.getByRole("button",{name:/^River Market/}).click();
 await expect(region.getByRole("region",{name:"River Market"})).toContainText("Too close to call between you, Crown Pro and Atlas");
 // A tap on the land itself works too, not only on its name.
 const map=region.getByRole("group",{name:"Territory map"});
 await expect.poll(()=>map.locator("canvas").evaluate((c:HTMLCanvasElement)=>c.width)).toBe(780);
 const box=(await map.boundingBox())!;
 await map.locator("canvas").click({position:{x:box.width*.577,y:box.height*.075}});
 await expect(region.getByRole("region",{name:"North District"})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
 await map.scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath("eight.png"),fullPage:true});
});

test("a supershow week says who to leave at home",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const joint={...overview,promotion:{...overview.promotion,sharedSupershow:{name:"Frozen Crown",year:1,week:16,status:"NEGOTIATING",partnerName:"Crown Pro"}}};
 await page.route("**/api/session",r=>r.fulfill({json:{worldId:"world",playerId:"owner",csrfToken:"opaque",overview:joint,availablePromotions:[]}}));
 await page.route("**/api/card",r=>r.fulfill({json:joint}));
 await page.goto("/#/home");
 await expect(page.locator(".ppw-road-week")).toContainText("Frozen Crown is this week, so send one wrestler who isn't on its card");
 await expect(page.locator(".ppw-road-week")).not.toContainText("You have no show");
});
