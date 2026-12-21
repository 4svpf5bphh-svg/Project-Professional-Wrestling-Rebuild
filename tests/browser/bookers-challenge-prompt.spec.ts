import {test,expect} from "@playwright/test";
import {bookersChallenge} from "../../src/domain/bookers-challenge.js";

/** 21 Dec owner request: the Booker's Challenge is offered once per show as a
 * pop-up in the Booking Room (accept or decline), not as a second card on Home. */
const session={worldId:"world",playerId:"booker",csrfToken:"csrf",
 overview:{world:{revision:4,name:"Genesis",year:1,week:6,phase:"OPEN",
  nextLockEpoch:Date.now()/1000+5000,serverEpoch:Date.now()/1000},
  membership:"ACTIVE",promotion:{id:"cwa",name:"CWA",tier:"LOCAL",cash:1000000,debt:0}},availablePromotions:[]};
const planner={worldName:"Genesis",promotionName:"CWA",year:1,week:6,canEdit:true,
 worldRevision:4,homeMarketId:"home",venues:[],
 weeks:[{year:1,week:7,offset:1,required:true,major:false,canEdit:true,scheduled:[],
  shows:[{draftId:"showcase",year:1,week:7,status:"DRAFT",eventType:"REGULAR",day:2,
   marketId:"home",venueId:"arena",marketName:"River Market",venueName:"River Market Arena",
   ticketStrategy:"STANDARD",ready:false,slots:0,bookingClass:"REGULAR",showSeriesId:null,showName:"Showcase"}]}]};
const view={showId:"showcase",year:1,week:7,canEdit:true,ready:false,worldRevision:4,
 day:2,venueId:"arena",showName:"Showcase",promotionName:"CWA",venueName:"River Market Arena",
 marketName:"River Market",bookingClass:"REGULAR",ticketStrategy:"STANDARD",championships:[],
 programmes:[],programmeLinks:[],selectedPeople:[],slots:[]};

for(const answer of ["Take the challenge","Not this week"] as const)
 test("Booking Room offers the week's challenge as a pop-up · "+answer,async({page},info)=>{
  await page.addInitScript(()=>{(window as {__ppwChallengePrompt?:boolean}).__ppwChallengePrompt=true;});
  await page.route("**/api/session",r=>r.fulfill({json:session}));
  await page.route("**/api/card",r=>{
   const method=String((r.request().postDataJSON() as {method:string}).method);
   return r.fulfill({json:method==="planner"?planner:method==="load"?view:{}});
  });
  await page.goto("/#/planner");
  await page.getByRole("button",{name:"Edit card"}).click();
  await expect(page).toHaveURL(/#\/card$/);
  const challenge=bookersChallenge(1,7);
  const prompt=page.getByRole("dialog",{name:"The Booker's Challenge"});
  await expect(prompt).toBeVisible();
  await expect(prompt).toContainText(challenge.title);
  await expect(prompt).toContainText(challenge.line);
  if(answer==="Take the challenge")await prompt.screenshot({path:info.outputPath("challenge-prompt.png")});
  await prompt.getByRole("button",{name:answer}).click();
  await expect(prompt).toHaveCount(0);
  const pinned=page.getByRole("region",{name:"The Booker's Challenge"});
  const chip=page.getByRole("button",{name:"Booker's Challenge · +50 KP"});
  if(answer==="Take the challenge"){
   await expect(pinned).toContainText("CHALLENGE ACCEPTED");
   await expect(chip).toHaveCount(0);
  }else{
   await expect(pinned).toHaveCount(0);
   await expect(chip).toBeVisible();
  }
  // The choice is remembered for this show: no second pop-up after a reload.
  await page.reload();
  await expect(page.getByRole("heading",{name:"The Card"})).toBeVisible();
  await expect(prompt).toHaveCount(0);
  if(answer==="Not this week"){
   await chip.click();
   await expect(prompt).toBeVisible();
   await prompt.getByRole("button",{name:"Take the challenge"}).click();
   await expect(pinned).toContainText("CHALLENGE ACCEPTED");
  }
 });
