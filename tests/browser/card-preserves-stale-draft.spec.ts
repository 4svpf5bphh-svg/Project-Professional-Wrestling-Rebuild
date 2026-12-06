import {openDisclosure} from "../fixtures/browser-details.js";
import {test,expect} from "@playwright/test";

const a={personId:"alice",contractId:"alice-deal"};
const b={personId:"bob",contractId:"bob-deal"};
const baseMatch={matchType:"SINGLES",family:"INDIVIDUAL",
 participants:[a,b],sides:[{sideId:"A",participants:[a]},
  {sideId:"B",participants:[b]}],
 scriptedWinnerSide:"A",plannedFinish:"CLEAN_PIN",
 intent:"COMPETITIVE",plannedLengthMinutes:18};
const overview={
 world:{revision:4,name:"Playtest",year:1,week:5,phase:"OPEN",
  nextLockEpoch:Date.now()/1000+4000,serverEpoch:Date.now()/1000},
 membership:"ACTIVE",promotion:{id:"indie",name:"Independent",
  tier:"LOCAL",cash:1000000,debt:0,lastWeeklyNet:null,financialDistress:"HEALTHY"}
};
const session={worldId:"world",playerId:"owner",csrfToken:"csrf",
 overview,availablePromotions:[]};
const planner={worldName:"Playtest",promotionName:"Independent",
 year:1,week:5,canEdit:true,worldRevision:4,homeMarketId:"home",
 venues:[],weeks:[{year:1,week:5,offset:0,required:true,major:false,
 canEdit:true,scheduled:[],shows:[{
  draftId:"weekly",year:1,week:5,status:"DRAFT",bookingClass:"REGULAR",
  eventType:"REGULAR",day:5,marketId:"home",venueId:"arena",
  marketName:"Home",venueName:"Arena",ticketStrategy:"STANDARD",
  ready:false,slots:1,showSeriesId:null,showName:"Weekly show"}]}]};

for(const conflicting of [false,true]){
 test("iPhone preserves unsaved scripted winner when "+(conflicting?
  "this show was modified in another session":"a rival promotion changed the World"),async({page})=>{
  await page.setViewportSize({width:390,height:844});
  let revision=4,saved={...baseMatch};
  let attempt=0;
  const submissions:Array<{requestId:string;expectedRevision:number;winner:string}>=[];
  const view=()=>({
   showId:"weekly",year:1,week:5,worldRevision:revision,
   canEdit:true,ready:false,day:5,venueId:"arena",showName:"Weekly show",
   promotionName:"Independent",venueName:"Arena",marketName:"Home",
   broadcastPackage:"PRIME_TIME_COMBAT",
   bookingClass:"REGULAR",ticketStrategy:"STANDARD",
   championships:[],programmes:[],programmeLinks:[],
   selectedPeople:[{personId:"alice",name:"Alice",division:"MEN"},
    {personId:"bob",name:"Bob",division:"MEN"}],
   slots:[{slotId:"main",kind:"MATCH",position:0,payload:saved}]
  });
  const calls:string[]=[];
  await page.route("**/api/session",route=>route.fulfill({json:session}));
  await page.route("**/api/card",async route=>{
   const input=route.request().postDataJSON();
   calls.push(input.method);
   if(input.method==="planner")return route.fulfill({json:planner});
   if(input.method==="load")return route.fulfill({json:view()});
   if(input.method==="save"){
    attempt++;
    const booking=input.matches?.[0]?.payload;
    submissions.push({requestId:input.requestId,
     expectedRevision:input.expectedRevision,winner:booking?.scriptedWinnerSide});
    if(attempt===1){
     revision=5;
     if(conflicting)saved={...saved,plannedFinish:"SUBMISSION"};
     return route.fulfill({json:{status:"STALE",revision}});
    }
    saved={...booking};revision=6;
    return route.fulfill({json:{status:"APPLIED",revision,
     result:{showId:"weekly",matchCount:1}}});
   }
   throw new Error("Unexpected request "+input.method);
  });
  await page.goto("/#/planner");
  await page.getByRole("button",{name:"Edit card"}).click();
  await expect(page.locator(".ppw-card-booking")).toHaveAttribute("data-broadcast-package","primetime");
  // Results retains broadcast visuals; the work-in-progress card is text-first.
  await expect(page.locator(".ppw-card-broadcast-slot")).toHaveCount(0);
  await page.locator(".ppw-card-bar .ppw-expand").first().click();
  const dialog=page.getByRole("dialog",{name:"Edit match"});
  await dialog.getByRole("button",{name:"Next · Creative"}).click();
  await dialog.locator(".ppw-winner-choice").nth(1).click();
  await expect(dialog.locator(".ppw-winner-choice").nth(1))
   .toHaveAttribute("aria-pressed","true");
  await dialog.getByRole("button",{name:"Close card editor"}).click();
  await openDisclosure(page,".ppw-card-edit-actions");
  await expect(page.getByRole("button",{name:"Discard unsaved edits"})).toBeVisible();
  await page.getByRole("button",{name:/Save card|Save changes/}).click();
  const msg=conflicting?/saved card changed elsewhere/:/Another manager changed the World/;
  await expect(page.locator(".ppw-alert.ppw-error").getByText(msg)).toBeVisible();
   await expect(page.locator(".ppw-save .ppw-save-error")).toContainText(msg);
  await openDisclosure(page,".ppw-card-edit-actions");
  await expect(page.getByRole("button",{name:"Discard unsaved edits"})).toBeVisible();
  await page.locator(".ppw-card-bar .ppw-expand").first().click();
  await page.getByRole("dialog",{name:"Edit match"}).getByRole("button",{name:"Next · Creative"}).click();
  await expect(page.getByRole("dialog",{name:"Edit match"})
   .locator(".ppw-winner-choice").nth(1)).toHaveAttribute("aria-pressed","true");
  await page.getByRole("dialog",{name:"Edit match"}).getByRole("button",
   {name:"Close card editor"}).click();
  await page.getByRole("button",{name:/Save card|Save changes/}).click();
  await expect(page.getByText("Show card saved")).toBeVisible();
  expect(submissions).toHaveLength(2);
  expect(submissions.map(x=>x.expectedRevision)).toEqual([4,5]);
  expect(submissions.map(x=>x.winner)).toEqual(["B","B"]);
  expect(submissions[0]?.requestId).not.toBe(submissions[1]?.requestId);
  expect(calls.filter(x=>x==="talent")).toHaveLength(0);
  await page.locator(".ppw-card-bar .ppw-expand").first().click();
  await page.getByRole("dialog",{name:"Edit match"}).getByRole("button",{name:"Next · Creative"}).click();
  await expect(page.getByRole("dialog",{name:"Edit match"})
   .locator(".ppw-winner-choice").nth(1)).toHaveAttribute("aria-pressed","true");
 });
}

test("Book opens a sole current card and confirmation retry retains the saved show",async({page})=>{
 let revision=4,saved={...baseMatch},ready=false;
 const calls:string[]=[];
 const confirmationIds:string[]=[];
 const saveIds:string[]=[];
 await page.route("**/api/session",route=>route.fulfill({json:session}));
 await page.route("**/api/card",async route=>{
  const input=route.request().postDataJSON();
  calls.push(input.method);
  if(input.method==="overview")return route.fulfill({json:overview});
  if(input.method==="planner")return route.fulfill({json:planner});
  if(input.method==="load")return route.fulfill({json:{
   showId:"weekly",year:1,week:5,worldRevision:revision,canEdit:true,ready,day:5,
   venueId:"arena",showName:"Weekly show",promotionName:"Independent",
   championships:[],programmes:[],programmeLinks:[],bookingClass:"REGULAR",
   selectedPeople:[{personId:"alice",name:"Alice",division:"MEN"},{personId:"bob",name:"Bob",division:"MEN"}],
   slots:[{slotId:"main",kind:"MATCH",position:0,payload:saved}],
  }});
  if(input.method==="save"){
   saveIds.push(input.requestId);
   saved=input.matches[0].payload;
   return route.fulfill({json:{status:"APPLIED",revision:++revision,result:{showId:"weekly"}}});
  }
  if(input.method==="ready"){
   expect(input.expectedRevision).toBe(5);
   confirmationIds.push(input.requestId);
   if(confirmationIds.length===1)return route.abort("connectionreset");
   ready=true;
   return route.fulfill({json:{status:"REPLAYED",revision:++revision,result:{showId:"weekly"}}});
  }
  throw new Error("Unexpected request "+input.method);
 });
 await page.goto("/#/home");
 await page.getByRole("link",{name:"Book",exact:true}).click();
 await expect(page).toHaveURL(/#\/card$/);
 await expect(page.getByRole("heading",{name:"The Card"})).toBeVisible();
 await page.locator(".ppw-card-bar .ppw-expand").first().click();
 const editor=page.getByRole("dialog",{name:"Edit match"});
 await editor.getByRole("button",{name:"Next · Creative"}).click();
 await editor.locator(".ppw-winner-choice").nth(1).click();
 await editor.getByRole("button",{name:"Close card editor"}).click();
 await page.getByRole("button",{name:"Save & confirm show"}).click();
 await expect(page.locator(".ppw-save-error")).toContainText("Draft saved.");
 expect(saved.scriptedWinnerSide).toEqual("B");
 await page.getByRole("button",{name:"Confirm show",exact:true}).click();
 await expect(page.getByRole("button",{name:"Confirmed",exact:true})).toBeDisabled();
 await expect(page.getByRole("button",{name:"Save card",exact:true})).toBeDisabled();
 expect(saveIds).toHaveLength(1);
 expect(confirmationIds).toEqual([confirmationIds[0],confirmationIds[0]]);
 expect(calls.slice(-5)).toEqual(["save","load","ready","ready","load"]);
 await page.getByRole("button",{name:"← Back"}).click();
 await expect(page).toHaveURL(/#\/home$/);
});

test("Book offers both current events and preserves explicit future planning",async({page})=>{
 const current=planner.weeks[0]!;
 await page.route("**/api/session",route=>route.fulfill({json:session}));
 await page.route("**/api/card",async route=>{
  const {method}=route.request().postDataJSON();
  if(method==="overview")return route.fulfill({json:overview});
  expect(method).toEqual("planner");
  return route.fulfill({json:{...planner,weeks:[{...current,shows:[
   ...current.shows,{...current.shows[0],draftId:"ppv",showName:"The Long Championship Spectacular",
    bookingClass:"PREMIUM",eventType:"MAJOR"},
  ]},{...current,offset:1,week:6,shows:[]}]}});
 });
 await page.goto("/#/home");
 await page.getByRole("link",{name:"Book",exact:true}).click();
 await expect(page).toHaveURL(/#\/book$/);
 await expect(page.getByRole("heading",{name:"Choose this week’s event"})).toBeVisible();
 await expect(page.getByRole("button",{name:"Edit card"})).toHaveCount(2);
 await expect(page.getByRole("heading",{name:"Year 1 · Week 6"})).toBeVisible();
});
