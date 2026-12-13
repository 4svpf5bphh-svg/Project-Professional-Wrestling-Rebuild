import {test,expect} from "@playwright/test";

/** Real Programme -> existing Planner -> native Card Editor, on a shared
 * World. Selection is local until the player completes the validated angle. */
for(const width of [320,390]){
 test("saved slow-burn story beat becomes a real editable angle at "+width+"px",async({page})=>{
  await page.setViewportSize({width,height:844});
  const session={worldId:"world",playerId:"booker",csrfToken:"csrf",
   overview:{world:{revision:8,name:"Genesis",year:1,week:6,phase:"OPEN",
    nextLockEpoch:Date.now()/1000+5000,serverEpoch:Date.now()/1000},
    membership:"ACTIVE",promotion:{id:"cwa",name:"CWA",tier:"LOCAL",
     cash:1000000,debt:0}},availablePromotions:[]};
  const programme={programmeId:"joe-riddle",status:"ACTIVE",heat:55,repetition:3,
   activityCount:1,matchCount:1,segmentCount:0,sideAWins:1,sideBWins:0,draws:0,
   championshipId:null,startedWeekIndex:2,endedWeekIndex:null,
   sideA:[{kind:"PERSON",refId:"joe",name:"Samoa Joe"}],
   sideB:[{kind:"PERSON",refId:"riddle",name:"Matt Riddle"}],
   recentActivity:[],plannedActivity:[],eligibleCreativePeople:[],creativeAgreements:[],
   creativeIntent:{blueprintId:"SLOW_BURN_VILLAIN",
    motivation:"Feels overlooked",audienceGoal:"Unease",destination:"PPV"}};
  const planner={worldName:"Genesis",promotionName:"CWA",year:1,week:6,
   canEdit:true,worldRevision:8,homeMarketId:"home",venues:[],
   weeks:[{year:1,week:6,offset:0,required:true,major:false,
    canEdit:true,scheduled:[],shows:[{draftId:"ascension",
     year:1,week:6,status:"DRAFT",eventType:"REGULAR",day:5,
     marketId:"home",venueId:"arena",marketName:"Home",venueName:"Arena",
     ticketStrategy:"STANDARD",ready:false,slots:0,bookingClass:"REGULAR",
     showSeriesId:null,showName:"Ascension"}]}]};
  const cast=[{personId:"joe",name:"Samoa Joe",side:"A",contractId:"joe-deal"},
   {personId:"riddle",name:"Matt Riddle",side:"B",contractId:"riddle-deal"}];
  const story={programmeId:"joe-riddle",label:"Samoa Joe vs Matt Riddle",
   heat:55,repetition:3,activityCount:1,segmentCount:0,cast};
  const joe={personId:"joe",contractId:"joe-deal"};
  const riddle={personId:"riddle",contractId:"riddle-deal"};
  const match={matchType:"SINGLES",family:"INDIVIDUAL",participants:[joe,riddle],
   sides:[{sideId:"A",participants:[joe]},{sideId:"B",participants:[riddle]}],
   scriptedWinnerSide:"A",plannedFinish:"CLEAN_PIN",
   intent:"COMPETITIVE",plannedLengthMinutes:18};
  let revision=8;
  const calls:string[]=[];
  let saved:Record<string,unknown>|null=null;
  let savedSlotId:string|null=null;
  const load=()=>({showId:"ascension",year:1,week:6,canEdit:true,ready:false,
   worldRevision:revision,day:5,venueId:"arena",showName:"Ascension",
   promotionName:"CWA",venueName:"Arena",marketName:"Home",
   bookingClass:"REGULAR",ticketStrategy:"STANDARD",championships:[],
   programmes:[story],programmeLinks:savedSlotId?
    [{slotId:savedSlotId,programmeId:"joe-riddle"}]:[],selectedPeople:[
    {personId:"joe",name:"Samoa Joe",division:"MEN",contractId:"joe-deal",alignment:"FACE"},
    {personId:"riddle",name:"Matt Riddle",division:"MEN",contractId:"riddle-deal",alignment:"HEEL"}],
   slots:[{slotId:"bout",kind:"MATCH",position:0,payload:match},
    ...(saved&&savedSlotId?[{slotId:savedSlotId,kind:"SEGMENT",
     position:1,payload:saved}]:[])]});
  await page.route("**/api/session",r=>r.fulfill({json:session}));
  await page.route("**/api/card",r=>{
   const body=r.request().postDataJSON() as Record<string,unknown>;
   const method=String(body.method);calls.push(method);
   if(method==="programmes")return r.fulfill({json:{
    year:1,week:6,worldRevision:revision,canEdit:true,
    people:[],teams:[],championships:[],programmes:[programme]}});
   if(method==="planner")return r.fulfill({json:planner});
   if(method==="load")return r.fulfill({json:load()});
   if(method==="talent")return r.fulfill({json:{talent:[{
    personId:"joe",name:"Samoa Joe",contractId:"joe-deal",
    division:"MEN",available:true,reason:"AVAILABLE",remainingDates:8,
    popularity:78,recognition:76,momentum:65,inRingQuality:88,
    matchCraft:87,presentation:83}],cursor:null}});
   if(method==="kpWorkspace")return r.fulfill({json:{entitlements:[]}});
   if(method==="save"){
    const segments=body.segments as {slotId:string;payload:Record<string,unknown>}[];
    expect(segments).toHaveLength(1);
    saved=segments[0]!.payload;
    savedSlotId=segments[0]!.slotId;
    expect(saved.kind).toBe("INTERVIEW");
    expect(saved.actorIds).toEqual(["joe"]);
    expect(saved.scene).toMatchObject({purpose:"REVEAL_MOTIVATION"});
    expect(saved.creativeBeat).toMatchObject({kind:"INTERVIEW"});
    revision++;
    return r.fulfill({json:{status:"APPLIED",revision,result:{performers:1}}});
   }
   throw Error("Unexpected authenticated RPC "+method);
  });
  await page.goto("/#/programmes");
  await page.getByRole("button",{name:"Plan",exact:true}).click();
  const beats=page.locator(".ppw-programme-next-beats");
  await expect(beats).toContainText("Slow-Burn Villain");
  expect(calls).toEqual(["programmes"]);
  await beats.getByRole("button",{name:/Show signs of frustration/}).click();
  await expect(page).toHaveURL(/#\/card$/);
  let dialog=page.getByRole("dialog",{name:"Edit angle"});
  await expect(dialog.getByRole("button",{name:"Next · Script outcome"}))
   .toBeVisible();
  // Still no invented speaker, fee, winner, show save or AI call.
  expect(calls.filter(x=>x==="save")).toHaveLength(0);
  await dialog.getByRole("button",{name:"+ Add speaker"}).click();
  const chooser=page.getByRole("dialog",{name:"Choose wrestler"});
  await chooser.getByRole("button",{name:"Samoa Joe"}).click();
  await chooser.locator(".ppw-wrestler-card").first().click();
  dialog=page.getByRole("dialog",{name:"Edit angle"});
  await dialog.getByRole("button",{name:"Next · Script outcome"}).click();
  await expect(dialog.locator(
   '.ppw-guide-script-choice[data-field="Storytelling purpose"] .ppw-guide-script-tile[data-value="REVEAL_MOTIVATION"]'
  )).toHaveAttribute("aria-pressed","true");
  await expect(dialog.getByRole("button",{name:"Next · Staff briefing"})).toHaveCount(0);
  await dialog.getByRole("button",{name:"Complete angle"}).click();
  await page.getByRole("button",{name:/Save card|Save changes/}).click();
  await expect(page.getByText("Show card saved")).toBeVisible();
  expect(saved).not.toBeNull();
  expect(calls.filter(x=>x==="save")).toHaveLength(1);
  expect(calls).not.toContain("groq");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
   .toBeLessThanOrEqual(1);
 });
}
