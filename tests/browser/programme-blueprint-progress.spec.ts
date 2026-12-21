import {test,expect} from "@playwright/test";

for(const width of [320,390,430]){
 test("certified and booked Story Blueprint beats guide real actions at "+width+"px",async({page})=>{
  await page.setViewportSize({width,height:844});
  const session={worldId:"world",playerId:"booker",csrfToken:"csrf",
   overview:{world:{revision:8,name:"Genesis",year:1,week:6,phase:"OPEN",
    nextLockEpoch:Date.now()/1000+5000,serverEpoch:Date.now()/1000},
    membership:"ACTIVE",promotion:{id:"cwa",name:"CWA",tier:"LOCAL",
     cash:1000000,debt:0}},availablePromotions:[]};
  const programme={
   programmeId:"joe-riddle",status:"ACTIVE",heat:65,repetition:2,
   activityCount:1,matchCount:0,segmentCount:1,
   sideAWins:0,sideBWins:0,draws:0,
   championshipId:null,startedWeekIndex:3,endedWeekIndex:null,
   sideA:[{kind:"PERSON",refId:"joe",name:"Samoa Joe"}],
   sideB:[{kind:"PERSON",refId:"riddle",name:"Matt Riddle"}],
   recentActivity:[],plannedActivity:[{showId:"future-show",slotId:"interrupt",
    kind:"SEGMENT",segmentKind:"INTERRUPTION",scenePurpose:"STEAL_SPOTLIGHT",
    titleMatch:false,stipulationMatch:false,year:1,week:7,
    showName:"Ascension",status:"DRAFT"}],
   eligibleCreativePeople:[],creativeAgreements:[],
   creativeIntent:{blueprintId:"SLOW_BURN_VILLAIN",
    motivation:"Feels overlooked",audienceGoal:"Unease",destination:"PPV"},
   blueprintProgress:{blueprintId:"SLOW_BURN_VILLAIN",
    played:1,booked:1,available:3,suggestedBeatId:"put-them-under-pressure",
    beats:[
     {beatId:"resent",status:"PLAYED",playedWeekIndex:4,crowdResponse:73,bookedAt:null},
     {beatId:"line",status:"BOOKED",playedWeekIndex:null,crowdResponse:null,
      bookedAt:{draftId:"future-show",slotId:"interrupt",
       year:1,week:7,showName:"Ascension",submitted:false}},
     {beatId:"put-them-under-pressure",status:"AVAILABLE",playedWeekIndex:null,crowdResponse:null,bookedAt:null},
     {beatId:"turn",status:"AVAILABLE",playedWeekIndex:null,crowdResponse:null,
      bookedAt:null},
     {beatId:"answer-for-it",status:"AVAILABLE",playedWeekIndex:null,crowdResponse:null,bookedAt:null}]}
  };
  const planner={worldName:"Genesis",promotionName:"CWA",year:1,week:6,
   canEdit:true,worldRevision:8,homeMarketId:"home",venues:[],
   weeks:[{year:1,week:6,offset:0,required:true,major:false,
    canEdit:true,scheduled:[],shows:[{draftId:"ascension",
     year:1,week:6,status:"DRAFT",eventType:"REGULAR",day:5,
     marketId:"home",venueId:"arena",marketName:"Home",venueName:"Arena",
     ticketStrategy:"STANDARD",ready:false,slots:1,
     bookingClass:"REGULAR",showSeriesId:null,showName:"Ascension"}]},
    {year:1,week:7,offset:1,required:true,major:false,
     canEdit:true,scheduled:[],shows:[{draftId:"future-show",
      year:1,week:7,status:"DRAFT",eventType:"REGULAR",day:5,
      marketId:"home",venueId:"arena",marketName:"Home",venueName:"Arena",
      ticketStrategy:"STANDARD",ready:false,slots:1,
      bookingClass:"REGULAR",showSeriesId:null,showName:"Ascension"}]}]};
  const calls:string[]=[];
  let openedDraftId:string|null=null;
  await page.route("**/api/session",r=>r.fulfill({json:session}));
  await page.route("**/api/card",r=>{
   const p=r.request().postDataJSON() as {method:string;showId?:string};
   calls.push(p.method);
   if(p.method==="programmes")return r.fulfill({json:{
    year:1,week:6,worldRevision:8,canEdit:true,programmes:width===430?
     [programme,...Array.from({length:3},(_,i)=>({...programme,programmeId:"other-"+i,
      sideA:[{kind:"PERSON",refId:"other-"+i,name:"Other wrestler "+i}]}))]:[programme],
    people:[],teams:[],championships:[]}});
   if(p.method==="planner")return r.fulfill({json:planner});
   if(p.method==="load"){
    openedDraftId=p.showId??null;
    return r.fulfill({json:{showId:p.showId,year:1,week:7,canEdit:true,
     ready:false,worldRevision:8,day:5,venueId:"arena",showName:"Ascension",
     promotionName:"CWA",venueName:"Arena",marketName:"Home",
     bookingClass:"REGULAR",ticketStrategy:"STANDARD",
     championships:[],programmes:[],programmeLinks:[],selectedPeople:[],slots:[]}});}
   if(p.method==="kpWorkspace")return r.fulfill({json:{entitlements:[]}});
   throw Error("Reviewing a booked Blueprint must not invoke "+p.method);
  });
  await page.goto("/#/programmes");
  if(width===430){
   await expect(page.getByText("Your rivalries are sharing a crowded schedule.",{exact:false})).toBeVisible();
   if(process.env.PPW_MPR14_EVIDENCE)
    await page.screenshot({path:process.env.PPW_MPR14_EVIDENCE+"/rivalry-load-430.png",animations:"disabled"});
  }
  await page.getByRole("button",{name:"Plan",exact:true}).first().click();
  const beats=page.locator(".ppw-programme-next-beats");
  await expect(beats).toContainText("1 performed · 1 booked · 3 still to explore");
  const performed=beats.locator('[data-beat-id="resent"]');
  const booked=beats.locator('[data-beat-id="line"]');
  const available=beats.locator('[data-beat-id="put-them-under-pressure"]');
  await expect(performed).toHaveAttribute("data-beat-status","played");
  await expect(performed).toContainText("Performed Y1 W5 · Crowd 73/100");
  await expect(booked).toHaveAttribute("data-beat-status","booked");
  await expect(booked).toContainText("Draft · Ascension · Y1 W7");
  await expect(available).toHaveAttribute("data-beat-status","available");
  await expect(available).toHaveAttribute("data-beat-next","true");
  await expect(available).toContainText("Book it");
  await expect(beats.locator("[data-blueprint-act]")).toHaveCount(4);
  await expect(beats.locator('[data-blueprint-act="payoff"]')).toContainText("Final confrontation");
  expect(calls).toEqual(["programmes"]);
  if(process.env.PPW_MPR14_EVIDENCE)
   await page.screenshot({path:process.env.PPW_MPR14_EVIDENCE+"/rivalry-desk-"+width+".png",animations:"disabled"});
  await booked.click();
  await expect(page).toHaveURL(/#\/card$/);
  await expect.poll(()=>openedDraftId,{
   message:"A future booked beat must open its own saved show, not this week's card"
  }).toBe("future-show");
  expect(calls).toContain("planner");
  expect(calls).not.toContain("save");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
   .toBeLessThanOrEqual(1);
 });
}
