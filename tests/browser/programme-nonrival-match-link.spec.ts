import {test,expect} from "@playwright/test";

/** Real match editor links an on-card performance to a selected non-rival
 * story. It never guesses the story from appearance and never changes the
 * canonical finish, title or existing rivalry matches.
 */
for(const width of [320,390]){
 test("owner explicitly links and reopens a solo title chase match at "+width+"px",async({page})=>{
  await page.setViewportSize({width,height:844});
  const session={worldId:"world",playerId:"owner",csrfToken:"csrf",
   overview:{world:{revision:8,name:"Genesis",year:1,week:6,phase:"OPEN",
    nextLockEpoch:Date.now()/1000+5000,serverEpoch:Date.now()/1000},
    membership:"ACTIVE",promotion:{id:"cwa",name:"CWA",tier:"LOCAL",
     cash:1000000,debt:0}},availablePromotions:[]};
  const joe={personId:"joe",contractId:"joe-deal"};
  const champion={personId:"champion",contractId:"champion-deal"};
  const match={matchType:"SINGLES",family:"INDIVIDUAL",
   participants:[joe,champion],
   sides:[{sideId:"A",participants:[joe]},{sideId:"B",participants:[champion]}],
   scriptedWinnerSide:"B",plannedFinish:"CLEAN_PIN",
   intent:"COMPETITIVE",plannedLengthMinutes:18};
  const planner={worldName:"Genesis",promotionName:"CWA",year:1,week:6,
   canEdit:true,worldRevision:8,homeMarketId:"home",venues:[],
   weeks:[{year:1,week:6,offset:0,required:true,major:false,canEdit:true,
    scheduled:[],shows:[{draftId:"ascension",year:1,week:6,
     status:"DRAFT",eventType:"REGULAR",day:5,marketId:"home",
     venueId:"arena",marketName:"Home",venueName:"Arena",ready:false,slots:1,
     bookingClass:"REGULAR",showSeriesId:null,showName:"Ascension"}]}]};
  const solo={programmeId:"solo-joe",programmeFormat:"SOLO",
   label:"Samoa Joe · Solo journey",heat:41,repetition:0,activityCount:0,
   segmentCount:0,cast:[{...joe,name:"Samoa Joe",side:"A",
    appearanceFee:300,creativeControl:"NONE"}]};
  const irrelevant={...solo,programmeId:"unrelated",
   label:"Kevin Owens · Solo journey",cast:[{personId:"kevin",name:"Kevin Owens",
    contractId:"kevin-deal",side:"A",creativeControl:"NONE"}]};
  let savedStory:string|null=null;
  let revision=8,saveCount=0;
  const calls:string[]=[];
  await page.route("**/api/session",r=>r.fulfill({json:session}));
  await page.route("**/api/card",r=>{
   const p=r.request().postDataJSON() as Record<string,unknown>;
   const method=String(p.method);calls.push(method);
   if(method==="planner")return r.fulfill({json:planner});
   if(method==="load")return r.fulfill({json:{
    showId:"ascension",year:1,week:6,canEdit:true,ready:false,
    worldRevision:revision,day:5,venueId:"arena",showName:"Ascension",
    promotionName:"CWA",venueName:"Arena",marketName:"Home",
    bookingClass:"REGULAR",ticketStrategy:"STANDARD",
    championships:[],programmes:[solo,irrelevant],programmeLinks:[],
    matchProgrammeLinks:savedStory?[{slotId:"main",programmeId:savedStory}]:[],
    selectedPeople:[
     {personId:"joe",name:"Samoa Joe",contractId:"joe-deal",
      division:"MEN",alignment:"FACE"},
     {personId:"champion",name:"The Champion",contractId:"champion-deal",
      division:"MEN",alignment:"HEEL"}],
    slots:[{slotId:"main",kind:"MATCH",position:0,payload:match}]
   }});
   if(method==="save"){
    const matches=p.matches as {slotId:string;payload:Record<string,unknown>;
     programmeId?:string|null}[];
    expect(matches).toHaveLength(1);
    expect(matches[0]!.slotId).toBe("main");
    expect(matches[0]!.programmeId).toBe("solo-joe");
    expect(matches[0]!.payload.scriptedWinnerSide).toBe("B");
    expect(matches[0]!.payload.plannedFinish).toBe("CLEAN_PIN");
    expect(matches[0]!.payload).not.toHaveProperty("programmeId");
    savedStory=matches[0]!.programmeId??null;revision++;saveCount++;
    return r.fulfill({json:{status:"APPLIED",revision,result:{showId:"ascension"}}});
   }
   if(method==="kpWorkspace")return r.fulfill({json:{entitlements:[]}});
   throw Error("Unexpected story match method "+method);
  });
  await page.goto("/#/planner");
  await page.getByRole("button",{name:"Edit card"}).click();
  await page.locator(".ppw-card-bar .ppw-expand").first().click();
  let dialog=page.getByRole("dialog",{name:"Edit match"});
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button",{name:"Next · Creative"}).click();
  const picker=dialog.getByRole("button",{name:/^Storyline \(optional\) ·/});
  await expect(picker).toBeVisible();
  await picker.click();
  const storyDialog=page.getByRole("dialog",{name:"Storyline (optional)",exact:true});
  await expect(storyDialog.locator(".ppw-choice-options button")).toHaveCount(2);
  await storyDialog.getByRole("button",{name:"Samoa Joe · Solo journey"}).click();
  await dialog.getByRole("button",{name:"Next · Psychology"}).click();
  await dialog.getByRole("button",{name:"Complete match"}).click();
  await page.getByRole("button",{name:/Save card|Save changes/}).click();
  await expect(page.getByText("Show card saved")).toBeVisible();
  expect(saveCount).toBe(1);
  await page.reload();
  await page.locator(".ppw-card-bar .ppw-expand").first().click();
  dialog=page.getByRole("dialog",{name:"Edit match"});
  await dialog.getByRole("button",{name:"Next · Creative"}).click();
  await expect(dialog.getByRole("button",{name:"Storyline (optional) · Samoa Joe · Solo journey"})).toBeVisible();
  expect(calls.filter(m=>m==="save")).toHaveLength(1);
  expect(calls).not.toContain("startProgramme");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
   .toBeLessThanOrEqual(1);
 });
}

test("an automatically linked original rivalry match can be reopened and resaved without an explicit non-rival story",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const a={personId:"alice",contractId:"alice-contract"};
 const b={personId:"bob",contractId:"bob-contract"};
 const match={matchType:"SINGLES",family:"INDIVIDUAL",participants:[a,b],
  sides:[{sideId:"A",participants:[a]},{sideId:"B",participants:[b]}],
  scriptedWinnerSide:"A",plannedFinish:"CLEAN_PIN",
  intent:"COMPETITIVE",plannedLengthMinutes:18};
 const session={worldId:"world",playerId:"owner",csrfToken:"csrf",
  overview:{world:{revision:4,name:"Genesis",year:1,week:5,phase:"OPEN",
   nextLockEpoch:Date.now()/1000+5000,serverEpoch:Date.now()/1000},
   membership:"ACTIVE",promotion:{id:"cwa",name:"CWA",tier:"LOCAL",cash:100000,debt:0}},
  availablePromotions:[]};
 let saves=0;
 await page.route("**/api/session",r=>r.fulfill({json:session}));
 await page.route("**/api/card",r=>{
  const data=r.request().postDataJSON() as Record<string,unknown>;
  if(data.method==="load")return r.fulfill({json:{
   showId:"weekly",year:1,week:5,canEdit:true,ready:false,
   worldRevision:4,day:5,venueId:"arena",showName:"Weekly",
   promotionName:"CWA",venueName:"Arena",marketName:"Home",
   bookingClass:"REGULAR",ticketStrategy:"STANDARD",
   championships:[],programmes:[{programmeId:"alice-bob",
    programmeFormat:"RIVALRY",label:"Alice vs Bob",heat:50,repetition:0,
    activityCount:1,segmentCount:0,
    cast:[{...a,name:"Alice",side:"A",creativeControl:"NONE"},
     {...b,name:"Bob",side:"B",creativeControl:"NONE"}]}],
   programmeLinks:[],matchProgrammeLinks:[
    {slotId:"main",programmeId:"alice-bob"}],
   selectedPeople:[{...a,name:"Alice",division:"MEN",alignment:"FACE"},
    {...b,name:"Bob",division:"MEN",alignment:"HEEL"}],
   slots:[{slotId:"main",kind:"MATCH",position:0,payload:match}]
  }});
  if(data.method==="planner")return r.fulfill({json:{
   worldName:"Genesis",promotionName:"CWA",year:1,week:5,canEdit:true,
   worldRevision:4,homeMarketId:"home",venues:[],
   weeks:[{year:1,week:5,offset:0,required:true,major:false,canEdit:true,
    scheduled:[],shows:[{draftId:"weekly",year:1,week:5,status:"DRAFT",
     eventType:"REGULAR",day:5,marketId:"home",venueId:"arena",
     marketName:"Home",venueName:"Arena",slots:1,bookingClass:"REGULAR",
     showName:"Weekly"}]}]
  }});
  if(data.method==="save"){
   const matches=data.matches as {programmeId?:string|null;
    payload:Record<string,unknown>}[];
   expect(matches).toHaveLength(1);
   expect(matches[0]?.programmeId).toBeNull();
   expect(matches[0]?.payload.scriptedWinnerSide).toBe("A");
   saves++;
   return r.fulfill({json:{status:"APPLIED",result:{showId:"weekly"}}});
  }
  if(data.method==="kpWorkspace")return r.fulfill({json:{entitlements:[]}});
  throw Error("Unexpected method "+String(data.method));
 });
 await page.goto("/#/planner");
 await page.getByRole("button",{name:"Edit card"}).click();
 await page.locator(".ppw-card-bar .ppw-expand").first().click();
 const dialog=page.getByRole("dialog",{name:"Edit match"});
 await expect(dialog).toBeVisible();
 await dialog.getByRole("button",{name:"Next · Creative"}).click();
 await dialog.getByRole("button",{name:"Epic",exact:true}).click();
 await dialog.getByRole("button",{name:"Next · Psychology"}).click();
 await dialog.getByRole("button",{name:"Complete match"}).click();
 await page.getByRole("button",{name:/Save card|Save changes/}).click();
 await expect(page.getByText("Show card saved")).toBeVisible();
 expect(saves).toBe(1);
});
