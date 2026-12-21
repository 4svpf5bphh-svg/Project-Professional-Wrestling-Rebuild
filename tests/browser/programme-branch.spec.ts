import {test,expect} from "@playwright/test";
import {readProgrammeBlueprintProgress} from "../../src/domain/programme-blueprint-progress.js";
import {storyBlueprint} from "../../src/domain/story-blueprints.js";

test("a certified Build beat unlocks a new Blueprint and keeps the rivalry history",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const session={worldId:"world",playerId:"booker",csrfToken:"csrf",
  overview:{world:{revision:8,name:"Genesis",year:1,week:7,phase:"OPEN",
   nextLockEpoch:Date.now()/1000+5000,serverEpoch:Date.now()/1000},
   membership:"ACTIVE",promotion:{id:"cwa",name:"CWA",tier:"LOCAL",
    cash:1000000,debt:0}},availablePromotions:[]};
 let creativeIntent={blueprintId:"BETRAYAL",motivation:"Doubts an ally",
  audienceGoal:"Suspicion",destination:"A decisive match"};
 let revision=8;
 await page.route("**/api/session",r=>r.fulfill({json:session}));
 await page.route("**/api/card",r=>{
  const input=r.request().postDataJSON() as {method:string;creativeIntent?:typeof creativeIntent};
  if(input.method==="saveProgrammeCreativeIntent"){
   expect(input.creativeIntent?.blueprintId).toBe("VENDETTA");
   creativeIntent=input.creativeIntent!;
   revision++;
   return r.fulfill({json:{status:"APPLIED",revision}});
  }
  if(input.method!=="programmes")throw Error("Unexpected action "+input.method);
  const branched=creativeIntent.blueprintId==="VENDETTA";
  const rivalry={programmeId:"allies",programmeFormat:"RIVALRY",status:"ACTIVE",
   heat:65,repetition:2,activityCount:2,matchCount:1,segmentCount:1,
   sideAWins:1,sideBWins:0,draws:0,championshipId:null,startedWeekIndex:2,endedWeekIndex:null,
   sideA:[{kind:"PERSON",refId:"joe",name:"Samoa Joe"}],
   sideB:[{kind:"PERSON",refId:"riddle",name:"Matt Riddle"}],
   recentActivity:[{showId:"last-show",slotId:"rescue",kind:"SEGMENT",segmentKind:"RESCUE",
    weekIndex:5,crowdResponse:78,winnerSide:null}],
   plannedActivity:[],eligibleCreativePeople:[],creativeAgreements:[],creativeIntent,
   blueprintProgress:readProgrammeBlueprintProgress(storyBlueprint(creativeIntent.blueprintId)!,
    branched?[]:[{beatId:"hint",weekIndex:4,crowdResponse:70},
     {beatId:"trust",weekIndex:5,crowdResponse:78}],[]),
   ...(branched?{blueprintChanges:[{fromBlueprintId:"BETRAYAL",toBlueprintId:"VENDETTA",weekIndex:6}]}:{})};
  return r.fulfill({json:{year:1,week:7,worldRevision:revision,canEdit:true,
   people:[],teams:[],championships:[],programmes:[rivalry]}});
 });
 await page.goto("/#/programmes");
 await page.getByText("Edit story direction",{exact:true}).click();
 await page.getByText("Branch this rivalry",{exact:true}).click();
 await page.getByRole("button",{name:"Personal Vendetta",exact:true}).click();
 await page.getByRole("button",{name:"Save story direction"}).click();
 await expect(page.locator(".ppw-story-current-blueprint").first()).toHaveText("Personal Vendetta");
 await page.getByRole("button",{name:"History",exact:true}).click();
 await expect(page.locator(".ppw-programme-branch-history"))
  .toContainText("Impending Betrayal → Personal Vendetta");
 await expect(page.getByText(/65\/100/).first()).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
});
