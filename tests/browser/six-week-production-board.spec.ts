import {test,expect} from "@playwright/test";

const session={
 worldId:"build",playerId:"owner",csrfToken:"csrf",
 overview:{world:{revision:6,name:"PPW",year:1,week:1,phase:"OPEN",
  nextLockEpoch:Date.now()/1000+5000,serverEpoch:Date.now()/1000},
  membership:"ACTIVE",promotion:{id:"cwa",name:"CWA",
   tier:"LOCAL",cash:1000000,debt:0,lastWeeklyNet:null,financialDistress:"HEALTHY"}},
 availablePromotions:[]
};
const weekly={seriesId:"tv",name:"CWA Weekly",role:"FLAGSHIP",
 eventType:"REGULAR",cadenceWeeks:1,anchorWeek:0,importance:70,active:true};
const premium={...weekly,seriesId:"ppv",name:"Spring Riot",
 role:"PREMIUM",eventType:"MAJOR"};
const venue={venueId:"hall",marketId:"home",marketName:"Home",
 name:"Hall",capacity:500,weeklyHireCost:3000,prestige:50,
 productionSuitability:60,awareness:50,liveStrength:50,loyalty:50,
 audiencePotential:50,wrestlingInterest:50,spendingIndex:50,
 strongestRival:null,home:true};
const show=(week:number,status:string,ready:boolean)=>({
 draftId:"card-"+week,year:1,week,status,
 eventType:"REGULAR",bookingClass:"REGULAR",showSeriesId:"tv",
 showName:"CWA Weekly",day:5,marketId:"home",venueId:"hall",
 marketName:"Home",venueName:"Hall",ticketStrategy:"STANDARD",
 ready,slots:2
});
const planner=()=>({
 worldName:"PPW",promotionName:"CWA",year:1,week:1,
 worldRevision:6,canEdit:true,homeMarketId:"home",
 venues:[venue],venuePressure:[],
 weeks:Array.from({length:7},(_,offset)=>({
  year:1,week:offset+1,offset,required:true,major:offset===5,canEdit:true,
  scheduled:offset===5?[weekly,premium]:[weekly],
  shows:offset===0?[show(1,"DRAFT",false)]:
   offset===1?[show(2,"DRAFT",true)]:
   offset===2?[show(3,"SUBMITTED",true)]:[]
 }))
});
for(const width of [320,390]){
 test("Phase 53D production board preserves real draft/PPV status at "+width+"px",async({page})=>{
  await page.setViewportSize({width,height:844});
  const methods:string[]=[];
  await page.route("**/api/session",r=>r.fulfill({json:session}));
  await page.route("**/api/card",r=>{
   const q=r.request().postDataJSON();
   methods.push(q.method);
   if(q.method!=="planner")throw Error("Unexpected Planner method "+q.method);
   return r.fulfill({json:planner()});
  });
  await page.goto("/#/planner");
  const board=page.locator(".ppw-planner-production-board");
  await expect(board.getByRole("heading",{name:"Production board"})).toBeVisible();
  await expect(board).toContainText("THIS WEEK + SIX FUTURE WEEKS");
  await expect(page.getByText("From the first booking to the final bell.")).toBeVisible();
  await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:"test-results/v22-planner-"+width+".png",animations:"disabled"});
  await expect(board).toContainText("Spring Riot");
  await expect(board).toContainText("In 5 weeks");
  await expect(board.locator(".ppw-planner-board-tile")).toHaveCount(7);
  await expect(board.locator(".ppw-pulse-production-metric")).toHaveCount(3);
  await expect(board.locator(".ppw-pulse-production-metric").nth(0)).toContainText("1Prepared drafts");
  await expect(board.locator(".ppw-pulse-production-metric").nth(1)).toContainText("1Submitted");
  await expect(board.locator(".ppw-planner-board-tile").nth(0))
   .toHaveAttribute("data-state","CARD_IN_PROGRESS");
  await expect(board.locator(".ppw-planner-board-tile").nth(1))
   .toHaveAttribute("data-state","READY_FOR_LOCK");
  await expect(board.locator(".ppw-planner-board-tile").nth(2))
   .toHaveAttribute("data-state","SUBMITTED");
  await expect(board.locator(".ppw-planner-board-tile").nth(5))
   .toHaveAttribute("data-state","UNBOOKED");
  // MPR11.9: the regular show the week before the PPV is the go-home show.
  await expect(board.locator(".ppw-planner-board-tile").nth(4)).toHaveAttribute("data-go-home","true");
  await expect(board.locator(".ppw-planner-board-tile").nth(4)).toContainText("GO-HOME");
  await expect(board.locator("[data-go-home]")).toHaveCount(1);
  await expect(board).toContainText("Prepared drafts stay drafts");
  await board.getByRole("button",{name:/Year 1 Week 6, PPV Spring Riot/}).click();
  await expect(page.locator("#ppw-planner-week-1-6")).toBeFocused();
  await expect(page.locator("#ppw-planner-week-1-6")).toContainText("Spring Riot");
  expect(methods).toEqual(["planner"]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
   .toBeLessThanOrEqual(1);
 });
}


test("manager saves a seven-week PPV outline once, and it survives reload without phantom bookings",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 let revision=6,stored:Array<{year:number;week:number;note:string}>=[];
 const calls:string[]=[];
 await page.route("**/api/session",r=>r.fulfill({json:session}));
 await page.route("**/api/card",route=>{
  const req=route.request().postDataJSON() as {
   method:string;notes?:typeof stored;expectedRevision?:number;
  };
  calls.push(req.method);
  if(req.method==="planner")return route.fulfill({json:{
   ...planner(),worldRevision:revision,creativeOutline:stored
  }});
  if(req.method==="saveCreativeOutline"){
   expect(req.expectedRevision).toBe(revision);
   stored=req.notes??[];revision++;
   return route.fulfill({json:{status:"APPLIED",revision}});
  }
  throw Error("Unexpected method "+req.method);
 });
 await page.goto("/#/planner");
 await page.getByRole("button",{name:"Plan future story beats"}).click();
 await page.getByRole("button",{name:"Creative outline for Year 1 Week 3"}).click();
 await page.getByLabel("Creative intention for Year 1 Week 3")
  .fill("Joe questions the champion");
 await page.getByRole("button",{name:"Creative outline for Year 1 Week 6"}).click();
 await page.getByLabel("Creative intention for Year 1 Week 6")
  .fill("Slow turn payoff at Spring Riot");
 // Typed thoughts are only plans: no new booking or fees.
 expect(calls).toEqual(["planner"]);
 await page.getByRole("button",{name:"Save creative outline"}).click();
 await expect(page.locator(".ppw-planner-outline")).toContainText("Joe questions the champion");
 await expect(page.locator(".ppw-planner-outline")).toContainText("Slow turn payoff");
 expect(stored).toHaveLength(2);
 await page.reload();
 await expect(page.locator(".ppw-planner-outline")).toContainText("Spring Riot");
 await expect(page.locator(".ppw-planner-board-tile[data-state='UNBOOKED']")).toHaveCount(4);
 await page.getByRole("button",{name:"Edit 2 week notes"}).click();
 await page.getByRole("button",{name:"Creative outline for Year 1 Week 3"}).click();
 await page.getByLabel("Creative intention for Year 1 Week 3").fill("");
 await page.getByRole("button",{name:"Save creative outline"}).click();
 await expect(page.locator(".ppw-planner-outline")).not.toContainText("Joe questions the champion");
 expect(stored).toEqual([{year:1,week:6,note:"Slow turn payoff at Spring Riot"}]);
 expect(calls.filter(x=>x==="saveCreativeOutline")).toHaveLength(2);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
  .toBeLessThanOrEqual(1);
});


for(const width of [320,390]){
 test("actual Programme timeline opens draft chapters, not submitted cards, at "+width+"px",async({page})=>{
  await page.setViewportSize({width,height:844});
  const loaded:string[]=[];
  const chapter={programmeId:"feud",name:"Joe vs Místico",matches:1,segments:1};
  const data=planner();
  const weeks=data.weeks;
  weeks[0]!.shows[0]={...weeks[0]!.shows[0]!,programmeChapters:[chapter]} as never;
  weeks[2]!.shows=[{...show(3,"SUBMITTED",true),programmeChapters:[chapter]} as never];
  weeks[5]!.shows=[{
   ...show(6,"DRAFT",true),draftId:"ppv-draft",
   bookingClass:"PREMIUM",eventType:"MAJOR",showSeriesId:"ppv",
   showName:"Spring Riot",
   programmeChapters:[{...chapter,finalePayoff:"DECISIVE_MATCH"}]
  } as never];
  await page.route("**/api/session",r=>r.fulfill({json:session}));
  await page.route("**/api/card",r=>{
   const q=r.request().postDataJSON() as {method:string;showId?:string};
   if(q.method==="planner")return r.fulfill({json:data});
   if(q.method==="load"){
    loaded.push(q.showId??"");
    return r.fulfill({json:{
     showId:q.showId,year:1,week:1,worldRevision:6,canEdit:true,
     ready:false,showName:"CWA Weekly",promotionName:"CWA",
     day:5,venueId:"hall",venueName:"Hall",marketName:"Home",
     bookingClass:"REGULAR",ticketStrategy:"STANDARD",
     championships:[],programmes:[],programmeLinks:[],
     selectedPeople:[],slots:[]
    }});
   }
   throw Error("Unexpected "+q.method);
  });
  await page.goto("/#/planner");
  const board=page.locator(".ppw-planner-stories");
  await expect(board).toContainText("Joe vs Místico");
  const finale=board.locator(".ppw-planner-story-beat[data-finale='true']");
  await expect(finale).toHaveCount(1);
  await expect(finale).toHaveText("Finale");
  await expect(board.getByRole("button",{
   name:/Edit booked storyline chapter · Joe vs Místico · Year 1 Week 3/
  })).toHaveCount(0);
  // A missing chapter does not create a simulated angle: it opens genuine planning.
  await board.getByRole("button",{
   name:"Plan week 4, year 1 · Joe vs Místico"
  }).click();
  await expect(page.getByRole("button",{name:"Save show"})).toBeVisible();
  await page.getByRole("button",{name:"Cancel"}).click();
  await board.getByRole("button",{
   name:"Edit booked storyline chapter · Joe vs Místico · Year 1 Week 1"
  }).click();
  await expect(page).toHaveURL(/#\/card$/);
  expect(await page.evaluate(()=>history.state?.ppwBooking?.programmeId)).toBe("feud");
  await expect.poll(()=>loaded).toEqual(["card-1"]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
   .toBeLessThanOrEqual(1);
 });
}


test("unbooked active feud survives seven-week overview and enters new card with story focus",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const data:ReturnType<typeof planner>&{
  activeProgrammes?:{programmeId:string;name:string}[]} = planner();
 data.activeProgrammes=[{programmeId:"feud-unbooked",name:"Joe vs Místico"}];
 const methods:string[]=[];
 await page.route("**/api/session",r=>r.fulfill({json:session}));
 await page.route("**/api/card",r=>{
  const q=r.request().postDataJSON() as {method:string;showId?:string};
  methods.push(q.method);
  if(q.method==="planner")return r.fulfill({json:data});
  if(q.method==="planShow"){
   const week=data.weeks[3]!;
   week.shows=[{...show(4,"DRAFT",false),draftId:"new-story-card",
    slots:0}];
   return r.fulfill({json:{status:"APPLIED"}});
  }
  if(q.method==="load")return r.fulfill({json:{
   showId:q.showId,year:1,week:4,worldRevision:7,canEdit:true,
   ready:false,showName:"CWA Weekly",promotionName:"CWA",
   day:5,venueId:"hall",venueName:"Hall",marketName:"Home",
   bookingClass:"REGULAR",ticketStrategy:"STANDARD",
   championships:[],programmes:[],programmeLinks:[],
   selectedPeople:[],slots:[]
  }});
  throw Error("Unexpected "+q.method);
 });
 await page.goto("/#/planner");
 const lanes=page.locator(".ppw-planner-stories");
 await expect(lanes).toContainText("Joe vs Místico");
 await expect(lanes.locator(".ppw-planner-story-beat[data-has-chapter='true']"))
  .toHaveCount(0);
 await lanes.getByRole("button",{
  name:"Plan week 4, year 1 · Joe vs Místico"
 }).click();
 await expect(page.getByRole("button",{name:"Save show"})).toBeVisible();
 await page.getByRole("button",{name:"Save show"}).click();
 await expect(page).toHaveURL(/#\/card$/);
 expect(await page.evaluate(()=>history.state?.ppwBooking?.programmeId))
  .toBe("feud-unbooked");
 expect(await page.evaluate(()=>history.state?.ppwBooking?.showId))
  .toBe("new-story-card");
 expect(methods.filter(x=>x==="planShow")).toHaveLength(1);
 expect(methods.filter(x=>x==="planner")).toHaveLength(2);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
  .toBeLessThanOrEqual(1);
});

test("Arena Pulse separates regular and premium cards and gives an honest off-week selection",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const data=planner();
 const ppvWeek=data.weeks[5]!;
 ppvWeek.shows=[
  {...show(6,"DRAFT",false),draftId:"card-tv-6",showName:"CWA Weekly"},
  {...show(6,"SUBMITTED",true),draftId:"card-ppv-6",showName:"Spring Riot",
    eventType:"MAJOR",bookingClass:"PREMIUM",showSeriesId:"ppv",day:7}
 ];
 const quiet=data.weeks[4]!;
 quiet.required=false;quiet.scheduled=[];quiet.shows=[];
 let calls=0;
 await page.route("**/api/session",r=>r.fulfill({json:session}));
 await page.route("**/api/card",r=>{
  expect(r.request().postDataJSON().method).toBe("planner");calls++;
  return r.fulfill({json:data});
 });
 await page.goto("/#/planner");
 const board=page.locator(".ppw-planner-production-board");
 await board.getByRole("button",{name:/Year 1 Week 5,/}).click();
 await expect(board.locator(".ppw-pulse-week-selection")).toContainText("No scheduled card to open");
 await board.getByRole("button",{name:"Review PPV week"}).click();
 const week=page.locator("#ppw-planner-week-1-6");
 await expect(week).toBeFocused();
 const tv=week.getByRole("article",{name:"CWA Weekly · Regular event"});
 const ppv=week.getByRole("article",{name:"Spring Riot · Premium event"});
 await expect(tv.getByRole("button",{name:"Edit card"})).toBeVisible();
 await expect(ppv).toContainText("Submitted · read-only.");
 await expect(ppv.getByRole("button",{name:"Edit card"})).toHaveCount(0);
 expect(calls).toBe(1);
});
