import {test,expect} from "@playwright/test";

const pairA=[
 {personId:"joe",contractId:"c-joe",name:"Samoa Joe"},
 {personId:"riddle",contractId:"c-riddle",name:"Matt Riddle"}
];
const pairB=[
 {personId:"alex",contractId:"c-alex",name:"Alex Shelley"},
 {personId:"chris",contractId:"c-chris",name:"Chris Sabin"}
];
const x={personId:"x",contractId:"cx"},y={personId:"y",contractId:"cy"};
const opening={matchType:"SINGLES",family:"INDIVIDUAL",participants:[x,y],
 sides:[{sideId:"A",participants:[x]},{sideId:"B",participants:[y]}],
 scriptedWinnerSide:"A",plannedFinish:"CLEAN_PIN",intent:"COMPETITIVE",plannedLengthMinutes:18};
const planner={worldName:"Genesis",promotionName:"Crown",year:1,week:5,canEdit:true,
 worldRevision:4,homeMarketId:"home",venues:[],venuePressure:[],
 weeks:[{year:1,week:5,offset:0,required:true,major:false,canEdit:true,scheduled:[],
 shows:[{draftId:"weekly",year:1,week:5,status:"DRAFT",eventType:"REGULAR",
 day:5,marketId:"home",venueId:"arena",marketName:"Home",venueName:"Arena",
 ticketStrategy:"STANDARD",ready:false,slots:1,bookingClass:"REGULAR",
 showSeriesId:null,showName:"Friday Fights"}]}]};
const overview={world:{revision:4,name:"Genesis",year:1,week:5,phase:"OPEN",
 nextLockEpoch:Date.now()/1000+5000,serverEpoch:Date.now()/1000},
 membership:"ACTIVE",promotion:{id:"crown",name:"Crown",tier:"LOCAL",cash:1000000,
 debt:0,lastWeeklyNet:0,financialDistress:"HEALTHY"}};
const session={worldId:"genesis",playerId:"owner",csrfToken:"csrf",overview,availablePromotions:[]};


/** This suite deliberately does not opt in to guided booking. It tests the
 * approved default UI through the actual host, card projection and save port. */
test.use({storageState:{cookies:[],origins:[]}});
for(const width of [320,390]){
 test("V22 full editors author, review, save and reopen one real card at "+width+"px",async({page})=>{
  await page.setViewportSize({width,height:844});
  await page.emulateMedia({reducedMotion:"reduce"});
  const talent=[
   {personId:"alice",contractId:"deal-alice",name:"Alice",division:"WOMEN"},
   {personId:"bea",contractId:"deal-bea",name:"Bea",division:"WOMEN"},
   {personId:"x",contractId:"cx",name:"X",division:"MEN"},
   {personId:"y",contractId:"cy",name:"Y",division:"MEN"}
  ].map(person=>({...person,available:true,reason:"AVAILABLE",remainingDates:8,appearanceFee:1000}));
  const methods:string[]=[];
  const editorAssets:string[]=[];
  page.on("request",request=>{if(/\/assets\/card-editor-[^/]+\.js$/.test(new URL(request.url()).pathname))editorAssets.push(request.url());});
  let revision=4,saves=0;
  let slots:{slotId:string;kind:"MATCH"|"SEGMENT";position:number;payload:unknown}[]=[
   {slotId:"opening",kind:"MATCH",position:0,payload:opening}
  ];
  await page.route("**/api/session",route=>route.fulfill({json:session}));
  await page.route("**/api/card",route=>{
   const req=route.request().postDataJSON(),method=String(req.method);methods.push(method);
   if(method==="planner")return route.fulfill({json:planner});
   if(method==="talent")return route.fulfill({json:{talent,cursor:null}});
   if(method==="save"){
    expect(req.expectedRevision).toBe(revision);
    const matches=req.matches as {slotId:string;payload:{participants:{personId:string}[];scriptedWinnerSide:string;plannedFinish:string;plannedLengthMinutes:number}}[];
    const segments=req.segments as {slotId:string;payload:{kind:string;actorIds:string[]}}[];
    const authored=matches.find(match=>match.payload.participants.some(p=>p.personId==="alice"));
    expect(authored?.payload.participants.map(p=>p.personId)).toEqual(["alice","bea"]);
    expect(authored?.payload.scriptedWinnerSide).toBe("B");
    expect(authored?.payload.plannedFinish).toBe("SUBMISSION");
    expect(authored?.payload.plannedLengthMinutes).toBe(18);
    expect(segments[0]?.payload.kind).toBe("PROMO");
    expect(segments[0]?.payload.actorIds).toEqual(["alice"]);
    slots=(req.runningOrder as string[]).map((slotId,position)=>{
     const match=matches.find(item=>item.slotId===slotId);
     return {slotId,position,kind:match?"MATCH":"SEGMENT",payload:(match??segments.find(item=>item.slotId===slotId))!.payload};
    });
    saves++;revision++;return route.fulfill({json:{status:"APPLIED",result:{showId:"weekly"}}});
   }
   if(method==="load")return route.fulfill({json:{
    showId:"weekly",year:1,week:5,canEdit:true,ready:false,worldRevision:revision,
    day:5,venueId:"arena",showName:"Friday Fights",promotionName:"Crown",
    venueName:"Arena",marketName:"Home",bookingClass:"REGULAR",ticketStrategy:"STANDARD",
    championships:[],programmes:[],programmeLinks:[],selectedPeople:talent,slots
   }});
   return route.fulfill({json:{}});
  });
  await page.goto("/#/planner");
  await expect(page.getByRole("button",{name:"Edit card"})).toBeVisible();
  expect(editorAssets).toHaveLength(0);
  await page.getByRole("button",{name:"Edit card"}).click();
  await expect(page.locator(".ppw-card-booking")).toBeVisible();
  expect(editorAssets).toHaveLength(1);
  await expect(page.locator("#account .ppw-v22-wordmark")).toBeVisible();
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:"test-results/v22-booking-"+width+".png",animations:"disabled"});
  await page.getByRole("button",{name:"+ Add match"}).click();
  let editor=page.getByRole("dialog",{name:"Edit match"});
  await expect(editor.locator(".ppw-v22-editor-scroll")).toBeVisible();
  await expect(editor.getByText("STEP 1 OF 3 · PARTICIPANTS")).toBeVisible();
  for(const name of ["Match setup","Participants"])await expect(editor.getByRole("heading",{name,exact:true})).toBeVisible();
  await expect(editor.getByRole("button",{name:"Next · Creative",exact:true})).toBeDisabled();
  await page.screenshot({path:"test-results/v22-match-editor-"+width+".png",animations:"disabled"});
  const firstSlot=editor.locator(".ppw-side .ppw-picker-button").first();await firstSlot.click();
  const picker=page.getByRole("dialog",{name:"Choose wrestler"});
  await expect(picker).toBeVisible();await expect(page.locator(".ppw-card-edit-shade")).toHaveAttribute("aria-hidden","true");
  await expect(picker.getByRole("button",{name:/^Alice · Women/})).toBeVisible();
  await page.keyboard.press("Escape");await expect(firstSlot).toBeFocused();
  await page.keyboard.press("Escape");await expect(page.getByRole("button",{name:"+ Add match"})).toBeFocused();
  await page.getByRole("button",{name:"+ Add match"}).click();await editor.locator(".ppw-side .ppw-picker-button").first().click();
  await picker.getByRole("button",{name:/^Alice · Women/}).click();
  await picker.getByRole("button",{name:/^Bea · Women/}).click();
  await editor.getByRole("button",{name:"Next · Creative",exact:true}).click();
  await expect(editor.getByText("STEP 2 OF 3 · CREATIVE")).toBeVisible();
  await editor.getByRole("button",{name:/^Finish ·/}).click();
  await page.getByRole("dialog",{name:"Finish",exact:true}).getByRole("button",{name:"Submission",exact:true}).click();
  await editor.getByRole("button",{name:"Bea",exact:true}).click();
  await editor.getByRole("button",{name:"Next · Psychology",exact:true}).click();
  await expect(editor.getByText("STEP 3 OF 3 · PSYCHOLOGY")).toBeVisible();
  await expect(editor.getByRole("button",{name:/^Pacing ·/})).toBeVisible();
  await editor.getByRole("button",{name:"Complete match",exact:true}).click();
  await expect(page.locator(".ppw-card-booked-facts").last()).toContainText("Planned winner · Bea");
  await page.getByRole("button",{name:"+ Add angle"}).click();
  editor=page.getByRole("dialog",{name:"Edit angle"});
  await expect(editor.locator(".ppw-v22-editor-scroll")).toBeVisible();
  for(const name of ["Choose your angle","Set the scene","Participants","Creative sequence"])await expect(editor.getByRole("heading",{name,exact:true})).toBeVisible();
  // The big moments are scenes you tap, not something hidden in Purpose.
  const kinds=editor.locator(".ppw-v22-angle-categories"),scenes=editor.locator(".ppw-v22-angle-types");
  await kinds.getByRole("button",{name:"Debuts & comebacks"}).click();
  await scenes.getByRole("button",{name:"Surprise return"}).click();
  await expect(kinds.getByRole("button",{name:"Debuts & comebacks"})).toHaveAttribute("aria-pressed","true");
  await kinds.getByRole("button",{name:"Conflict & attacks"}).click();
  await scenes.getByRole("button",{name:"Mystery attacker"}).click();
  await expect(scenes.getByRole("button",{name:"Mystery attacker"})).toHaveAttribute("aria-pressed","true");
  await expect(editor.getByText(/keep their identity hidden/)).toBeVisible();
  await scenes.getByRole("button",{name:"Attack",exact:true}).click();
  await expect(scenes.getByRole("button",{name:"Mystery attacker"})).toHaveAttribute("aria-pressed","false");
  await expect(editor.getByText(/keep their identity hidden/)).toHaveCount(0);
  await kinds.getByRole("button",{name:"Promos & interviews"}).click();
  await page.screenshot({path:"test-results/v22-angle-editor-"+width+".png",animations:"disabled"});
  await editor.getByRole("button",{name:"Select wrestler",exact:true}).click();
  await picker.getByRole("button",{name:/^Alice · Women/}).click();
  await editor.getByRole("button",{name:"Review booking",exact:true}).click();
  await editor.getByRole("button",{name:"Complete angle",exact:true}).click();
  // Three picker entrances (including the cancelled one), one bounded RPC.
  expect(methods.filter(x=>x==="talent")).toHaveLength(1);
  await page.getByRole("button",{name:"Save changes",exact:true}).click();
  await expect(page.getByText("Show card saved")).toBeVisible();
  expect(saves).toBe(1);
  // A save and authoritative reload invalidate the show-scoped talent page.
  await page.getByRole("button",{name:"+ Add match"}).click();
  await page.getByRole("dialog",{name:"Edit match"}).locator(".ppw-side .ppw-picker-button").first().click();
  await expect(picker.getByRole("button",{name:/^Alice · Women/})).toBeVisible();
  expect(methods.filter(x=>x==="talent")).toHaveLength(2);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(page.locator(".ppw-booking-run-sheet .ppw-card")).toHaveCount(3);
  await page.locator(".ppw-booking-run-sheet .ppw-match-card .ppw-expand").nth(1).click();
  editor=page.getByRole("dialog",{name:"Edit match"});
  await editor.getByRole("button",{name:"Next · Creative",exact:true}).click();
  await expect(editor.getByRole("button",{name:"Bea",exact:true})).toHaveAttribute("aria-pressed","true");
  await editor.getByLabel("Duration (minutes)").fill("24");
  await editor.getByLabel("Duration (minutes)").press("Tab");
  await editor.getByRole("button",{name:"Cancel",exact:true}).click();
  await expect(page.getByRole("dialog",{name:"Edit match"})).toHaveCount(0);
  await expect(page.locator(".ppw-booking-run-sheet .ppw-match-card .ppw-booking-slot-clock").nth(1)).toContainText("18 min");
  expect(saves).toBe(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
 });
}

for(const width of [320,390,430]){
 test("a long card keeps draft and confirmation actions reachable at "+width+"px",async({page})=>{
  await page.setViewportSize({width,height:844});
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.route("**/api/session",route=>route.fulfill({json:session}));
  const people=[{...x,name:"First wrestler"},{...y,name:"Second wrestler"}];
  const slots=[
   {slotId:"opener",position:0,kind:"MATCH",payload:opening},
   ...Array.from({length:5},(_,index)=>({slotId:"angle-"+index,position:index+1,kind:"SEGMENT",
    payload:{kind:"PROMO",actorIds:["x"],targetIds:[],participants:[x],outcome:"HAPPENS",durationMinutes:3}}))
  ];
  const writes:string[]=[];
  await page.route("**/api/card",route=>{
   const {method}=route.request().postDataJSON();
   if(method==="planner")return route.fulfill({json:planner});
   if(method==="load")return route.fulfill({json:{showId:"weekly",year:1,week:5,canEdit:true,ready:false,
    bookingClass:"REGULAR",worldRevision:4,day:5,venueId:"arena",showName:"Friday Fights",promotionName:"Crown",
    venueName:"Arena",marketName:"Home",championships:[],programmes:[],programmeLinks:[],selectedPeople:people,slots}});
   if(method==="save"||method==="ready")writes.push(method);
   return route.fulfill({json:{}});
  });
  await page.goto("/#/planner");
  await page.getByRole("button",{name:"Edit card",exact:true}).click();
  const rows=page.locator(".ppw-booking-run-sheet .ppw-card");
  await expect(rows).toHaveCount(6);
  const reorder=page.getByRole("button",{name:"Reorder angle in slot 3 with Up and Down arrow keys"});
  await reorder.focus();
  await reorder.press("ArrowDown");
  await expect(rows.nth(3)).toHaveAttribute("data-booking-slot-id","angle-1");
  await expect(page.getByRole("button",{name:"Reorder angle in slot 4 with Up and Down arrow keys"})).toBeFocused();
  await page.getByRole("button",{name:"Review save and confirm"}).click();
  await expect(page.getByRole("group",{name:"Save and confirm show"})).toBeFocused();
  await expect(page.getByRole("button",{name:"Save changes",exact:true})).toBeVisible();
  await expect(page.getByRole("button",{name:"Save & confirm show"})).toBeVisible();
  expect(writes).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
 });
}
