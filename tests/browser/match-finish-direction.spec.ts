import {test,expect} from "@playwright/test";

const alice={personId:"alice",contractId:"contract-alice"};
const bob={personId:"bob",contractId:"contract-bob"};
const original={matchType:"SINGLES",family:"INDIVIDUAL",
 participants:[alice,bob],sides:[{sideId:"A",participants:[alice]},
  {sideId:"B",participants:[bob]}],scriptedWinnerSide:"A",
 plannedFinish:"CLEAN_PIN",intent:"COMPETITIVE",plannedLengthMinutes:18};
const draws=[["Double count-out","DOUBLE_COUNT_OUT"],
 ["Double disqualification","DOUBLE_DISQUALIFICATION"],["Time-limit draw","TIME_LIMIT_DRAW"]] as const;
for(const width of [320,390]){
 test("decisive and no-winner finishes survive full-card saving and reloading at "+width+"px",async({page},testInfo)=>{
  test.setTimeout(60_000);
  await page.setViewportSize({width,height:844});
  let saved:Record<string,unknown>={...original},revision=5,saves=0;
  const planner={worldName:"Genesis",promotionName:"CWA",year:1,week:5,
   worldRevision:5,canEdit:true,homeMarketId:"home",venues:[],
   weeks:[{year:1,week:5,offset:0,required:true,major:false,canEdit:true,
    scheduled:[],shows:[{draftId:"weekly",year:1,week:5,status:"DRAFT",
     eventType:"REGULAR",day:5,marketId:"home",venueId:"arena",
     marketName:"Home",venueName:"Arena",ticketStrategy:"STANDARD",ready:false,
     slots:1,bookingClass:"REGULAR",showSeriesId:null,showName:"Ascension"}]}]};
  const session={worldId:"genesis",playerId:"booker",csrfToken:"opaque-browser-csrf",
   overview:{world:{revision:5,name:"Genesis",year:1,week:5,phase:"OPEN",
    nextLockEpoch:Date.now()/1000+5000,serverEpoch:Date.now()/1000},
    membership:"ACTIVE",promotion:{id:"cwa",name:"CWA",tier:"LOCAL",
     cash:1000000,debt:0}},availablePromotions:[]};
  const card=()=>({showId:"weekly",year:1,week:5,canEdit:true,ready:false,
   worldRevision:revision,day:5,venueId:"arena",showName:"Ascension",
   promotionName:"CWA",venueName:"Arena",marketName:"Home",
   bookingClass:"REGULAR",ticketStrategy:"STANDARD",championships:[],
   programmes:[],programmeLinks:[],
   selectedPeople:[{...alice,name:"Alice",division:"WOMEN"},
    {...bob,name:"Bob",division:"WOMEN"}],
   slots:[{slotId:"bout",kind:"MATCH",position:0,payload:saved}]});
  await page.route("**/api/session",r=>r.fulfill({json:session}));
  await page.route("**/api/card",r=>{
   const req=r.request().postDataJSON() as Record<string,unknown>;
   const method=String(req.method);
   if(method==="save"){
    const matches=req.matches as {slotId:string;payload:Record<string,unknown>}[];
    expect(matches).toHaveLength(1);
    expect(matches[0]?.slotId).toBe("bout");
    if(saves===0)expect(matches[0]?.payload).toMatchObject({
     scriptedWinnerSide:"A",plannedFinish:"FOREIGN_OBJECT",
     finishProp:"SCREWDRIVER",refereeSpot:"REF_BUMP"});
    else {
     if(saves===1)expect(matches[0]?.payload).toMatchObject({scriptedWinnerSide:"A",plannedFinish:"COUNT_OUT"});
     else expect(matches[0]?.payload).toMatchObject({scriptedWinnerSide:null,scriptedWinner:null,
      plannedFinish:draws[saves-2]![1]});
     expect(matches[0]?.payload.finishProp).toBeUndefined();
     expect(matches[0]?.payload.refereeSpot).toBeUndefined();
    }
    saved=matches[0]!.payload;revision++;saves++;
    return r.fulfill({json:{status:"APPLIED",result:{performers:2}}});
   }
   return r.fulfill({json:method==="planner"?planner:method==="load"?card():
    method==="kpWorkspace"?{entitlements:[]}:{}});
  });
  await page.goto("/#/planner");
  await page.getByRole("button",{name:"Edit card"}).click();
  await page.locator(".ppw-card-bar .ppw-expand").first().click();
  let dialog=page.getByRole("dialog",{name:"Edit match"});
  await dialog.getByRole("button",{name:"Next · Creative"}).click();
  await expect(dialog.getByText("STEP 2 OF 3 · CREATIVE")).toBeVisible();
  await dialog.getByRole("button",{name:/^Finish ·/}).click();
  await page.getByRole("dialog",{name:"Finish",exact:true}).getByRole("button",{name:/Foreign Object/i}).click();
  await dialog.getByRole("button",{name:/^Weapon used ·/}).click();
  await page.getByRole("dialog",{name:"Weapon used",exact:true}).getByRole("button",{name:"Screwdriver"}).click();
  await dialog.getByRole("button",{name:/^Referee spot ·/}).click();
  await page.getByRole("dialog",{name:"Referee spot",exact:true}).getByRole("button",{name:"Referee knocked down"}).click();
  await expect(dialog.getByRole("button",{name:"Weapon used · Screwdriver"})).toBeVisible();
  await expect(dialog.getByRole("button",{name:"Referee spot · Referee knocked down"})).toBeVisible();
  await dialog.getByRole("button",{name:"Next · Psychology"}).click();
  await dialog.getByRole("button",{name:"Complete match"}).click();
  await page.getByRole("button",{name:/Save card|Save changes/}).click();
  await expect(page.getByText("Show card saved")).toBeVisible();
  expect(saves).toBe(1);
  await page.reload();
  // A reload preserves the authenticated Card route; it does not return to Planner.
  await page.locator(".ppw-card-bar .ppw-expand").first().click();
  dialog=page.getByRole("dialog",{name:"Edit match"});
  await dialog.getByRole("button",{name:"Next · Creative"}).click();
  await expect(dialog.getByRole("button",{name:"Weapon used · Screwdriver"})).toBeVisible();
  await expect(dialog.getByRole("button",{name:"Referee spot · Referee knocked down"})).toBeVisible();
  await dialog.getByRole("button",{name:/^Finish ·/}).click();
  await page.getByRole("dialog",{name:"Finish",exact:true}).getByRole("button",{name:"Count-out",exact:true}).click();
  await page.getByRole("dialog",{name:"Change the finish?"})
   .getByRole("button",{name:"Change finish",exact:true}).click();
  await expect(dialog.getByRole("button",{name:/^Weapon used ·/})).toHaveCount(0);
  await expect(dialog.getByRole("button",{name:/^Referee spot ·/})).toHaveCount(0);
  await dialog.getByRole("button",{name:"Next · Psychology"}).click();
  await dialog.getByRole("button",{name:"Complete match"}).click();
  await page.getByRole("button",{name:/Save card|Save changes/}).click();
  await expect(page.getByText("Show card saved")).toBeVisible();
  expect(saves).toBe(2);
  await page.reload();
  await page.locator(".ppw-card-bar .ppw-expand").first().click();
  dialog=page.getByRole("dialog",{name:"Edit match"});
  await dialog.getByRole("button",{name:"Next · Creative"}).click();
  await expect(dialog.getByRole("button",{name:"Finish · Count-out"})).toBeVisible();
  for(const [label] of draws){
   await dialog.getByRole("button",{name:/^Finish ·/}).tap();
   await page.getByRole("dialog",{name:"Finish",exact:true}).getByRole("button",{name:label,exact:true}).tap();
   await expect(dialog.getByText("No winner will be recorded.")).toBeVisible();
   await expect(dialog.getByText("Choose winner",{exact:true})).toHaveCount(0);
   await dialog.getByRole("button",{name:"Next · Psychology"}).tap();
   await expect(dialog.getByRole("button",{name:"+ Add run-in",exact:true})).toHaveCount(0);
   await dialog.getByRole("button",{name:"Complete match"}).tap();
   await page.getByRole("button",{name:/Save card|Save changes/}).tap();
   await expect(page.getByText("Show card saved")).toBeVisible();
   await page.reload();
   await page.locator(".ppw-card-bar .ppw-expand").first().tap();
   dialog=page.getByRole("dialog",{name:"Edit match"});
   await dialog.getByRole("button",{name:"Next · Creative"}).tap();
   await expect(dialog.getByRole("button",{name:"Finish · "+label})).toBeVisible();
   await expect(dialog.getByText("No winner will be recorded.")).toBeVisible();
  }
  expect(saves).toBe(5);
  await dialog.screenshot({path:testInfo.outputPath("time-limit-draw.png"),animations:"disabled"});
  await dialog.getByRole("button",{name:/^Finish ·/}).tap();
  await page.getByRole("dialog",{name:"Finish",exact:true}).getByRole("button",{name:"Clean Pin",exact:true}).tap();
  await expect(dialog.getByRole("button",{name:"Next · Psychology"})).toBeDisabled();
  await dialog.getByRole("button",{name:"Alice",exact:true}).tap();
  await expect(dialog.getByRole("button",{name:"Next · Psychology"})).toBeEnabled();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
   .toBeLessThanOrEqual(1);
 });
}
