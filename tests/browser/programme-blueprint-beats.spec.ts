import {test,expect} from "@playwright/test";
import {cardWriter,type SaveCardEditorInput} from "../../src/db/show-card-editor.js";

/** Real Programme -> existing Planner -> native Card Editor, on a shared
 * World. Selection is local until the player completes the validated angle. */
const interview={blueprint:"SLOW_BURN_VILLAIN",beat:"Show signs of frustration",
 kind:"INTERVIEW",purpose:"REVEAL_MOTIVATION",actors:["joe"],targets:[]};
for(const scenario of [
 {...interview,width:320},
 {...interview,width:390,browse:true},
 {...interview,width:390,beat:"Put them under pressure",matchIntent:"STORY"},
 {...interview,width:390,beat:"Put them under pressure",matchIntent:"STORY",browse:true},
 {width:390,blueprint:"REDEMPTION",beat:"Do the right thing",kind:"RESCUE",
  purpose:"EARN_TRUST",actors:["riddle","rescuer"],targets:["joe"]},
 {width:390,blueprint:"FACTION_CIVIL_WAR",beat:"Seek loyalty",kind:"STABLE_INVITATION",
  purpose:"RECRUIT_ALLY",actors:["joe"],targets:["riddle"]},
 {width:390,blueprint:"VENDETTA",beat:"Demand an answer",kind:"CONFRONTATION",
  purpose:"REFUSED_HANDSHAKE",actors:["joe"],targets:["riddle"],handshake:true},
 {width:390,blueprint:"CORRUPTED_CHAMPION",beat:"Celebrate superiority",kind:"CELEBRATION",
  purpose:"RESPECT_HANDSHAKE",actors:["joe"],targets:["riddle"],handshake:true},
 {width:390,blueprint:"POWER_STRUGGLE",beat:"Undermine a rival",kind:"INTERRUPTION",
  purpose:"SURPRISE_RETURN",actors:["joe"],targets:["riddle"],choosePurpose:true},
 {width:390,blueprint:"VENDETTA",beat:"Strike back",kind:"ATTACK",
  purpose:"MYSTERY_ATTACK",actors:["joe"],targets:["riddle"],choosePurpose:true},
 {width:390,blueprint:"POWER_STRUGGLE",beat:"Force a confrontation",kind:"CONFRONTATION",
  purpose:"AUTHORITY_MAKES_MATCH",actors:["joe"],targets:["riddle"],choosePurpose:true},
 {width:390,blueprint:"THE_RETURN",beat:"Bring them back",kind:"INTERRUPTION",
  purpose:"SURPRISE_RETURN",actors:["joe"],targets:["riddle"]},
 {width:390,blueprint:"MYSTERY_ATTACKER",beat:"Stage the mystery attack",kind:"ATTACK",
  purpose:"MYSTERY_ATTACK",actors:["joe"],targets:["riddle"]},
 {width:390,blueprint:"MYSTERY_ATTACKER",beat:"Reveal the attacker",kind:"CONFRONTATION",
  purpose:"REVEAL_ATTACKER",actors:["joe"],targets:["riddle"]},
 {width:390,blueprint:"CONTENDER_SERIES",beat:"Make the eliminator official",kind:"CONFRONTATION",
  purpose:"AUTHORITY_MAKES_MATCH",actors:["joe"],targets:["riddle"]},
 {width:390,blueprint:"CONTENDER_SERIES",beat:"Wrestle for the title shot",matchIntent:"COMPETITIVE",contender:true},
 {width:390,blueprint:"LAST_STAND",beat:"Book the career match",matchIntent:"EPIC",higherStakes:"CAREER_ON_THE_LINE"},
 {width:390,blueprint:"LOSER_LEAVES_TOWN",beat:"Send the loser packing",matchIntent:"EPIC",higherStakes:"LOSER_LEAVES_TOWN"},
 {width:390,blueprint:"RESPECT_EARNED",beat:"Shake hands after the bell",kind:"CELEBRATION",
  purpose:"RESPECT_HANDSHAKE",actors:["joe"],targets:["riddle"],prefilledHandshake:true},
]){
 const {width}=scenario;
 test(`${scenario.beat}${"contender" in scenario?" (No. 1 contender)":"higherStakes" in scenario?` (${scenario.higherStakes})`:""} opens an editable prefilled booking at ${width}px via ${"browse" in scenario?"the Blueprint picker":"the Rivalry Desk"}`,async({page})=>{
  await page.setViewportSize({width,height:844});
  const matchIntent="matchIntent" in scenario?scenario.matchIntent:null;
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
   creativeIntent:{blueprintId:scenario.blueprint,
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
   bookingClass:"REGULAR",ticketStrategy:"STANDARD",
   championships:"contender" in scenario?[{
    championshipId:"world-belt",name:"World Championship",division:"SINGLES",
    bookingDivision:"MEN",vacant:false,holderId:"champ",holderName:"Marcus King",interim:false,story:null,
   }]:[],
   programmes:[story],programmeLinks:savedSlotId&&!matchIntent?
    [{slotId:savedSlotId,programmeId:"joe-riddle"}]:[],selectedPeople:[
    {personId:"joe",name:"Samoa Joe",division:"MEN",contractId:"joe-deal",alignment:"FACE"},
    {personId:"riddle",name:"Matt Riddle",division:"MEN",contractId:"riddle-deal",alignment:"HEEL"}],
   slots:[...(matchIntent?[]:[{slotId:"bout",kind:"MATCH",position:0,payload:match}]),
    ...(saved&&savedSlotId?[{slotId:savedSlotId,kind:matchIntent?"MATCH":"SEGMENT",
     position:matchIntent?0:1,payload:saved}]:[])]});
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
    personId:"rescuer",name:"Alex Reyes",contractId:"rescuer-deal",
    division:"MEN",available:true,reason:"AVAILABLE",remainingDates:8,
    popularity:78,recognition:76,momentum:65,inRingQuality:88,
    matchCraft:87,presentation:83}],cursor:null}});
   if(method==="stableChoices")return r.fulfill({json:[{stableId:"night-shift",name:"Night Shift",
    members:[{...joe,name:"Samoa Joe"}]}]});
   if(method==="kpWorkspace")return r.fulfill({json:{entitlements:[]}});
   if(method==="save"){
    const segments=body.segments as {slotId:string;programmeId?:string;payload:Record<string,unknown>}[];
    if(matchIntent){
     expect(segments).toHaveLength(0);
     const matches=body.matches as {slotId:string;payload:Record<string,unknown>}[];
     expect(matches).toHaveLength(1);
     saved=matches[0]!.payload;
     savedSlotId=matches[0]!.slotId;
     expect(saved).toMatchObject({intent:matchIntent,storyIntent:"KEEP_GOING",participants:[joe,riddle],scriptedWinnerSide:"A",
      ...("contender" in scenario?{contenderStakes:{championshipId:"world-belt",weeks:4}}:{})});
     cardWriter({...body,playerId:"booker"} as unknown as SaveCardEditorInput,"PLAYER");
     revision++;
     return r.fulfill({json:{status:"APPLIED",revision,result:{performers:2}}});
    }
    expect(segments).toHaveLength(1);
    saved=segments[0]!.payload;
    savedSlotId=segments[0]!.slotId;
    expect(segments[0]!.programmeId).toBe("joe-riddle");
    expect(saved.kind).toBe(scenario.kind);
    expect(saved.actorIds).toEqual(scenario.actors);
    expect(saved.targetIds).toEqual(scenario.targets);
    expect(saved.scene).toMatchObject({purpose:scenario.purpose});
    if("handshake" in scenario||"prefilledHandshake" in scenario)expect(saved.sourceMatchSlotId).toBe("bout");
    expect(saved.creativeBeat).toMatchObject({kind:scenario.kind});
    if(scenario.kind==="STABLE_INVITATION")
     expect(saved).toMatchObject({stableId:"night-shift",stableDecision:"ACCEPTED"});
    cardWriter({...body,playerId:"booker"} as unknown as SaveCardEditorInput,"PLAYER");
    revision++;
    return r.fulfill({json:{status:"APPLIED",revision,result:{performers:1}}});
   }
   throw Error("Unexpected authenticated RPC "+method);
  });
  await page.goto("/#/programmes");
  await page.getByRole("button",{name:"Plan",exact:true}).click();
  const beats=page.locator(".ppw-programme-next-beats");
  await expect(beats).toBeVisible();
  expect(calls).toEqual(["programmes"]);
  await beats.getByRole("button",{name:new RegExp(matchIntent&&"browse" in scenario?
   interview.beat:scenario.beat)}).click();
  await expect(page).toHaveURL(/#\/card$/);
  const dialog=page.getByRole("dialog",{name:"Edit angle"});
  if("browse" in scenario){
   await dialog.getByRole("button",{name:"← Match or scene type"}).click();
   await dialog.getByRole("button",{name:"Browse Story Blueprints"}).click();
   await dialog.getByRole("button",{name:new RegExp(scenario.beat)}).click();
  }
  if(matchIntent){
   const matchDialog=page.getByRole("dialog",{name:"Edit match"});
   await expect(matchDialog.getByText("Samoa Joe",{exact:true}).first()).toBeVisible();
   await expect(matchDialog.getByText("Matt Riddle",{exact:true}).first()).toBeVisible();
   await matchDialog.getByRole("button",{name:"Next · Creative"}).click();
   await expect(matchDialog.locator(".ppw-guide-direction-tile[aria-pressed=true]")).toHaveText(new RegExp(matchIntent.toLowerCase(),"i"));
   await matchDialog.getByRole("button",{name:/Rivalry direction/}).click();
   await page.getByRole("button",{name:"Keep it going",exact:true}).click();
   if("contender" in scenario){
    await matchDialog.getByRole("button",{name:/No\. 1 contender stakes/}).click();
    await page.getByRole("button",{name:"World Championship · 4 weeks",exact:true}).click();
   }
   if("higherStakes" in scenario){
    await matchDialog.getByRole("button",{name:/Special stakes/}).click();
    await page.getByRole("button",{name:scenario.higherStakes==="CAREER_ON_THE_LINE"?
     "Career on the Line":"Loser Leaves Town",exact:true}).click();
    if(scenario.higherStakes==="CAREER_ON_THE_LINE")
     await matchDialog.getByLabel(/Confirm permanent in-ring retirement risk/).check();
   }
   if(process.env.PPW_MPR14_EVIDENCE&&("contender" in scenario||"higherStakes" in scenario))
    await page.screenshot({path:process.env.PPW_MPR14_EVIDENCE+"/"+scenario.blueprint.toLowerCase()+".png",animations:"disabled"});
   await matchDialog.locator(".ppw-winner-picker").getByRole("button",{name:/Samoa Joe/}).click();
   await matchDialog.getByRole("button",{name:"Next · Psychology"}).click();
   await matchDialog.getByRole("button",{name:"Complete match"}).click();
   await page.getByRole("button",{name:/Save card|Save changes/}).click();
   await expect(page.getByText("Show card saved")).toBeVisible();
   expect(saved).not.toBeNull();
   if("higherStakes" in scenario)
    expect((saved as {matchStakes?:unknown}|null)?.matchStakes).toEqual({
     kind:scenario.higherStakes,
     ...(scenario.higherStakes==="CAREER_ON_THE_LINE"?{atRiskSide:"BOTH",confirmed:true}:{})});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
    .toBeLessThanOrEqual(1);
   return;
  }
  const next=dialog.getByRole("button",{name:"Next · Script outcome"});
  await expect(next).toBeVisible();
  await expect(dialog.locator(".ppw-elimination-row").getByText("Samoa Joe")).toBeVisible();
  expect(calls.filter(x=>x==="save")).toHaveLength(0);
  if(scenario.kind==="RESCUE"){
   await expect(next).toBeDisabled();
   await expect(dialog.locator(".ppw-elimination-row").getByText("Matt Riddle")).toBeVisible();
   await dialog.getByRole("button",{name:"+ Add rescuer"}).click();
   const chooser=page.getByRole("dialog",{name:"Choose wrestler"});
   await chooser.getByRole("button",{name:"Search everyone instead"}).click();
   await chooser.locator(".ppw-wrestler-card").filter({hasText:"Alex Reyes"}).click();
  }
  if(scenario.kind==="STABLE_INVITATION"){
   await expect(next).toBeDisabled();
   await dialog.getByLabel("Faction",{exact:true}).selectOption("night-shift");
  }
  await next.click();
  await expect(dialog.locator(".ppw-angle-scene-fit")).toContainText(/(Strong|Fair|Weak) fit/);
  if("handshake" in scenario||"choosePurpose" in scenario)await dialog.locator(
   `.ppw-guide-script-choice[data-field="Storytelling purpose"] [data-value="${scenario.purpose}"]`
  ).click();
  await expect(dialog.locator(
   `.ppw-guide-script-choice[data-field="Storytelling purpose"] .ppw-guide-script-tile[data-value="${scenario.purpose}"]`
  )).toHaveAttribute("aria-pressed","true");
  if(scenario.kind==="STABLE_INVITATION"){
   await expect(dialog.getByRole("button",{name:/^(Complete angle|Next · Staff briefing)$/})).toBeDisabled();
   await dialog.getByLabel("Invitation decision",{exact:true}).selectOption("ACCEPTED");
  }
  if(process.env.PPW_MPR14_EVIDENCE&&scenario.purpose&&["THE_RETURN","MYSTERY_ATTACKER","CONTENDER_SERIES","RESPECT_EARNED"].includes(scenario.blueprint))
   await page.screenshot({path:process.env.PPW_MPR14_EVIDENCE+"/"+scenario.purpose.toLowerCase()+".png",animations:"disabled"});
  const briefing=dialog.getByRole("button",{name:"Next · Staff briefing"});
  if(scenario.kind==="INTERVIEW")await expect(briefing).toHaveCount(0);
  if(await briefing.isVisible())await briefing.click();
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
