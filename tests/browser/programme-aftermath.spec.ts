import {test,expect} from "@playwright/test";

test("a certified payoff can seed a follow-up rivalry and return to its history",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const session={worldId:"world",playerId:"booker",csrfToken:"csrf",
  overview:{world:{revision:8,name:"Genesis",year:1,week:7,phase:"OPEN",
   nextLockEpoch:Date.now()/1000+5000,serverEpoch:Date.now()/1000},
   membership:"ACTIVE",promotion:{id:"cwa",name:"CWA",tier:"LOCAL",
    cash:1000000,debt:0}},availablePromotions:[]};
 const joe={kind:"PERSON",refId:"joe",name:"Samoa Joe"};
 const riddle={kind:"PERSON",refId:"riddle",name:"Matt Riddle"};
 const concluded={programmeId:"concluded",programmeFormat:"RIVALRY",status:"COMPLETED",
  heat:65,repetition:2,activityCount:4,matchCount:2,segmentCount:2,
  sideAWins:2,sideBWins:0,draws:0,championshipId:null,startedWeekIndex:2,endedWeekIndex:5,
  sideA:[joe],sideB:[riddle],recentActivity:[],plannedActivity:[],
  creativeIntent:null,eligibleCreativePeople:[],creativeAgreements:[],
  finale:{showId:"final-week",slotId:"main",kind:"MATCH",payoff:"DECISIVE_MATCH",
   plannedWeekIndex:5,resolvedWeekIndex:5,resolvedCrowdResponse:80,resolvedWinnerSide:"A"}};
 let created=false;
 await page.route("**/api/session",r=>r.fulfill({json:session}));
 await page.route("**/api/card",r=>{
  const input=r.request().postDataJSON() as {method:string};
  if(input.method==="programmes"){
   const active={...concluded,programmeId:"follow-up",followUpTo:"concluded",status:"ACTIVE",
    startedWeekIndex:6,endedWeekIndex:null,activityCount:0,matchCount:0,segmentCount:0,
    sideAWins:0,heat:null,finale:null};
   return r.fulfill({json:{year:1,week:7,worldRevision:created?9:8,canEdit:true,
    people:[joe,riddle],teams:[],championships:[],programmes:created?[active,concluded]:[concluded]}});
  }
  if(input.method==="startProgramme"){
   expect(input).toMatchObject({expectedRevision:8,followUpTo:"concluded",
    sideA:[{kind:"PERSON",refId:"joe"}],sideB:[{kind:"PERSON",refId:"riddle"}]});
   created=true;
   return r.fulfill({json:{status:"APPLIED",revision:9,result:{programmeId:"follow-up"}}});
  }
  throw Error("Unexpected authenticated action "+input.method);
 });
 await page.goto("/#/programmes");
 await page.getByRole("button",{name:"Completed",exact:true}).click();
 await page.getByRole("button",{name:/Samoa Joe vs Matt Riddle/}).click();
 const aftermath=page.locator(".ppw-programme-aftermath");
 await expect(aftermath).toContainText("Matt Riddle could take time away");
 if(process.env.PPW_MPR14_EVIDENCE)
  await page.screenshot({path:process.env.PPW_MPR14_EVIDENCE+"/payoff-aftermath.png",animations:"disabled"});
 await aftermath.getByRole("button",{name:"Start a follow-up rivalry"}).click();
 const draft=page.locator(".ppw-programme-create-fold");
 await expect(draft.getByText("Follows Samoa Joe vs Matt Riddle")).toBeVisible();
 await expect(draft.getByRole("button",{name:/Side A participant 1.*Samoa Joe/})).toBeVisible();
 await expect(draft.getByRole("button",{name:/Side B participant 1.*Matt Riddle/})).toBeVisible();
 await draft.getByRole("button",{name:"Start rivalry",exact:true}).click();
 await expect(page.getByText("New rivalry started")).toBeVisible();
 await page.getByRole("button",{name:"View previous rivalry"}).click();
 await expect(aftermath).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
});
