import {test,expect} from "@playwright/test";
const overview={world:{revision:4,name:"Genesis",year:1,week:5,
 phase:"OPEN",nextLockEpoch:Date.now()/1000+5000,serverEpoch:Date.now()/1000},
 membership:"ACTIVE",promotion:{id:"local",name:"Home",tier:"LOCAL",cash:5_000_000,debt:0,
 lastWeeklyNet:null,financialDistress:"HEALTHY"}};
const session={worldId:"world",playerId:"owner",csrfToken:"opaque",overview,
 availablePromotions:[]};
test("iPhone Business retains authentic home market, broadcast reach and no-fetch report tabs",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const methods:string[]=[];
 await page.route("**/api/session*",route=>route.fulfill({json:
  new URL(route.request().url()).searchParams.get("view")==="revision"?
   {worldId:"world",playerId:"owner",promotionId:"local",year:1,week:5,revision:4}:session
 }));
 await page.route("**/api/card",route=>{
  const req=route.request().postDataJSON() as {method:string};
  methods.push(req.method);
  if(req.method!=="business")return route.fulfill({json:{}});
  return route.fulfill({json:{
   name:"Home",tier:"LOCAL",year:1,week:5,phase:"OPEN",
   homeMarketName:"Territory 0",mediaReach:90,cash:5_000_000,debt:0,
   standing:{prestige:82,fanReputation:78,businessReputation:82,
    talentReputation:74,lastEvaluatedYear:0},
   weeklyMediaIncome:300_000,weeklySponsorIncome:25_000,
   weeklyFixedOverhead:60_000,weeklyGuarantees:15_000,weeklyStaffPayroll:0,
   recurringMargin:250_000,lastWeeklyNet:0,runwayWeeks:null,
   financialDistress:"HEALTHY",shows:[],
   rollingFourWeeks:{income:425000,spending:125000,net:300000,
    byCategory:[{category:"MEDIA_INCOME",amount:300000},
     {category:"GATE_REVENUE",amount:125000},
     {category:"VENUE_COST",amount:-25000}]},
   recentTransactions:[{eventId:5,year:1,week:5,
    category:"GATE_REVENUE",amount:125000}],
   territories:[{
    marketId:"market-0",name:"Territory 0",awareness:62,
    liveStrength:58,loyalty:54,isHome:true
   }]
  }});
 });
 await page.goto("/#/business");
 await expect(page.getByRole("heading",{name:"Business"})).toBeVisible();
 await expect(page.getByRole("heading",{name:"Operating position"})).toBeVisible();
 await page.getByRole("navigation",{name:"Business desks"}).getByRole("link",{name:/Finances/}).click();
 await expect(page).toHaveURL(/#\/finances$/);
 await expect(page.getByRole("heading",{name:"Finances",exact:true})).toBeVisible();
 await expect(page.getByRole("button",{name:"← Business",exact:true})).toHaveCount(1);
 await expect(page.getByRole("button",{name:"← Back",exact:true})).toHaveCount(0);
 await page.goBack();
 await expect(page.getByRole("heading",{name:"Operating position"})).toBeVisible();
 await page.goForward();
 await expect(page).toHaveURL(/#\/finances$/);
 await expect(page.locator(".ppw-business-pulse>summary")).toHaveText("Talent Manager · Financial outlook");
 await page.locator(".ppw-business-pulse>summary").click();
 await expect(page.locator(".ppw-business-pulse-headline")).toContainText("$250,000");
 await expect(page.locator(".ppw-business-pulse")).toHaveAttribute("data-health","normal");
 await expect(page.locator(".ppw-business-metric").filter({hasText:"HOME TERRITORY"}).getByText("Territory 0",{exact:true})).toBeVisible();
 await expect(page.getByText("BROADCAST REACH")).toBeVisible();
 await expect(page.getByText("90",{exact:true})).toBeVisible();
 await expect(page.getByText(/Based in Territory 0/)).toBeVisible();
 // Actual currency values must stay visible inside the iPhone viewport.
 // This covers the finance screenshot regression, not only the data payload.
 await page.getByText("View weekly income and commitments").click();
 const figures=page.locator(".ppw-business-breakdown .ppw-business-line>strong");
 await expect(figures).toHaveCount(6);
 const amounts=await figures.allTextContents();
 expect(amounts).toContain("$300,000");
 expect(amounts).toContain("$25,000");
 expect(amounts).toContain("-$60,000");
 expect(amounts).toContain("-$15,000");
 expect(amounts).toContain("$250,000");
 for(const item of await figures.all()){
  const rect=await item.boundingBox();
  expect(rect).not.toBeNull();
  expect(rect!.x).toBeGreaterThanOrEqual(0);
  expect(rect!.x+rect!.width).toBeLessThanOrEqual(391);
  expect(rect!.height).toBeGreaterThan(14);
  expect(await item.evaluate(el=>getComputedStyle(el).visibility)).toBe("visible");
 }
 await page.getByRole("button",{name:"← Business"}).click();
 await page.goto("/#/business-standing");
 await expect(page.getByRole("heading",{name:"Company standing",level:2})).toBeVisible();
 await expect(page.getByText("82 / 100")).toHaveCount(2);
 await expect(page.getByText("78 / 100")).toBeVisible();
 await expect(page.getByText("74 / 100")).toBeVisible();
 await expect(page.getByText(/first annual review has not taken place/)).toBeVisible();
 const workspaces=page.getByRole("navigation",{name:"Business workspaces"});
 await workspaces.getByRole("button",{name:"Finances & Accounts",exact:true}).click();
 await workspaces.getByRole("button",{name:"Activity",exact:true}).click();
 await expect(page).toHaveURL(/#\/business-activity$/);
 await expect(page.getByRole("heading",{name:"Four-week activity"})).toBeVisible();
 await expect(page.getByText("Ticket sales")).toHaveCount(2);
 await expect(page.getByText("Venue hire")).toBeVisible();
 await expect(page.getByText("Ticket sales · Y1 W5",{exact:true})).toBeVisible();
 await workspaces.getByRole("button",{name:"Events",exact:true}).click();
 await expect(page).toHaveURL(/#\/business-events$/);
 await workspaces.getByRole("button",{name:"Deals & Markets",exact:true}).click();
 await workspaces.getByRole("button",{name:"Territories",exact:true}).click();
 await expect(page).toHaveURL(/#\/business-territories$/);
 await expect(page.getByRole("heading",{name:"Your markets"})).toBeVisible();
 await expect(page.getByRole("heading",{name:"Territory 0 · Home market"})).toBeVisible();
 await page.getByRole("button",{name:"← Business"}).click();
 await page.goto("/#/finances");
 await expect(page.getByText("BROADCAST REACH")).toBeVisible();
 expect(methods).toEqual(["business"]);
 // A new app launch must re-read the current accounts.
 await page.reload();
 await expect(page.getByText("BROADCAST REACH")).toBeVisible();
 expect(methods).toEqual(["business","business"]);
});

test("iPhone owner adjusts allocation without spending bank cash or inventing a show",async({page})=>{
 await page.setViewportSize({width:320,height:740});
 const methods:string[]=[];
 let saved:Record<string,unknown>|null=null,revision=4;
 let plan:{weeklyWageLimit:number;showTalentLimit:number;cashReserve:number}|null=null;
 await page.route("**/api/session",r=>r.fulfill({json:session}));
 await page.route("**/api/card",r=>{
  const req=r.request().postDataJSON() as Record<string,unknown>;
  const method=String(req.method);methods.push(method);
  if(method==="setSpendingPlan"){
   expect(req.playerId).toBeUndefined();
   expect(req.expectedRevision).toBe(revision);
   saved=req;plan={weeklyWageLimit:Number(req.weeklyWageLimit),
    showTalentLimit:Number(req.showTalentLimit),cashReserve:Number(req.cashReserve)};
   revision++;
   return r.fulfill({json:{status:"APPLIED",result:{saved:true}}});
  }
  return r.fulfill({json:{
   name:"Home",tier:"LOCAL",year:1,week:5,worldRevision:revision,
   phase:"OPEN",cash:5000000,debt:0,homeMarketName:"Territory 0",
   mediaReach:70,financialDistress:"HEALTHY",
   weeklyMediaIncome:300000,weeklySponsorIncome:25000,
   weeklyFixedOverhead:60000,weeklyGuarantees:15000,weeklyStaffPayroll:0,
   recurringMargin:250000,lastWeeklyNet:null,runwayWeeks:null,spendingPlan:plan,
   shows:[],standing:null,rollingFourWeeks:{income:0,spending:0,net:0,
    byCategory:[]},recentTransactions:[],territories:[],
   commercialOffers:[],commercialAgreements:[]
  }});
 });
 await page.goto("/#/finances");
 await expect(page.getByRole("heading",{name:"Financial position"})).toBeVisible();
 await expect(page.getByRole("heading",{name:"Set your spending limits"})).toHaveCount(0);
 await page.getByRole("button",{name:"Manage spending limits"}).click();
 await expect(page.getByRole("heading",{name:"Set your spending limits"})).toBeVisible();
 const options=page.getByRole("group",{name:"Talent Manager budget options"});
 await expect(options.locator(".ppw-business-budget-preset")).toHaveCount(3);
 const wages=page.getByRole("spinbutton",{name:"Weekly wrestler wages"});
 const reserves=page.getByRole("spinbutton",{name:"Cash reserve"});
 await options.locator('[data-risk="TIGHT"]').click();
 const tightWages=Number(await wages.inputValue());
 const tightReserve=Number(await reserves.inputValue());
 await options.locator('[data-risk="STABLE"]').click();
 const stableWages=Number(await wages.inputValue());
 const stableReserve=Number(await reserves.inputValue());
 await options.locator('[data-risk="RISKY"]').click();
 const riskyWages=Number(await wages.inputValue());
 const riskyReserve=Number(await reserves.inputValue());
 expect(tightWages).toBeLessThan(stableWages);
 expect(stableWages).toBeLessThan(riskyWages);
 expect(tightReserve).toBeGreaterThan(stableReserve);
 expect(stableReserve).toBeGreaterThan(riskyReserve);
 await expect(page.locator(".ppw-business-budget-adviser"))
  .toContainText("Network and sponsor income");
 await page.getByRole("spinbutton",{name:"Weekly wrestler wages"}).fill("75000");
 await expect(options.locator('[data-risk="RISKY"]')).toHaveAttribute("aria-pressed","false");
 await page.getByRole("spinbutton",{name:"Talent per show"}).fill("150000");
 await page.getByRole("spinbutton",{name:"Cash reserve"}).fill("2000000");
 await expect(page.locator(".ppw-business-signing-check")).toHaveCount(0);
 // Costing a new wrestler is now handled where the actual offer is made.
 await expect(page.locator(".ppw-finance-snapshot").first()).toContainText("Weekly income");
 await expect(page.locator(".ppw-finance-snapshot").first()).toContainText("Weekly commitments");
 await expect(page.locator(".ppw-business-budget-preview")).toContainText("60,000");
 await page.getByRole("button",{name:"Save spending plan"}).click();
 await expect.poll(()=>methods.includes("setSpendingPlan"),{
  message:"Save should issue an authenticated non-debiting World command"
 }).toBe(true);
 await expect.poll(()=>saved!==null).toBe(true);
 expect(plan).toEqual({weeklyWageLimit:75000,showTalentLimit:150000,
  cashReserve:2000000});
 await expect(page.getByText("Your spending allocations are saved.")).toBeVisible();
 await expect(page.getByRole("spinbutton",{name:"Weekly wrestler wages"})).toHaveValue("75000");
 await expect(page.getByRole("spinbutton",{name:"Talent per show"})).toHaveValue("150000");
 await expect(page.getByRole("spinbutton",{name:"Cash reserve"})).toHaveValue("2000000");
 await expect(page.locator(".ppw-business-budget-preview")).toContainText("60,000");
 await page.screenshot({path:"test-results/presentation-screenshots/phase22-finance-spending-plan.png",fullPage:true,animations:"disabled"});
 expect(methods).toEqual(["business","setSpendingPlan","business"]);
});

for(const width of [320,390,430,1280]){
 test(`Board mandate can be chosen in Company Standing at ${width}px`,async({page},info)=>{
  await page.setViewportSize({width,height:830});
  let enrolled=false;
  await page.route("**/api/session",r=>r.fulfill({json:session}));
  await page.route("**/api/card",r=>{
   const p=r.request().postDataJSON();
   if(p.method==="setBoardMandate"){
    expect(p).toMatchObject({objective:"AUDIENCE",expectedRevision:4});
    enrolled=true;return r.fulfill({json:{status:"APPLIED"}});
   }
   if(p.method!=="business")return r.fulfill({json:{}});
   return r.fulfill({json:{name:"Home",tier:"LOCAL",year:1,week:5,phase:"OPEN",worldRevision:enrolled?5:4,
    cash:5000000,debt:0,mediaReach:70,financialDistress:"HEALTHY",standing:null,shows:[],
    rollingFourWeeks:{income:0,spending:0,net:0,byCategory:[]},recentTransactions:[],territories:[],
    commercialOffers:[],commercialAgreements:[],
    boardTerms:enrolled?null:{targetWeeks:25,audienceFloor:66},
    board:enrolled?{year:1,objective:"AUDIENCE",status:"ACTIVE",startedWeek:5,targetWeeks:25,qualifiedWeeks:0,
     confidence:60,audienceFloor:66}:null}});
  });
  await page.goto("/#/business-standing");
  await expect(page.locator(".ppw-board-mandate").getByText("Target 25 qualifying weeks.")).toBeVisible();
  await page.getByRole("button",{name:"Accept audience mandate"}).click();
  await page.getByRole("dialog").getByRole("button",{name:"Accept mandate",exact:true}).click();
  const board=page.locator(".ppw-board-mandate");
  await expect(board.getByText("60/100",{exact:true})).toBeVisible();
  await expect(board.getByText("Year 1 · In progress",{exact:true})).toBeVisible();
  await expect(page.getByRole("progressbar",{name:"Qualified weeks toward the board target"})).toBeVisible();
  await expect(page.getByRole("button",{name:"Withdraw mandate",exact:true})).toBeEnabled();
  await page.getByRole("heading",{name:"Board mandate",exact:true}).scrollIntoViewIfNeeded();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  await page.screenshot({path:info.outputPath("board-mandate-"+width+".png"),fullPage:true});
 });
}
