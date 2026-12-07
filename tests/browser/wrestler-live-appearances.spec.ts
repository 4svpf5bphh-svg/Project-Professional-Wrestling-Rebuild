import {test,expect} from "@playwright/test";
test("iPhone dossier loads accurate in-person debut/return history only on demand",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const overview={world:{revision:4,name:"Genesis",year:2,week:4,phase:"OPEN",
   nextLockEpoch:Date.now()/1000+5000,serverEpoch:Date.now()/1000},
  membership:"ACTIVE",promotion:{id:"aew",name:"AEW",tier:"GLOBAL",
   cash:5000000,debt:0,lastWeeklyNet:null,financialDistress:"HEALTHY"}};
 const session={worldId:"genesis",playerId:"owner",csrfToken:"secret",overview,availablePromotions:[]};
 const directory={view:"ROSTER",year:2,week:4,worldRevision:4,canEdit:true,
  hasMore:false,currentWeekIndex:55,
  people:[{personId:"alice",name:"Alice",ringName:"Alice",division:"WOMEN",
   availability:"YOUR_ROSTER",family:"EXCLUSIVE",remainingDates:null,
   startsInWeeks:0,weeksRemaining:15,weeklyGuarantee:1000,appearanceFee:0,
   popularity:70,recognition:72,momentum:80,inRingQuality:89,matchCraft:83,
   presentation:88,morale:75,pendingOffer:false,roleExpectation:"MAIN_EVENT"},
  {personId:"cody",name:"Cody Rhodes",ringName:"Cody Rhodes",division:"MEN",
   availability:"YOUR_ROSTER",family:"EXCLUSIVE",remainingDates:null,
   startsInWeeks:0,weeksRemaining:15,weeklyGuarantee:1000,appearanceFee:0,
   popularity:91,recognition:94,momentum:80,inRingQuality:86,matchCraft:83,
   presentation:92,morale:75,pendingOffer:false,roleExpectation:"MAIN_EVENT"}]};
 const dossier={personId:"alice",name:"Alice",division:"WOMEN",status:"ACTIVE",
  careerStage:"REGULAR",popularity:70,recognition:72,momentum:80,morale:75,
  inRingQuality:89,matchCraft:83,presentation:88,stamina:70,safety:85,
  fatigue:0,wear:0,alignment:"FACE",canEdit:false,onYourRoster:true,
  sharedHuman:false,currentWeekIndex:55,worldRevision:4,
  persona:{personaName:"Alice",gimmickId:"AUTHENTIC",primaryStyle:"TECHNICAL",
   secondaryStyle:null,signatureMoves:[],finishingMoves:[]},
  contracts:[{promotionId:"aew",promotion:"AEW",isYours:true,
   family:"EXCLUSIVE",role:"MAIN_EVENT",remainingDates:null,
   startWeekIndex:52,expiresWeekIndex:70,weeklyGuarantee:1000,
   appearanceFee:0,creativeControl:"NONE"}],
  teams:[],stables:[],connections:[],history:[]};
 const career={personId:"alice",summary:{matches:3,wins:2,losses:1,singles:3,
  tag:0,ratedMatches:3,averageStars:3.25,bestStars:4.0,injuries:1},
  injuryHistory:[{showId:"show-2",matchId:"main",year:2,week:3,
   severity:"MODERATE",originalWeeksOut:4,promotion:"AEW",format:"TAG"}],
  currentChampionships:[
   {name:"Women's World Title",promotion:"AEW",holderType:"PERSON",
    teamName:null,startWeekIndex:49,defenses:4},
   {name:"World Tag Titles",promotion:"AEW",holderType:"TEAM",
    teamName:"The Outlaws",startWeekIndex:51,defenses:2}],
  recent:[{showId:"show-2",matchId:"main",showName:"Friday Night Fights",
   promotion:"AEW",year:2,week:3,format:"TAG",won:true,stars:4.5,
   minutes:21,finish:"CLEAN_PIN",injury:null,weeksOut:null,
   partners:["Kate"],opponents:["Bob","Duke"]},
   {showId:"legacy",matchId:"old",showName:"Older Event",
    promotion:"WWE",year:1,week:8,format:"SINGLES",won:false,stars:null,
    minutes:null,finish:"SUBMISSION",injury:null,weeksOut:null,
    partners:null,opponents:null}],singlesTitles:[],
  liveAppearances:[
   {promotionId:"aew",promotion:"AEW",status:"RETURN_ELIGIBLE",
    recordedShows:2,firstWeekIndex:0,lastWeekIndex:51,
    weeksSinceLast:4,historyComplete:true},
   {promotionId:"wwe",promotion:"WWE",status:"UNKNOWN",
    recordedShows:1,firstWeekIndex:20,lastWeekIndex:20,
    weeksSinceLast:35,historyComplete:false}]};
 const calls:string[]=[];
 await page.route("**/api/session",route=>route.fulfill({json:session}));
 await page.route("**/api/card",route=>{
  const req=route.request().postDataJSON() as {method:string};
  calls.push(req.method);
  const contractView={year:2,week:4,worldRevision:4,canEdit:true,
   currentWeekIndex:55,roster:[{personId:"alice",contractId:"deal-alice",
    name:"Alice",family:"EXCLUSIVE",remainingDates:null,weeksRemaining:15,
    expiresWeekIndex:70,weeklyGuarantee:1000,appearanceFee:0,
    roleExpectation:"MAIN_EVENT",creativeControl:"NONE",
    renewalArranged:false,pendingNegotiation:false,pendingRenewal:false,
    needsAttention:false,expiringSoon:false,reason:null,
    additionalDatesEligible:false,renewalEligible:false}],
   requests:[],renewals:[],offers:[],
   summary:{signed:1,expiringSoon:0,noDates:0,
    pendingNegotiations:0,pendingRenewals:0,pendingOffers:0,weeklyGuarantees:1000}};
  return route.fulfill({json:req.method==="wrestlerDirectory"?directory:
   req.method==="wrestlerProfile"?dossier:req.method==="wrestlerCareer"?career:
   req.method==="contracts"?contractView:{}});
 });
 await page.goto("/#/roster");
 const cards=page.locator(".ppw-directory-list .ppw-wrestler-card.ppw-wrestler-roster");
 await expect(cards).toHaveCount(2);
 for(const width of [390,320]){
  await page.setViewportSize({width,height:844});
  await expect(cards.first().locator(".ppw-wrestler-media-mark")).toHaveText("A");
  await expect(cards.first()).toHaveAttribute("data-portrait","unavailable");
  await expect(cards.last().locator(".ppw-wrestler-media")).toBeVisible();
  const layout=await cards.evaluateAll(nodes=>nodes.map(node=>{
   const card=node.getBoundingClientRect();
   const media=node.querySelector(".ppw-wrestler-media")!.getBoundingClientRect();
   return {cardLeft:card.left,mediaLeft:media.left,mediaWidth:media.width,mediaTop:media.top,
    width:card.width};
  }));
  for(const rect of layout){
   expect(rect.mediaLeft).toBeGreaterThanOrEqual(rect.cardLeft);
   expect(rect.mediaWidth).toBeGreaterThanOrEqual(50);
   expect(rect.mediaTop).toBeGreaterThan(0);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
 }
 await page.setViewportSize({width:390,height:844});
 const card=cards.first();
 await expect(card.locator(".ppw-wrestler-stats")).toHaveCount(0);
 await expect(card.locator(".ppw-wrestler-fans")).toBeVisible();
 const rosterFollowing=await card.locator(".ppw-wrestler-fans").textContent();
 await card.click();
 const dialog=page.getByRole("dialog",{name:"Wrestler dossier"});
 await expect(dialog).toBeVisible();
 await expect(dialog.locator(".ppw-wrestler-fans")).toHaveText(rosterFollowing??"");
 await expect(dialog.getByRole("heading",{name:"Your next move"})).toBeVisible();
 await expect(dialog.getByRole("button",{name:"Open show planner"})).toBeVisible();
 await expect(dialog.getByRole("button",{name:"Talk in Backstage"})).toBeVisible();
 await expect(dialog.getByText(/actual show week/)).toHaveCount(0);
 await expect(dialog.locator(".ppw-profile-attributes .ppw-profile-stat")).toHaveCount(12);
 await expect(dialog.getByText("Overness",{exact:true})).toBeVisible();
 await expect(dialog.locator(".ppw-profile-attributes summary")).toHaveCount(0);
 await expect(dialog.getByRole("button",{name:"Manage contract"}).first()).toBeVisible();
  // The compact Overview may fit without scrolling. The detail tabs must
  // remain reachable, and tall Career must own the iOS scroll viewport.
  for(const width of [320,390]){
   await page.setViewportSize({width,height:844});
   await dialog.getByRole("button",{name:"Career",exact:true}).click();
   const back=await dialog.getByRole("button",{name:"‹ Back"}).boundingBox();
   expect(back).not.toBeNull();
   expect(back!.y).toBeGreaterThan(54);
   const layout=await dialog.evaluate(node=>{
    const el=node as HTMLElement,box=el.getBoundingClientRect();
    const atStart=el.scrollTop;
    el.scrollTop=el.scrollHeight-el.clientHeight;
    const bottom=el.scrollTop;
    el.scrollTop=0;
    return {top:box.top,bottom:box.bottom,atStart,bottomScroll:bottom,
     clientHeight:el.clientHeight,scrollHeight:el.scrollHeight,
     parent:el.parentElement?.tagName};
   });
   expect(layout.parent).toBe("BODY");
   expect(layout.top).toBeGreaterThanOrEqual(-1);
   expect(layout.bottom).toBeLessThanOrEqual(845);
   expect(layout.atStart).toBe(0);
   expect(layout.scrollHeight).toBeGreaterThanOrEqual(layout.clientHeight);
   if(layout.scrollHeight>layout.clientHeight)
    expect(layout.bottomScroll).toBeGreaterThan(0);
  }
  await page.setViewportSize({width:390,height:844});
  await dialog.getByRole("button",{name:"Overview",exact:true}).click();
  await expect(dialog.locator(".ppw-profile-attributes")).toBeVisible();
  await expect(dialog.getByRole("heading",{name:"Character & repertoire"})).toHaveCount(0);
  await dialog.getByRole("button",{name:"Contract",exact:true}).click();
  await expect(dialog.getByRole("heading",{name:"Contract & availability"})).toBeVisible();
  const budget=dialog.locator(".ppw-profile-contract-budget");
  await expect(budget.getByText("Guaranteed wages remaining")).toBeVisible();
  await expect(budget.getByText("$16,000").first()).toBeVisible();
  await expect(budget.getByText("Optional appearance fees")).toBeVisible();
  await expect(budget.getByText("$0")).toBeVisible();
  await expect(budget.getByText("Potential remaining cost")).toBeVisible();
  await dialog.getByRole("button",{name:"Career",exact:true}).click();
 expect(calls.filter(x=>x==="wrestlerCareer")).toHaveLength(0);
 await dialog.locator("details.ppw-profile-career > summary").click();
 await expect(dialog.getByRole("heading",{name:"On-screen appearances"})).toBeVisible();
 await expect(dialog.getByText("Return available · 4 weeks since last appearance")).toBeVisible();
 await expect(dialog.getByText("Earlier on-screen history is incomplete")).toBeVisible();
 await expect(dialog.getByText(/Video packages and unused bookings do not/)).toBeVisible();
 await expect(dialog.getByText("First verified: Y1 W1 · Latest verified: Y1 W52")).toBeVisible();
 await expect(dialog.getByText("Chapters written in the ring")).toBeVisible();
 await expect(dialog.getByText("Reigning singles champion")).toBeVisible();
 await expect(dialog.getByText(/Women's World Title · AEW · Since Y1 W50 · 4 recorded defences/))
  .toBeVisible();
 await expect(dialog.getByRole("heading",{name:"Current championships"})).toBeVisible();
 await expect(dialog.getByText("Women's World Title",{exact:true})).toBeVisible();
 await expect(dialog.getByText(/Tag champions · The Outlaws/)).toBeVisible();
 await expect(dialog.getByRole("heading",{name:"Recorded match injuries"})).toBeVisible();
 await expect(dialog.getByText(/original estimate 4 weeks out/)).toBeVisible();
 await expect(dialog.getByText(/Original scheduled return · Y2 W7/))
  .toBeVisible();
 await expect(dialog.getByText("Tag partners: Kate  /  Opponents: Bob · Duke")).toBeVisible();
 await expect(dialog.getByText("Opponents not verified in older match records.")).toBeVisible();
 expect(calls.filter(x=>x==="wrestlerCareer")).toHaveLength(1);
 const before=calls.filter(x=>x==="wrestlerDirectory").length;
 await dialog.getByRole("button",{name:"‹ Back"}).click();
 await expect(dialog).toHaveCount(0);
 expect(calls.filter(x=>x==="wrestlerDirectory")).toHaveLength(before);
 // Management opens the selected contract, not a second list to search.
 await card.click();
 await expect(dialog.getByRole("heading",{name:"Your next move"})).toBeVisible();
 await dialog.getByRole("button",{name:"Manage contract"}).first().click();
 // The existing full-screen portal is relabelled for its current workspace.
 const contractDialog=page.getByRole("dialog",{name:"Contract Desk",exact:true});
 await expect(dialog).toHaveCount(0);
 await expect(contractDialog.getByRole("heading",{name:"Contract Desk",exact:true})).toBeVisible();
 const masthead=contractDialog.locator(".ppw-contract-header .ppw-legacy-art-surface");
 await expect(masthead).toBeVisible();
 // The desk swaps its initial portal contents when the contract read
 // completes. Measure the settled locator and still require real bounds.
 await expect.poll(async()=>(await masthead.boundingBox())?.height??Infinity).toBeLessThan(300);
 await expect(contractDialog.getByLabel("Search roster contracts")).toHaveValue("Alice");
 await expect(contractDialog.locator(".ppw-contract-card")).toHaveCount(1);
 await expect(contractDialog.locator(".ppw-contract-card")).toHaveAttribute("open","");
 expect(calls.filter(x=>x==="contracts")).toHaveLength(1);
 await contractDialog.getByRole("button",{name:"← Back",exact:true}).click();
 await expect(contractDialog).toHaveCount(0);
 await expect(dialog).toHaveCount(0);
 expect(calls.filter(x=>x==="wrestlerDirectory")).toHaveLength(before);
 // Planned show route closes the old iOS fixed overlay.
 await card.click();
 await dialog.getByRole("button",{name:"Open show planner"}).click();
 await expect(page).toHaveURL(/#\/planner$/);
 await expect(dialog).toHaveCount(0);
 // Opening Contracts from a named roster card focuses the selected person.
 await page.goto("/#/roster");
 const selectedRosterCard=page.locator(".ppw-directory-list .ppw-wrestler-card.ppw-wrestler-roster").first();
 await selectedRosterCard.click();
 const rosterDossier=page.getByRole("dialog",{name:"Wrestler dossier"});
 await rosterDossier.getByRole("button",{name:"Manage contract"}).first().click();
 await expect(page.getByLabel("Search roster contracts")).toHaveValue("Alice");
 await expect(page.locator(".ppw-contract-card")).toHaveCount(1);
 await expect(page.locator(".ppw-contract-card")).toHaveAttribute("open","");
});
