import {test,expect} from "@playwright/test";

const overview={
 world:{revision:4,name:"Playtest",year:1,week:1,phase:"OPEN",
  nextLockEpoch:Date.now()/1000+5000,serverEpoch:Date.now()/1000},
 membership:"ACTIVE",promotion:{id:"independent",name:"Independent",
  tier:"LOCAL",cash:2000000,debt:0,lastWeeklyNet:null,financialDistress:"HEALTHY"}
};
const session={worldId:"playtest",playerId:"owner",csrfToken:"csrf",overview,
 availablePromotions:[]};
const weekly={seriesId:"flagship",name:"weekly show",role:"FLAGSHIP",
 eventType:"REGULAR",cadenceWeeks:1,anchorWeek:0,importance:65,active:true};
const arena={
 venueId:"home-hall",marketId:"home",marketName:"Home market",name:"Town Hall",
 capacity:900,weeklyHireCost:6000,prestige:45,productionSuitability:60,
 awareness:55,liveStrength:52,loyalty:60,audiencePotential:65,
 wrestlingInterest:68,spendingIndex:74,strongestRival:null,home:true
};
function planner(revision:number,showCreated:boolean){
 return {worldName:"Playtest",promotionName:"Independent",year:1,week:1,
  worldRevision:revision,canEdit:true,homeMarketId:"home",
  venues:[arena],venuePressure:[],
  weeks:[{year:1,week:1,offset:0,required:true,major:false,canEdit:true,
   scheduled:[weekly],shows:showCreated?[{
    draftId:"created-on-server",year:1,week:1,status:"DRAFT",eventType:"REGULAR",
    bookingClass:"REGULAR",showSeriesId:null,showName:"Weekly show",
    day:5,marketId:"home",venueId:"home-hall",marketName:"Home market",
    venueName:"Town Hall",ticketStrategy:"STANDARD",ready:false,slots:0
   }]:[]}]
 };
}
test("iPhone retries a committed show with the SAME receipt after its response is lost",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const keys:string[]=[];let created=false;
 await page.route("**/api/session",route=>route.fulfill({json:session}));
 await page.route("**/api/card",async route=>{
  const body=route.request().postDataJSON();
  if(body.method==="planner"){
   await route.fulfill({json:planner(4,created)});
   return;
  }
  if(body.method!=="planShow")throw new Error("Unexpected request "+body.method);
  keys.push(body.requestId);
  expect(body).toMatchObject({expectedRevision:4,worldId:"playtest",
   promotionId:"independent",venueId:"home-hall",year:1,week:1,day:5});
  if(keys.length===1){
   created=true; // the database committed, but the mobile response disappeared.
   await route.fulfill({status:503,body:JSON.stringify({error:"Network interrupted"}),
    contentType:"application/json"});
  }else await route.fulfill({json:{status:"REPLAYED",revision:5,
   result:{draftId:"created-on-server",status:"CREATED"}}});
 });
 await page.goto("/#/planner");
 await page.getByRole("button",{name:"Plan weekly show"}).click();
 await page.getByRole("button",{name:"Save show"}).click();
 await expect(page.getByText(/Booking request failed/)).toBeVisible();
 await expect(page.getByRole("button",{name:"Save show"})).toBeVisible();
 await expect(page.getByLabel("Show venue")).toHaveValue("home-hall");
 await page.getByRole("button",{name:"Save show"}).click();
 await expect(page.getByRole("button",{name:"Edit card"})).toBeVisible();
 expect(keys).toHaveLength(2);
 expect(keys[0]).toBe(keys[1]);
 await expect(page.locator(".ppw-planner-week-show-name")).toHaveText("Weekly show");
 await expect(page.locator(".ppw-planner-week")).toContainText("Fri · Town Hall");
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
  .toBeLessThanOrEqual(1);
});

test("stale two-manager show planning never reports success or loses venue/day selection",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const attempts:Array<{id:string;revision:number}>=[];
 let revision=4,created=false;
 await page.route("**/api/session",route=>route.fulfill({json:session}));
 await page.route("**/api/card",async route=>{
  const body=route.request().postDataJSON();
  if(body.method==="planner"){
   await route.fulfill({json:planner(revision,created)});
   return;
  }
  if(body.method!=="planShow")throw new Error("Unexpected request "+body.method);
  attempts.push({id:body.requestId,revision:body.expectedRevision});
  if(attempts.length===1){
   revision=5;
   await route.fulfill({json:{status:"STALE",revision:5}});
  }else{
   created=true;
   await route.fulfill({json:{status:"APPLIED",revision:6,
    result:{draftId:"created-on-server",status:"CREATED"}}});
  }
 });
 await page.goto("/#/planner");
 await page.getByRole("button",{name:"Plan weekly show"}).click();
 await page.getByRole("button",{name:"Save show"}).click();
 await expect(page.getByText(/Plans have changed/)).toBeVisible();
 await expect(page.getByRole("button",{name:"Save show"})).toBeVisible();
 await expect(page.getByLabel("Show venue")).toHaveValue("home-hall");
 await expect(page.getByRole("group",{name:"Show day"})
  .getByRole("button",{name:"Friday"})).toHaveAttribute("aria-pressed","true");
 await page.getByRole("button",{name:"Save show"}).click();
 await expect(page.getByRole("button",{name:"Edit card"})).toBeVisible();
 expect(attempts).toHaveLength(2);
 expect(attempts.map(x=>x.revision)).toEqual([4,5]);
 expect(attempts[0]?.id).not.toBe(attempts[1]?.id);
});

test("iPhone Week 3 without a show edits, reorders and saves Week 4's confirmed-venue card",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const advancedSession={...session,overview:{...overview,world:{...overview.world,week:3}}};
 const alice={personId:"a",contractId:"deal-a"},bob={personId:"b",contractId:"deal-b"};
 const match={matchType:"SINGLES",family:"INDIVIDUAL",participants:[alice,bob],
  sides:[{sideId:"A",participants:[alice]},{sideId:"B",participants:[bob]}],
  scriptedWinnerSide:"A",plannedFinish:"CLEAN_PIN",intent:"COMPETITIVE",
  plannedLengthMinutes:18};
 let slots=[{slotId:"bout",kind:"MATCH",position:0,payload:match},
  {slotId:"promo",kind:"SEGMENT",position:1,payload:{
   kind:"PROMO",actorIds:["a"],participants:[alice],outcome:"HAPPENS",durationMinutes:5}}];
 const futureShow={draftId:"next-week",year:1,week:4,status:"DRAFT",eventType:"REGULAR",
  bookingClass:"REGULAR",showSeriesId:null,showName:"Next Week Live",day:5,
  marketId:"home",venueId:"home-hall",marketName:"Home market",
  venueName:"Town Hall",ticketStrategy:"STANDARD",ready:false,slots:2};
 let revision=4,saveCount=0;
 const plans=()=>({worldName:"Playtest",promotionName:"Independent",year:1,week:3,
  worldRevision:revision,canEdit:true,homeMarketId:"home",
  venues:[arena],venuePressure:[],
  weeks:[{year:1,week:3,offset:0,required:false,major:false,canEdit:true,
   scheduled:[],shows:[]},
   {year:1,week:4,offset:1,required:true,major:false,canEdit:true,
    scheduled:[],shows:[futureShow]}]});
 await page.route("**/api/session",route=>route.fulfill({json:advancedSession}));
 await page.route("**/api/card",route=>{
  const request=route.request().postDataJSON();
  if(request.method==="planner")return route.fulfill({json:plans()});
  if(request.method==="load"){
   expect(request.showId).toBe("next-week");
   return route.fulfill({json:{
    showId:"next-week",year:1,week:4,worldRevision:revision,canEdit:true,ready:false,
    day:5,venueId:"home-hall",showName:"Next Week Live",promotionName:"Independent",
    venueName:"Town Hall",marketName:"Home market",bookingClass:"REGULAR",
    ticketStrategy:"STANDARD",championships:[],programmes:[],programmeLinks:[],
    selectedPeople:[{personId:"a",name:"Alexis",division:"WOMEN"},
     {personId:"b",name:"Blake",division:"MEN"}],slots
   }});
  }
  if(request.method==="save"){
   expect(request.showId).toBe("next-week");
   expect(request.expectedRevision).toBe(revision);
   expect(request.matches).toHaveLength(1);
   expect(request.segments).toHaveLength(1);
   expect(request.runningOrder).toEqual(["promo","bout"]);
   slots=[slots[1]!,slots[0]!].map((s,i)=>({...s,position:i}));
   revision++;saveCount++;
   return route.fulfill({json:{status:"APPLIED",revision,result:{showId:"next-week"}}});
  }
  return route.fulfill({json:{}});
 });
 await page.goto("/#/planner");
 await page.getByRole("button",{name:"Edit card"}).click();
 await expect(page).toHaveURL(/#\/card$/);
 await expect(page.locator(".ppw-card-show-copy").getByText("Next Week Live")).toBeVisible();
 await expect(page.locator(".ppw-card-show-location").getByText("Town Hall")).toBeVisible();
 // Reordering uses compact, portrait-free tickets rather than full-size artwork.
 await expect(page.locator(".ppw-card")).toHaveCount(2);
 await expect(page.locator(".ppw-match-broadcast")).toHaveCount(0);
 await expect(page.locator(".ppw-card-lineup")).toHaveCount(2);
 await page.locator(".ppw-card-grip").first().press("ArrowDown");
 await expect(page.locator(".ppw-card").first()).toHaveAttribute("data-booking-slot-id","promo");
 await page.getByRole("button",{name:"Save changes"}).click();
 await expect(page.getByText("Show card saved")).toBeVisible();
 expect(saveCount).toBe(1);
 await page.reload();
 await expect(page.locator(".ppw-card").first()).toHaveAttribute("data-booking-slot-id","promo");
 await expect(page.locator(".ppw-match-broadcast")).toHaveCount(0);
});

test("the Planner uses real booked PPV names without repeating full poster assets or reads",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const methods:string[]=[];
 await page.route("**/api/session",route=>route.fulfill({json:session}));
 await page.route("**/api/card",route=>{
  const body=route.request().postDataJSON() as {method:string};
  methods.push(body.method);
  if(body.method!=="planner")throw Error("Unexpected planner call "+body.method);
  const premium={draftId:"ppv-draft",year:1,week:1,status:"DRAFT",
   eventType:"MAJOR",bookingClass:"PREMIUM",showSeriesId:"special",
   showName:"Midnight Ascension",day:5,marketId:"home",venueId:"home-hall",
   marketName:"Home market",venueName:"Town Hall",ticketStrategy:"STANDARD",
   ready:false,slots:2};
  const data=planner(4,false);
  data.weeks[0]!.shows.push(premium as never);
  return route.fulfill({json:{...data,eventPosterStyle:"AFTERSHOCK"}});
 });
 await page.goto("/#/planner");
 await expect(page.locator(".ppw-event-poster")).toHaveCount(0);
 await expect(page.locator(".ppw-planner-week-show-name")).toHaveText("Midnight Ascension");
 await expect(page.locator(".ppw-planner-week")).toContainText("Midnight Ascension");
 expect(methods).toEqual(["planner"]);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
  .toBeLessThanOrEqual(1);
});

test("iPhone Planner fixes a signed Thursday TV slot while PPVs default to Saturday and remain flexible",async({page})=>{
 await page.setViewportSize({width:320,height:720});
 const calls:Array<{method:string;day?:number;eventType?:string}>=[];
 const premium={seriesId:"autumn-ppv",name:"Autumn Slam",eventType:"MAJOR",
  role:"PREMIUM",cadenceWeeks:52,anchorWeek:0,importance:85,active:true};
 const slot={offerCode:"BROADCAST_GROWTH",networkName:"VibeFlix",
  day:4,hour:20,startWeekIndex:0,endWeekIndex:25};
 await page.route("**/api/session",r=>r.fulfill({json:session}));
 await page.route("**/api/card",route=>{
  const q=route.request().postDataJSON() as {method:string;day?:number;eventType?:string};
  calls.push({method:q.method,...(typeof q.day==="number"?{day:q.day}:{})});
  if(q.method==="planner")return route.fulfill({json:{
   ...planner(4,false),broadcastSlot:slot,
   sameNight:[{promotionName:"Metro Wrestling Alliance",networkName:"Circuit One",startWeekIndex:0,endWeekIndex:25,
    announced:[{weekIndex:0,mainEvent:"Rhea Stone vs Kai Mercer"}]}],
   weeks:[{...planner(4,false).weeks[0]!,scheduled:[weekly,premium]}]
  }});
  if(q.method==="planShow")return route.fulfill({json:{status:"APPLIED",revision:5,
   result:{draftId:"planned-on-server",status:"CREATED"}}});
  return route.fulfill({json:{}});
 });
 await page.goto("/#/planner");
 await page.getByRole("button",{name:"Plan weekly show"}).click();
 await expect(page.getByText("Thursday · 20:00")).toBeVisible();
 await expect(page.getByText(/VibeFlix · Fixed by your broadcast agreement/))
  .toBeVisible();
 // MPR11.9 3.7b: a rival in the same TV window, with its announced main event.
 await expect(page.getByText("HEAD TO HEAD")).toBeVisible();
 await expect(page.getByText("Metro Wrestling Alliance · Circuit One · Announced main event: Rhea Stone vs Kai Mercer")).toBeVisible();
 await expect(page.getByRole("group",{name:"Show day"})).toHaveCount(0);
 await page.getByRole("button",{name:"Save show"}).click();
 await expect.poll(()=>calls.filter(c=>c.method==="planShow")).toEqual([
  {method:"planShow",day:4}
 ]);
 // The button's async handler may not finish before a Playwright click returns.
 // Assert the exact request and completed Planner transition, not a fixed delay.
 await expect(page.getByRole("button",{name:"Book PPV · Autumn Slam"})).toBeVisible();
 await page.getByRole("button",{name:"Book PPV · Autumn Slam"}).click();
 const ppv=page.getByRole("group",{name:"Show day"});
 await expect(ppv.getByRole("button",{name:"Saturday"})).toHaveAttribute("aria-pressed","true");
 await expect(page.getByText(/PPVs normally run on Saturday or Sunday/)).toBeVisible();
 await ppv.getByRole("button",{name:"Sunday"}).click();
 await expect(ppv.getByRole("button",{name:"Sunday"})).toHaveAttribute("aria-pressed","true");
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
  .toBeLessThanOrEqual(1);
});

test("The signed TV night has an accessible route to request a broadcaster change",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const seen:string[]=[];
 await page.route("**/api/session",r=>r.fulfill({json:session}));
 await page.route("**/api/card",route=>{
  const q=route.request().postDataJSON() as {method:string};
  seen.push(q.method);
  if(q.method==="planner")return route.fulfill({json:{
   ...planner(4,false),broadcastSlot:{
    offerCode:"BROADCAST_GROWTH",networkName:"VibeFlix",
    day:4,hour:20,startWeekIndex:0,endWeekIndex:25}
  }});
  if(q.method==="business")return route.fulfill({json:{
   worldRevision:4,year:1,week:1,promotionName:"Independent",
   cash:3000000,debt:0,tier:"LOCAL",homeTerritory:"Home market",
   shows:[],commercialOffers:[],commercialQualified:[],
   commercialAgreements:[{dealId:"signed-broadcast",kind:"BROADCAST",
    offerCode:"BROADCAST_GROWTH",source:"HUMAN",
    weeklyIncome:312000,baselineIncome:100000,reachIncrease:10,
    startWeekIndex:0,endWeekIndex:25,airingDay:4,airingHour:20}],
   partnerInventory:[],competitorBroadcasts:[]
  }});
  return route.fulfill({json:{}});
 });
 await page.goto("/#/planner");
 await page.getByRole("button",{name:"Plan weekly show"}).click();
 await page.getByRole("button",{name:"Request another broadcast day"}).click();
 await expect(page.getByRole("heading",{name:"Commercials",level:1})).toBeVisible();
 await expect(page.getByText(/Your contracted TV night.*Thursday at 20:00/)).toBeVisible();
 await expect(page.getByRole("button",{name:"Request a different broadcast day"})).toBeVisible();
 await expect(page.getByRole("button",{name:"← Business",exact:true})).toHaveCount(0);
 await page.getByRole("button",{name:"← Show Planner",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Show Planner"})).toBeVisible();
 await expect(page.getByText("Thursday · 20:00")).toBeVisible();
 await expect(page.getByRole("button",{name:"Save show"})).toBeVisible();
 expect(seen).toEqual(["planner","business","planner"]);
});

test("Saturday network television moves the PPV weekend default to Sunday",async({page})=>{
 await page.setViewportSize({width:320,height:720});
 const premium={seriesId:"summer-showdown",name:"Summer Showdown",
  role:"PREMIUM",eventType:"MAJOR",cadenceWeeks:52,anchorWeek:0,
  importance:88,active:true};
 await page.route("**/api/session",r=>r.fulfill({json:session}));
 await page.route("**/api/card",r=>r.fulfill({json:{
  ...planner(4,false),broadcastSlot:{
   offerCode:"BROADCAST_TV",networkName:"BBS Sports",day:6,hour:20,
   startWeekIndex:0,endWeekIndex:25
  },
  weeks:[{...planner(4,false).weeks[0]!,scheduled:[weekly,premium]}]
 }}));
 await page.goto("/#/planner");
 await page.getByRole("button",{name:"Book PPV · Summer Showdown"}).click();
 const date=page.getByRole("group",{name:"Show day"});
 await expect(date.getByRole("button",{name:"Sunday"})).toHaveAttribute("aria-pressed","true");
 await date.getByRole("button",{name:"Friday"}).click();
 await expect(date.getByRole("button",{name:"Friday"})).toHaveAttribute("aria-pressed","true");
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
  .toBeLessThanOrEqual(1);
});
