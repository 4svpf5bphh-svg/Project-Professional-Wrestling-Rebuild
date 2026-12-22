import {test,expect} from "@playwright/test";

test("320px Business commercial agreements are optional, readable and consented once",async({page})=>{
 await page.setViewportSize({width:320,height:720});
 let revision=5,signed=false,airingDay=5;
 const methods:string[]=[];
 const offer={
  code:"BROADCAST_GROWTH",kind:"BROADCAST",name:"Audience-first streaming",
  description:"Sacrifice some guaranteed income for a wider audience.",
  weeklyIncome:312000,reachIncrease:15,termWeeks:26,
  obligation:"Maintain your normal programme of shows."
 };
 const owner={world:{revision,name:"Genesis",year:1,week:5,phase:"OPEN",
  nextLockEpoch:Date.now()/1000+5000,serverEpoch:Date.now()/1000},
  membership:"ACTIVE",promotion:{id:"indie",name:"Independent Wrestling",
   tier:"LOCAL",cash:500000,debt:0}};
 await page.route("**/api/session",route=>route.fulfill({json:{
  worldId:"genesis",playerId:"owner",csrfToken:"opaque",overview:owner,
  availablePromotions:[]}}));
 await page.route("**/api/card",route=>{
  const data=route.request().postDataJSON() as Record<string,unknown>;
  methods.push(data.method as string);
  if(data.method==="requestBroadcastDay"){
   expect(data.dealId).toBe("broadcast-1");
   expect(data.expectedRevision).toBe(revision);
   expect(data.requestId).toMatch(/^[0-9a-f-]{36}$/);
   expect(data.playerId).toBeUndefined();
   expect(route.request().headers()["x-ppw-csrf"]).toBe("opaque");
   if(airingDay!==5)return route.fulfill({status:403,json:{}});
   expect(data.requestedDay).toBe(4);
   airingDay=4;revision++;
   return route.fulfill({json:{status:"APPLIED",revision,result:{
    networkResponse:"Your network approved Thursday as your new recurring TV day."}}});
  }
  if(data.method==="signCommercial"){
   expect(data.offerCode).toBe("BROADCAST_GROWTH");
   expect(data.expectedRevision).toBe(5);
   expect(data.requestId).toMatch(/^[0-9a-f-]{36}$/);
   expect(data.playerId).toBeUndefined();
   revision=6;signed=true;
   return route.fulfill({json:{status:"APPLIED",revision,
    result:{accepted:true,weeklyIncome:312000}}});
  }
  return route.fulfill({json:{
   name:"Independent Wrestling",tier:"LOCAL",year:1,week:5,worldRevision:revision,
   phase:"OPEN",homeMarketName:"Territory 0",mediaReach:signed?105:90,
   cash:500000,debt:0,standing:null,
   weeklyMediaIncome:signed?312000:300000,weeklySponsorIncome:25000,
   weeklyFixedOverhead:60000,weeklyGuarantees:15000,weeklyStaffPayroll:0,
   recurringMargin:250000,lastWeeklyNet:0,runwayWeeks:null,
   financialDistress:"HEALTHY",shows:[],territories:[],recentTransactions:[],
   rollingFourWeeks:{income:0,spending:0,net:0,byCategory:[]},
   commercialAgreements:signed?[{dealId:"broadcast-1",kind:"BROADCAST",
    offerCode:"BROADCAST_GROWTH",weeklyIncome:312000,baselineIncome:300000,
    reachIncrease:15,startWeekIndex:4,endWeekIndex:29,source:"HUMAN",
    airingDay,airingHour:20,
    networkReview:{dealId:"broadcast-1",offerCode:"BROADCAST_GROWTH",
     reviewWeekIndex:4,target:0.11,rating:0.0,showId:"tv-4",
     status:"BELOW_TARGET",missedConsecutively:3,previousMisses:2,
     milestone:"WARNING",bonusEligible:false}}]:[],
   commercialOffers:signed?[]:[offer]
  }});
 });
 await page.goto("/#/commercials");
 await expect(page.getByRole("heading",{name:"Commercials",level:1})).toBeVisible();
 await expect(page.getByText("VibeFlix",{exact:true})).toBeVisible();
 await expect(page.getByText("$312,000/week")).toBeVisible();
 await expect(page.getByText("26 weeks")).toBeVisible();
 const vibeFlix=page.locator("article.ppw-commercial-offer").filter({hasText:"VibeFlix"});
 const reach=vibeFlix.locator("dl > div").filter({has:page.getByText("Distribution reach",{exact:true})});
 await expect(reach.getByText("Distribution reach",{exact:true})).toBeVisible();
 await expect(reach.getByText("+15",{exact:true})).toBeVisible();
 expect(methods).toEqual(["business"]);
 await page.getByRole("button",{name:"Sign VibeFlix"}).click();
 await page.getByRole("dialog",{name:"Submit commercial offer?"}).getByRole("button",{name:"Cancel",exact:true}).click();
 expect(methods).toEqual(["business"]);
 await page.getByRole("button",{name:"Sign VibeFlix"}).click();
 await page.getByRole("dialog",{name:"Submit commercial offer?"}).getByRole("button",{name:"Submit offer",exact:true}).click();
 await expect(page.getByText(/Commercial agreement signed/)).toBeVisible();
 const networks=page.getByRole("tabpanel",{name:"Networks & streaming"});
 await expect(networks.getByText("26 weeks",{exact:true})).toBeVisible();
 await expect(page.locator(".ppw-commercial-partner-review")).toContainText("AT RISK");
 await expect(page.locator(".ppw-commercial-partner-review")).toContainText("0.00 TV");
 await expect(networks.getByText("$312,000",{exact:true})).toBeVisible();
 const catalogue=networks.locator(".ppw-commercial-market-browser");
 await expect(catalogue).not.toHaveAttribute("open","");
 await catalogue.locator("summary").click();
 await expect(catalogue).toHaveAttribute("open","");
 await expect(page.locator(".ppw-commercial-slot")).toContainText("Friday at 20:00");
 await expect(page.getByRole("button",{name:"Sign VibeFlix"})).toHaveCount(0);
 expect(methods).toEqual(["business","signCommercial","business"]);
 await page.getByRole("button",{name:"Request a different broadcast day"}).click();
 await page.getByRole("button",{name:"Thursday",exact:true}).click();
 await page.getByRole("button",{name:"Ask the network"}).click();
 await page.getByRole("dialog",{name:"Request Thursday from your network?"}).getByRole("button",{name:"Cancel",exact:true}).click();
 expect(methods).toEqual(["business","signCommercial","business"]);
 await page.getByRole("button",{name:"Ask the network"}).click();
 await page.getByRole("dialog",{name:"Request Thursday from your network?"}).getByRole("button",{name:"Request change",exact:true}).click();
 await expect(page.getByText("Your network approved Thursday as your new recurring TV day.")).toBeVisible();
 await expect(page.locator(".ppw-commercial-slot")).toContainText("Thursday at 20:00");
 expect(methods).toEqual(["business","signCommercial","business","requestBroadcastDay","business"]);
 await page.getByRole("button",{name:"Request a different broadcast day"}).click();
 await page.getByRole("button",{name:"Friday",exact:true}).click();
 await page.getByRole("button",{name:"Ask the network"}).click();
 await page.getByRole("dialog",{name:"Request Friday from your network?"}).getByRole("button",{name:"Request change",exact:true}).click();
 await expect(page.getByText(/session cannot perform this action/i)).toBeVisible();
 await expect(page.locator(".ppw-commercial-slot")).toContainText("Thursday at 20:00");
 expect(methods.filter(method=>method==="requestBroadcastDay")).toHaveLength(2);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
  .toBeLessThanOrEqual(1);
});

for(const width of [320,390]){
 test(`iPhone ${width}px Home alerts only after a commercial deal actually expires`,async({page})=>{
  await page.setViewportSize({width,height:780});
  let renewalDue=true;
  const calls:string[]=[];
  const overview=()=>({
   world:{revision:7,name:"Genesis",year:1,week:32,phase:"OPEN",
    nextLockEpoch:Date.now()/1000+5000,serverEpoch:Date.now()/1000},
   membership:"ACTIVE",promotion:{id:"indie",name:"Independent Wrestling",
    tier:"LOCAL",cash:500000,debt:0,lastWeeklyNet:2000,financialDistress:"HEALTHY",
    attention:{plannedShows:1,unpreparedShow:false,pendingBackstage:false,
     expiringTalent:false,pendingContractOffers:false,
     businessUpdates:renewalDue?[{id:"business-update:103",kind:"COMMERCIAL_EXPIRED",
      year:1,week:31,prestigeDelta:null,before:null,after:null}]:[]}}
  });
  await page.route("**/api/session",route=>route.fulfill({json:{
   worldId:"genesis",playerId:"owner",csrfToken:"opaque",
   overview:overview(),availablePromotions:[]
  }}));
  await page.route("**/api/card",route=>{
   const input=route.request().postDataJSON() as {method:string};
   calls.push(input.method);
   if(input.method==="overview")return route.fulfill({json:overview()});
   return route.fulfill({json:{}});
  });
  await page.goto("/#/home");
  await expect(page.getByRole("button",{name:/Next [Ss]how/})).toBeVisible();
  await expect(page.locator(".ppw-home-brief")).toBeVisible();
   await expect(page.locator(".ppw-home-brief")).toContainText("No management issues require attention");
  await expect(page.getByRole("heading",{name:"Company updates"})).toHaveCount(0);
  await expect(page.getByText("Previous broadcast deal ended")).toHaveCount(0);
  await expect(page.getByText("AGREEMENT ENDED")).toHaveCount(0);
  expect(calls.filter(method=>method==="overview")).toEqual(["overview"]);
  renewalDue=false;
  await page.goto("/#/home");
  await expect(page.getByText("Previous broadcast deal ended")).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
   .toBeLessThanOrEqual(1);
 });
}

for(const width of [320,390]){
 test(`World-exclusive partners and ratings-war coverage remain legible at ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:780});
  const calls:string[]=[];
  await page.route("**/api/session",route=>route.fulfill({json:{
   worldId:"world",playerId:"owner",csrfToken:"opaque",
   overview:{world:{revision:7,name:"World",year:1,week:6,phase:"OPEN",
    nextLockEpoch:Date.now()/1000+5000,serverEpoch:Date.now()/1000},
    membership:"ACTIVE",promotion:{id:"mine",name:"CWA",tier:"NATIONAL",
     cash:5_000_000,debt:0}},availablePromotions:[]
  }}));
  await page.route("**/api/card",route=>{
   const input=route.request().postDataJSON() as {method:string};
   calls.push(input.method);
   return route.fulfill({json:{
    name:"CWA",tier:"NATIONAL",year:1,week:6,worldRevision:7,phase:"OPEN",
    homeMarketName:"Midlands",mediaReach:85,cash:5_000_000,debt:0,
    standing:null,
    competition:{promotionId:"rival",name:"Rival Wrestling",tier:"NATIONAL",
     humanManaged:false,reviewedWeekIndex:0,sinceWeekIndex:0,
     ownShowCount:5,rivalShowCount:5,ownAvgCrowd:79,rivalAvgCrowd:81,
     ownAvgAttendance:5000,rivalAvgAttendance:5500,
     ownReach:85,rivalReach:82,ownTvRating:2.7,rivalTvRating:3.1,
     targetName:null,targetTier:null,provisional:false},
    weeklyMediaIncome:250_000,weeklySponsorIncome:22_000,
    weeklyFixedOverhead:60_000,weeklyGuarantees:45_000,weeklyStaffPayroll:5_000,
    recurringMargin:162_000,lastWeeklyNet:23_000,runwayWeeks:null,
    financialDistress:"HEALTHY",territories:[],recentTransactions:[],
    rollingFourWeeks:{income:0,spending:0,net:0,byCategory:[]},
    remainingRosterPotential:2_000_000,remainingRosterGuaranteed:1_600_000,
    recentTvEpisodes:3,averageTvRating:2.2,recentAverageCrowd:82,
    shows:[{year:1,week:5,name:"Ascension",audience:{
     format:"TV",householdRating:2.7,estimatedViewers:4_200_000,ppvBuys:null}}],
    competitorBroadcasts:[
     {promotionId:"rival",name:"Rival Wrestling",showName:"Collision",
      day:5,year:1,week:6,householdRating:3.1,estimatedViewers:5_000_000,
      networkOfferCode:"BROADCAST_GROWTH",isYours:false},
     {promotionId:"mine",name:"CWA",showName:"Ascension",
      day:2,year:1,week:5,householdRating:2.7,estimatedViewers:4_200_000,
      networkOfferCode:"BROADCAST_TV",isYours:true}],
    partnerInventory:[
     {offerCode:"BROADCAST_GROWTH",promotionId:"rival",promotionName:"Rival Wrestling",
      endWeekIndex:27,kind:"BROADCAST"},
     {offerCode:"SPONSOR_LOCAL",promotionId:"rival",promotionName:"Rival Wrestling",
      endWeekIndex:20,kind:"SPONSOR"}],
    commercialAgreements:[],
    commercialQualified:[{code:"SPONSOR_GEAR",kind:"SPONSOR"}],
    commercialOffers:[{code:"SPONSOR_GEAR",kind:"SPONSOR",
     name:"Ironclad Workwear",description:"Reliable regional partner",
     weeklyIncome:24_000,reachIncrease:0,termWeeks:26,
     obligation:"Keep staging shows."}]
   }});
  });
  // Each independently addressable Business desk should request data once.
  // Avoid the old intermediate Company route, which added a redundant read.
  await page.goto("/#/finances");
  await expect(page.getByRole("heading",{name:"Financial position"})).toBeVisible();
  await expect(page.locator(".ppw-finance-bank")).toContainText("$5,000,000");
  await page.goto("/#/ratings-war");
  const war=page.locator(".ppw-ratings-war-desk");
  await expect(war.getByRole("heading",{name:"Ratings War"})).toBeVisible();
  await expect(war.locator(".ppw-ratings-war-faceoff")).toContainText("CWA");
  await expect(war.locator(".ppw-ratings-war-faceoff")).toContainText("Rival Wrestling");
  await expect(war.locator(".ppw-ratings-war-result")).toContainText(
   "Rival Wrestling leads by 0.4 rating points.");
  await expect(war.getByRole("table",{name:"CWA TV audience history"}).getByRole("row")).toHaveCount(2);
  await page.goto("/#/commercials");
  await expect(page.getByRole("heading",{name:"Commercials",level:1})).toBeVisible();
  await expect(page.getByRole("heading",{name:"Ratings war"})).toHaveCount(0);
  await page.getByText("Explore other networks",{exact:true}).click();
  const v=page.locator('.ppw-commercial-offer[data-availability="TAKEN"]')
   .filter({has:page.locator('.ppw-commercial-brand[data-code="BROADCAST_GROWTH"]')});
  await expect(v.locator("svg")).toBeVisible();
  await expect(v).toContainText("Exclusive partner of Rival Wrestling");
  await expect(v.getByRole("button",{name:"Sign VibeFlix"})).toHaveCount(0);
  await page.getByRole("tab",{name:"Sponsors"}).click();
  const iron=page.locator('.ppw-commercial-brand[data-code="SPONSOR_GEAR"]');
  await expect(iron.locator("svg")).toBeVisible();
  await expect(page.getByRole("button",{name:"Sign Ironclad Workwear"})).toBeVisible();
  await page.getByText("Explore other sponsors",{exact:true}).click();
  const heldSponsor=page.getByRole("tabpanel",{name:"Sponsors"}).locator(".ppw-commercial-offer[data-availability='TAKEN']");
  await expect(heldSponsor).toContainText("Jack's Crematorium");
  await expect(heldSponsor).toContainText("Rival Wrestling");
  expect(calls).toEqual(["business","business","business"]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
   .toBeLessThanOrEqual(1);
 });
}

test("Ratings war keeps a lower-ranked owner visible and ignores legacy PPV rows without buys",async({page})=>{
 await page.setViewportSize({width:320,height:740});
 let calls=0;
 await page.route("**/api/session",r=>r.fulfill({json:{
  worldId:"world",playerId:"owner",csrfToken:"opaque",
  overview:{world:{revision:6,name:"World",year:1,week:11,phase:"OPEN",
   nextLockEpoch:Date.now()/1000+5000,serverEpoch:Date.now()/1000},
   membership:"ACTIVE",promotion:{id:"mine",name:"CWA",tier:"LOCAL",
    cash:1_000_000,debt:0}},availablePromotions:[]
 }}));
 await page.route("**/api/card",r=>{
  calls++;
  return r.fulfill({json:{
   name:"CWA",tier:"LOCAL",year:1,week:11,worldRevision:6,phase:"OPEN",
   cash:1_000_000,debt:0,homeMarketName:"Midlands",mediaReach:70,
   weeklyMediaIncome:12000,weeklySponsorIncome:3000,weeklyFixedOverhead:5000,
   weeklyGuarantees:2000,weeklyStaffPayroll:0,recurringMargin:8000,
   lastWeeklyNet:0,runwayWeeks:null,financialDistress:"HEALTHY",
   standing:null,territories:[],recentTransactions:[],
   rollingFourWeeks:{income:0,spending:0,net:0,byCategory:[]},
   commercialAgreements:[],commercialOffers:[],partnerInventory:[],
   recentTvEpisodes:1,averageTvRating:.3,recentAverageCrowd:70,
   shows:[{name:"Special",year:1,week:10,
    audience:{format:"PPV",householdRating:null,estimatedViewers:null,ppvBuys:null}}],
   competitorBroadcasts:[
    ...Array.from({length:8},(_,i)=>({promotionId:"r"+i,
     name:"Rival "+i,showName:"Weekly",day:5,year:1,week:10,
     householdRating:4-i*.4,estimatedViewers:100000,networkOfferCode:null,
     isYours:false})),
    {promotionId:"mine",name:"CWA",showName:"Ascension",day:2,year:1,
     week:10,householdRating:.3,estimatedViewers:20000,
     networkOfferCode:null,isYours:true}]
  }});
 });
 await page.goto("/#/ratings-war");
 await expect(page.getByText(/YOUR POSITION/)).toContainText("#9 OF 9");
 await expect(page.locator(".ppw-ratings-war-rival[data-own=true]")).toContainText("#9 · CWA");
 await expect(page.locator(".ppw-ratings-war-leaderboard")).toBeVisible();
 await expect(page.getByText(/PPV buys/)).toHaveCount(0);
 expect(calls).toBe(1);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
  .toBeLessThanOrEqual(1);
});

test("320px VibeFlix honours fortnightly slots without disguising an earlier missed episode",async({page})=>{
 await page.setViewportSize({width:320,height:720});
 const owner={world:{revision:8,name:"Genesis",year:1,week:5,phase:"OPEN",
  nextLockEpoch:Date.now()/1000+5000,serverEpoch:Date.now()/1000},
  membership:"ACTIVE",promotion:{id:"cwa",name:"CWA",tier:"LOCAL",cash:500000,debt:0}};
 const view={name:"CWA",tier:"LOCAL",year:1,week:5,worldRevision:8,phase:"OPEN",
  homeMarketName:"Midlands",mediaReach:80,cash:500000,debt:0,standing:null,
  weeklyMediaIncome:10000,weeklySponsorIncome:0,
  weeklyFixedOverhead:2000,weeklyGuarantees:3000,weeklyStaffPayroll:0,
  recurringMargin:5000,lastWeeklyNet:0,runwayWeeks:null,financialDistress:"HEALTHY",
  shows:[],territories:[],recentTransactions:[],
  rollingFourWeeks:{income:0,spending:0,net:0,byCategory:[]},
  commercialOffers:[],commercialAgreements:[{
   dealId:"deal-vibeflix",kind:"BROADCAST",offerCode:"BROADCAST_GROWTH",
   weeklyIncome:10000,baselineIncome:0,reachIncrease:8,source:"HUMAN",
   startWeekIndex:2,endWeekIndex:30,airingDay:5,airingHour:20,
   regularSchedule:[{cadenceWeeks:2,anchorWeek:2}],
   networkReview:{dealId:"deal-vibeflix",offerCode:"BROADCAST_GROWTH",
    reviewWeekIndex:3,target:0.11,rating:null,showId:null,
    status:"OFF_WEEK",missedConsecutively:1,previousMisses:1,
    milestone:null,bonusEligible:false}
  }]};
 await page.route("**/api/session",route=>route.fulfill({json:{
  worldId:"genesis",playerId:"owner",csrfToken:"opaque",overview:owner,
  availablePromotions:[]}}));
 await page.route("**/api/card",route=>route.fulfill({json:view}));
 await page.goto("/#/commercials");
 const slot=page.locator(".ppw-commercial-slot").first();
 await expect(slot).toContainText("Friday at 20:00 · Every other week");
 await expect(slot).not.toContainText("Weekly shows fixed");
 const review=page.locator(".ppw-commercial-partner-review");
 await expect(review).toContainText("SCHEDULED OFF WEEK");
 await expect(review).toContainText("No new episode was due");
 await expect(review).toContainText("Earlier missed broadcasts still count");
 await expect(review).not.toContainText("Performance bonus not earned this week");
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
  .toBeLessThanOrEqual(1);
});

for(const changed of [false,true])
 test(changed?"A bid whose terms moved is not sent, and says so on screen":"A bid survives another player's move and confirms it on screen",async({page})=>{
  await page.setViewportSize({width:390,height:844});
  let revision=5,weeklyIncome=312000;
  const bids:number[]=[];
  const offers=()=>["BROADCAST_GROWTH","BROADCAST_STABLE"].map(code=>({code,kind:"BROADCAST",name:code,description:"",
   weeklyIncome,reachIncrease:15,termWeeks:26,obligation:"Maintain your normal programme of shows."}));
  const owner={world:{revision,name:"Genesis",year:1,week:5,phase:"OPEN",
   nextLockEpoch:Date.now()/1000+5000,serverEpoch:Date.now()/1000},
   membership:"ACTIVE",promotion:{id:"indie",name:"Independent Wrestling",tier:"LOCAL",cash:500000,debt:0}};
  await page.route("**/api/session",route=>route.fulfill({json:{
   worldId:"genesis",playerId:"owner",csrfToken:"opaque",overview:owner,availablePromotions:[]}}));
  await page.route("**/api/card",route=>{
   const data=route.request().postDataJSON() as Record<string,unknown>;
   if(data.method==="signCommercial"){
    bids.push(data.expectedRevision as number);
    if(bids.length===1){
     // The other player acts while the confirmation is open.
     revision=6;if(changed)weeklyIncome=290000;
     return route.fulfill({json:{status:"STALE",revision}});
    }
    revision=7;
    return route.fulfill({json:{status:"APPLIED",revision,result:{accepted:false,pending:true}}});
   }
   return route.fulfill({json:{
    name:"Independent Wrestling",tier:"LOCAL",year:1,week:5,worldRevision:revision,phase:"OPEN",homeMarketName:"Territory 0",mediaReach:90,
    cash:500000,debt:0,standing:null,weeklyMediaIncome:0,weeklySponsorIncome:0,weeklyFixedOverhead:60000,weeklyGuarantees:15000,weeklyStaffPayroll:0,
    recurringMargin:0,lastWeeklyNet:0,runwayWeeks:null,financialDistress:"HEALTHY",shows:[],territories:[],recentTransactions:[],
    rollingFourWeeks:{income:0,spending:0,net:0,byCategory:[]},commercialMarketShared:true,commercialAgreements:[],commercialOffers:offers()}});
  });
  await page.goto("/#/commercials");
  await page.getByRole("button",{name:"Sign VibeFlix"}).click();
  await page.getByRole("dialog",{name:"Submit commercial offer?"}).getByRole("button",{name:"Submit offer",exact:true}).click();
  await expect(page.getByText(changed?/Your bid was not submitted because the World changed/:"Private commercial offer submitted for this World Lock.")).toBeInViewport();
  expect(bids).toEqual(changed?[5]:[5,6]);
 });
