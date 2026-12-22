import {test,expect} from "@playwright/test";

const a={personId:"alice",contractId:"alice-deal"};
const b={personId:"bob",contractId:"bob-deal"};
const baseMatch={matchType:"SINGLES",family:"INDIVIDUAL",
 participants:[a,b],sides:[{sideId:"A",participants:[a]},
  {sideId:"B",participants:[b]}],
 scriptedWinnerSide:"A",plannedFinish:"CLEAN_PIN",
 intent:"COMPETITIVE",plannedLengthMinutes:18};
const overview={
 world:{revision:4,name:"PPW",year:1,week:5,phase:"OPEN",
  nextLockEpoch:Date.now()/1000+4000,serverEpoch:Date.now()/1000},
 membership:"ACTIVE",promotion:{id:"indie",name:"Independent",
  tier:"LOCAL",cash:1000000,debt:0,lastWeeklyNet:null,financialDistress:"HEALTHY"}
};
const session={worldId:"world",playerId:"owner",csrfToken:"csrf",
 overview,availablePromotions:[]};
const planner={worldName:"PPW",promotionName:"Independent",
 year:1,week:5,canEdit:true,worldRevision:4,homeMarketId:"home",
 venues:[],weeks:[{year:1,week:5,offset:0,required:true,major:false,
 canEdit:true,scheduled:[],shows:[{
  draftId:"weekly",year:1,week:5,status:"DRAFT",bookingClass:"REGULAR",
  eventType:"REGULAR",day:5,marketId:"home",venueId:"arena",
  marketName:"Home",venueName:"Arena",ticketStrategy:"STANDARD",
  ready:false,slots:1,showSeriesId:null,showName:"Weekly show"}]}]};


for(const width of [320,390,430])test("an unsaved card survives booking a dark match at "+width+"px",async({page},info)=>{
 await page.setViewportSize({width,height:844});
 let revision=4;const calls:Record<string,unknown>[]=[];
 let plan:Record<string,unknown>|null=null;
 const people={rookie:{personId:"rookie",name:"Rookie Prospect",division:"MEN",popularity:40},
  idle:{personId:"idle",name:"Idle Hands",division:"MEN",popularity:60},her:{personId:"her",name:"Someone Else",division:"WOMEN",popularity:60}};
 await page.route("**/api/session",route=>route.fulfill({json:session}));
 await page.route("**/api/card",async route=>{
  const input=route.request().postDataJSON() as Record<string,unknown>;calls.push(input);
  if(input.method==="overview")return route.fulfill({json:{...overview,world:{...overview.world,revision}}});
  if(input.method==="planner")return route.fulfill({json:planner});
  if(input.method==="load")return route.fulfill({json:{showId:"weekly",year:1,week:5,worldRevision:revision,canEdit:true,ready:false,day:5,
   venueId:"arena",showName:"Weekly show",promotionName:"Independent",venueName:"Arena",marketName:"Home",bookingClass:"REGULAR",
   ticketStrategy:"STANDARD",championships:[],programmes:[],programmeLinks:[],
   selectedPeople:[{personId:"alice",name:"Alice",division:"MEN"},{personId:"bob",name:"Bob",division:"MEN"}],
   slots:[{slotId:"main",kind:"MATCH",position:0,payload:baseMatch}]}});
  if(input.method==="darkMatch")return route.fulfill({json:{worldRevision:revision,canAct:true,plan,
   roster:[people.idle,people.her],unsigned:[people.rookie]}});
  if(input.method==="planDarkMatch"){
   revision++;plan=input.featuredId?{kind:"TRYOUT",featured:people.rookie,opponent:people.idle,winnerId:input.winnerId}:null;
   return route.fulfill({json:{status:"APPLIED",revision,result:{planned:!!plan}}});
  }
  if(input.method==="save"){revision++;return route.fulfill({json:{status:"APPLIED",revision,result:{showId:"weekly",matchCount:1}}});}
  return route.fulfill({json:{}});
 });
 await page.goto("/#/planner");
 await page.getByRole("button",{name:"Edit card"}).click();
 await page.locator(".ppw-card-bar .ppw-expand").first().click();
 const dialog=page.getByRole("dialog",{name:"Edit match"});
 await dialog.getByRole("button",{name:"Next · Creative"}).click();
 await dialog.locator(".ppw-winner-choice").nth(1).click();
 await dialog.getByRole("button",{name:"Close card editor"}).click();
 expect(calls.some(c=>c.method==="darkMatch"),"nothing is read until the panel opens").toBe(false);
 const dark=page.locator(".ppw-dark");
 await dark.locator("summary").click();
 await expect(dark).toContainText("never touches your ratings, records or stars");
 const book=dark.getByRole("button",{name:"Book the dark match"});
 await expect(book).toBeDisabled();
 await dark.getByLabel("Wrestler on trial").selectOption("rookie");
 await expect(dark.getByLabel("Opponent from your roster").locator("option")).toHaveText(["Choose a wrestler","Idle Hands"]);
 await dark.getByLabel("Opponent from your roster").selectOption("idle");
 await dark.getByRole("radio",{name:"Idle Hands"}).check({force:true});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await dark.evaluate(node=>node.scrollIntoView({block:"start"}));
 await page.screenshot({path:info.outputPath("dark.png")});
 await book.click();
 await expect(dark.getByRole("status")).toContainText("read how it went");
 await expect(dark.locator("summary")).toContainText("Rookie Prospect vs Idle Hands");
 expect(calls.find(c=>c.method==="planDarkMatch")).toMatchObject({targetShowId:"weekly",featuredId:"rookie",opponentId:"idle",winnerId:"idle"});
 // The card in progress is still there and saves without a false conflict.
 await page.getByRole("button",{name:/Save card|Save changes/}).click();
 await expect.poll(()=>calls.find(c=>c.method==="save")).toMatchObject({expectedRevision:5,matches:[{payload:{scriptedWinnerSide:"B"}}]});
 await expect(page.locator(".ppw-alert.ppw-error")).toHaveCount(0);
 await dark.getByRole("button",{name:"Remove it"}).click();
 await expect(book).toBeVisible();
});

test("the results tell only the promoter how the dark match went",async({page},info)=>{
 await page.setViewportSize({width:390,height:844});
 const show={showId:"night",showName:"Dynamite",promotionName:"Independent",bookingClass:"REGULAR",year:1,week:4,crowdResponse:80,matchCount:0,angleCount:0,
  darkMatch:{kind:"TRYOUT",status:"DONE",featured:"Rookie Prospect",opponent:"Idle Hands",crowd:"WARM",
   report:"Idle Hands beat Rookie Prospect before the cameras rolled. The early crowd warmed to Rookie Prospect as it went on."},entries:[]};
 await page.route("**/api/session",route=>route.fulfill({json:session}));
 await page.route("**/api/results-commentary",route=>route.fulfill({json:{status:"pending"}}));
 await page.route("**/api/card",route=>{
  const {method}=route.request().postDataJSON() as {method:string};
  return route.fulfill({json:method==="results"?show:method==="resultsArchive"?{items:[{...show,entries:undefined}],nextCursor:null}:method==="overview"?overview:{}});
 });
 await page.goto("/#/results");
 await page.getByRole("button",{name:/Read ringside report/}).click();
 const note=page.getByRole("complementary",{name:"Dark match"});
 await expect(note).toContainText("Rookie Prospect vs Idle Hands");
 await expect(note).toContainText("before the cameras rolled");
 await note.scrollIntoViewIfNeeded();
 await page.screenshot({path:info.outputPath("note.png")});
});
