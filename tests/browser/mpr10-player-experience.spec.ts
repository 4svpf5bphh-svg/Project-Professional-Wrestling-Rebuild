import {mkdir} from "node:fs/promises";
import {join} from "node:path";
import {test,expect} from "@playwright/test";

const CAPTURES_DIR=process.env.PPW_MPR10_CAPTURES?"docs/development/mpr10/captures":"";

async function capture(page:import("@playwright/test").Page,filename:string){
 if(!CAPTURES_DIR)return;
 await mkdir(CAPTURES_DIR,{recursive:true});
 await page.screenshot({path:join(CAPTURES_DIR,filename),animations:"disabled"});
}

function baseSession(rightHandCharacter:"BRICK"|"SYBLE"="SYBLE"){
 const world={id:"mpr10-world",name:"Genesis",year:1,week:8,day:1,phase:"OPEN",revision:14,
  nextLockEpoch:Date.now()/1000+5000,serverEpoch:Date.now()/1000};
 const promotion={id:"promo-cwa",name:"Northstar Pro",tier:"INDEPENDENT",homeMarketName:"River Market",
  cash:5_200_000,debt:0,lastWeeklyNet:12000,runwayWeeks:99,financialDistress:"HEALTHY",
  rightHand:{character:rightHandCharacter,editorialOptIn:true,weekIndex:7,items:[]},
  upcomingShows:[],latestShows:[],attention:{unpreparedShow:false,pendingBackstage:false,
   expiringTalent:false,backstageUnreadCount:0,pendingContractOffers:false,plannedShows:1}};
 return {
  worldId:"mpr10-world",playerId:"owner-1",ownerName:"Test Promoter",csrfToken:"csrf-mpr10",
  overview:{world,membership:"ACTIVE",promotion,rightHandGuidance:{enabled:false}},availablePromotions:[]
 };
}

test("MPR10 C1 + D1: dynamic roster sort metrics across 320/390/430 and Syble contract trade-offs",async({page})=>{
 const rosterPeople=[
  {personId:"p-joe",name:"Samoa Joe",ringName:"Samoa Joe",division:"MEN",careerStage:"VETERAN",
   popularity:91,recognition:95,momentum:78,overness:89,inRingQuality:85,matchCraft:88,presentation:90,
   stamina:72,safety:86,fatigue:68,wear:55,morale:74,status:"ACTIVE",availability:"YOUR_ROSTER",
   interest:"UNAVAILABLE",pendingOffer:false,estimatedWeeklyValue:9500,roleExpectation:"MAIN_EVENT",
   family:"LIMITED_NON_EXCLUSIVE",weeklyGuarantee:2500,appearanceFee:8650,
   remainingDates:18,weeksRemaining:35,startsInWeeks:0,medicalWeeksRemaining:null},
  {personId:"p-zero",name:"Zero Wage Indie",ringName:"Zero Wage Indie",division:"MEN",careerStage:"PROSPECT",
   popularity:42,recognition:38,momentum:55,overness:41,inRingQuality:70,matchCraft:68,presentation:62,
   stamina:84,safety:88,fatigue:10,wear:8,morale:80,status:"ACTIVE",availability:"YOUR_ROSTER",
   interest:"UNAVAILABLE",pendingOffer:false,estimatedWeeklyValue:1200,roleExpectation:"MID_CARD",
   family:"LIMITED_NON_EXCLUSIVE",weeklyGuarantee:0,appearanceFee:0,
   remainingDates:12,weeksRemaining:19,startsInWeeks:0,medicalWeeksRemaining:null},
  {personId:"p-ex",name:"Exclusive Ace",ringName:"Exclusive Ace",division:"WOMEN",careerStage:"PRIME",
   popularity:84,recognition:82,momentum:80,overness:83,inRingQuality:87,matchCraft:85,presentation:86,
   stamina:85,safety:90,fatigue:22,wear:18,morale:85,status:"ACTIVE",availability:"YOUR_ROSTER",
   interest:"UNAVAILABLE",pendingOffer:false,estimatedWeeklyValue:7200,roleExpectation:"MAIN_EVENT",
   family:"EXCLUSIVE",weeklyGuarantee:11500,appearanceFee:0,
   remainingDates:null,weeksRemaining:45,startsInWeeks:0,medicalWeeksRemaining:null}
 ];
 const marketPeople=[
  {personId:"p-star",name:"Will Ospreay",ringName:"Will Ospreay",division:"MEN",careerStage:"PRIME",
   popularity:91,recognition:96,momentum:85,overness:92,inRingQuality:95,matchCraft:92,presentation:88,
   stamina:90,safety:85,fatigue:15,wear:20,morale:80,status:"ACTIVE",availability:"FREE_AGENT",
   interest:"INTERESTED",pendingOffer:false,estimatedWeeklyValue:10500,
   offerDateLimits:Array.from({length:52},(_,i)=>Math.min(40,i+1)),exclusiveTermLimit:52,
   exclusiveApproachWeek:null,family:null,weeklyGuarantee:null,appearanceFee:null,
   remainingDates:null,weeksRemaining:null,startsInWeeks:null,medicalWeeksRemaining:null}
 ];

 await page.route("**/api/session",r=>r.fulfill({json:baseSession("SYBLE")}));
 await page.route("**/api/card",r=>{
  const body=r.request().postDataJSON() as {method:string;filter?:{view?:string;sort?:string}};
  if(body.method==="wrestlerDirectory"){
   const isMarket=body.filter?.view==="MARKET";
   return r.fulfill({json:{
    worldName:"Genesis",promotionName:"Northstar Pro",year:1,week:8,currentWeekIndex:7,
    worldRevision:14,canEdit:true,view:isMarket?"MARKET":"ROSTER",offset:0,hasMore:false,
    totalCount:isMarket?1:3,people:isMarket?marketPeople:rosterPeople,
    offerBudget:{cash:5_200_000,weeklyIncome:95_857,weeklyOverhead:129_912,
     weeklyGuarantees:30_827,weeklyStaffPayroll:3_500,weeklyWageLimit:45_000,
     cashReserve:4_500_000,signedRosterExposure:920_000,hasTalentManager:true,
     talentManager:{staffId:"tm-1",name:"Claire Vance",insight:78,personality:"PATIENT"}}
   }});
  }
  return r.fulfill({json:{}});
 });

 for(const width of [320,390,430]){
  await page.setViewportSize({width,height:844});
  await page.goto("/#/home");
  await page.goto("/#/roster");
  await expect(page.locator(".ppw-v22-roster-card").first()).toBeVisible();
  // Sort by Fee high -> auto-switches to Contracts lens and replaces Wage/wk with Fee/appearance
  await page.getByRole("button",{name:"Sort wrestlers"}).click();
  await page.getByRole("dialog",{name:"Sort wrestlers"}).getByRole("button",{name:"Appearance fee: highest"}).click();
  const firstCard=page.locator(".ppw-v22-roster-card").first();
  await expect(firstCard).toContainText("Fee / appearance");
  await expect(firstCard).toContainText("$8,650");
  await expect(firstCard).toContainText("Weeks left");
  await expect(firstCard).toContainText("Dates left");
  const zeroCard=page.locator(".ppw-v22-roster-card").nth(1);
  await expect(zeroCard).toContainText("$0");
  const exCard=page.locator(".ppw-v22-roster-card").nth(2);
  await expect(exCard).toContainText("Unlimited");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  if(width===390)await capture(page,"mpr10-c1-roster-fee-sort-390.png");
  if(width===320)await capture(page,"mpr10-c1-roster-fee-sort-320.png");

  // Manual lens choice (Ability) is preserved while surfacing the active sorted metric
  await page.getByRole("button",{name:"Ability",exact:true}).click();
  await page.getByRole("button",{name:"Sort wrestlers"}).click();
  await page.getByRole("dialog",{name:"Sort wrestlers"}).getByRole("button",{name:"Wage: highest"}).click();
  await expect(page.getByRole("button",{name:"Ability",exact:true})).toHaveAttribute("aria-pressed","true");
  await expect(firstCard.locator('[data-sort-metric="true"]')).toContainText("Wage / wk");
 }

 // Check D1: Syble exclusive routine voice & explicit contract trade-offs on Market offer
 await page.setViewportSize({width:390,height:844});
 await page.goto("/#/market");
 const starCard=page.locator(".ppw-directory-card").first();
 await starCard.locator("summary").click();
 await starCard.getByRole("button",{name:"Make contract offer"}).click();
 const offer=page.locator(".ppw-directory-offer");
 await expect(offer).toContainText("SYBLE · OFFER BRIEF");
 await expect(offer).toContainText("Syble ·");
 await expect(offer).toContainText("Syble's read");
 await expect(offer).toContainText("Plausible usage (~60%");
 await expect(offer).toContainText("All-dates maximum (100%");
 await expect(offer).toContainText("Guaranteed term cost");
 await expect(offer).toContainText("Cash reserve impact");
 await expect(offer.getByRole("button",{name:"Apply Talent Manager terms"})).toBeVisible();
 await expect(offer.getByRole("button",{name:"Revise terms"})).toBeVisible();
 await expect(offer.getByText("Talent Manager · financial concerns")).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
 await capture(page,"mpr10-d1-syble-contract-tradeoffs-390.png");
});

test("MPR10 C2: Dossier Discuss rest opens contextual Backstage rest composer scrolled to bottom",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const restCalls:unknown[]=[];
 let restAgreed=false;
 await page.route("**/api/session",r=>r.fulfill({json:baseSession("BRICK")}));
 await page.route("**/api/card",r=>{
  const body=r.request().postDataJSON() as {method:string;personId?:string;weeks?:number};
  if(body.method==="wrestlerDirectory"){
   return r.fulfill({json:{
    worldName:"Genesis",promotionName:"Northstar Pro",year:1,week:8,currentWeekIndex:7,
    worldRevision:14,canEdit:true,view:"ROSTER",offset:0,hasMore:false,totalCount:1,
    people:[{personId:"p-joe",name:"Samoa Joe",ringName:"Samoa Joe",division:"MEN",careerStage:"VETERAN",
     popularity:91,recognition:95,momentum:78,overness:89,inRingQuality:85,matchCraft:88,presentation:90,
     stamina:72,safety:86,fatigue:72,wear:60,morale:70,status:"ACTIVE",availability:"YOUR_ROSTER",
     family:"LIMITED_NON_EXCLUSIVE",weeklyGuarantee:2500,appearanceFee:8650,
     remainingDates:18,weeksRemaining:35,startsInWeeks:0,medicalWeeksRemaining:null,roleExpectation:"MAIN_EVENT"}]
   }});
  }
  if(body.method==="wrestlerProfile"){
   return r.fulfill({json:{
    personId:"p-joe",name:"Samoa Joe",ringName:"Samoa Joe",division:"MEN",careerStage:"VETERAN",
    status:"ACTIVE",alignment:"HEEL",popularity:91,recognition:95,momentum:78,overness:89,
    inRingQuality:85,matchCraft:88,presentation:90,stamina:72,safety:86,fatigue:72,wear:60,morale:70,
    biologicalAge:45,careerExperience:92,developmentAptitude:55,
    merchandiseSales:42000,merchandiseAskingPremium:0.05,gimmickReception:82,
    persona:{ringName:"Samoa Joe",alignment:"HEEL",gimmickId:"SUBMISSION_MACHINE",
     signatureMove:"STJoe",finisherMove:"Coquina Clutch",style:"BRAWLER",revision:1,source:"ORIGINAL"},
    worldYear:1,worldWeek:8,currentWeekIndex:7,canEdit:true,
    backstageWork:{
     usage:{opportunities:4,meaningfulWeeks:4},standing:"MAIN_EVENT",workingTrust:72,
     restThrough:restAgreed?8:null
    },
    commitment:null,
    contracts:[{contractId:"c-joe",promotionId:"promo-cwa",promotion:"Northstar Pro",isYours:true,
     family:"LIMITED_NON_EXCLUSIVE",weeklyGuarantee:2500,appearanceFee:8650,
     remainingDates:18,dateEntitlement:40,expiresWeekIndex:42,weeksRemaining:35,
     role:"MAIN_EVENT",creativeControl:"CONSULTATION",status:"SIGNED"}],
    recentMatches:[],rivalries:[],programmes:[],titles:[],teams:[],stables:[],milestones:[],
    workingConnections:[],medicalHistory:[]
   }});
  }
  if(body.method==="backstageRest"){
   restCalls.push(body);restAgreed=true;
   return r.fulfill({json:{status:"APPLIED",revision:15,outcome:"AGREED",requestId:"req-rest-1",
    conversationId:"conv-joe",restThrough:7+Number(body.weeks??1),
    reply:"Appreciate you watching the miles, boss. I'll sit out the next week and come back sharper."}});
  }
  if(body.method==="markBackstageRead")return r.fulfill({json:{readCount:1}});
  if(body.method==="backstage"){
   return r.fulfill({json:{
    roster:[{personId:"p-joe",name:"Samoa Joe",isCurrent:true,status:"ACTIVE",
     careerStage:"VETERAN",fatigue:72,wear:60,morale:70,momentum:78,
     lastMessage:"Ready for the big show.",latestIncoming:null}],
    personId:body.personId==="p-joe"?"p-joe":null,
    personName:body.personId==="p-joe"?"Samoa Joe":null,
    worldYear:1,worldWeek:8,worldRevision:restAgreed?15:14,canEdit:true,
    persona:null,history:[],recentRequests:[],archetypes:[],documentedAlternates:[],nextPitchWeek:0,
    conversations:body.personId==="p-joe"?[
     ...Array.from({length:5},(_,i)=>({
      conversationId:"hist-"+i,kind:"PROMO_REQUEST",status:"FULFILLED",
      decision:"AGREE",createdWeekIndex:i,respondedWeekIndex:i,dueWeekIndex:i+1,settledWeekIndex:i+1,
      summary:"Historical check-in "+(i+1)+" on card direction.",
      wrestlerReply:"Understood, boss. Ready to roll."
     })),
     ...(restAgreed?[{
      conversationId:"conv-rest-1",kind:"REST_REQUEST",status:"PROMISED",
      decision:"AGREE_REST",createdWeekIndex:7,respondedWeekIndex:7,dueWeekIndex:8,settledWeekIndex:null,
      summary:"Manager proposed 1-week rest.",
      outcomeCode:"MANAGER_INITIATED_REST",
      wrestlerReply:"Appreciate you watching the miles, boss. I'll sit out the next week and come back sharper."
     }]:[])
    ]:[],
    memories:[],rightHand:baseSession("BRICK").overview.promotion.rightHand
   }});
  }
  return r.fulfill({json:{}});
 });

 await page.goto("/#/roster");
 await page.locator(".ppw-v22-roster-card").first().click();
 const restBtn=page.getByRole("button",{name:"Discuss rest"});
 await expect(restBtn).toBeVisible();
 await restBtn.click();
 await expect(page.getByRole("button",{name:"Agree 1-week rest"})).toBeVisible();
 await expect(page.getByRole("button",{name:"Agree 2-week rest"})).toBeVisible();
 await capture(page,"mpr10-c2-backstage-discuss-rest-390.png");
 await page.getByRole("button",{name:"Agree 1-week rest"}).click();
 await expect.poll(()=>restCalls.length).toBe(1);
 await expect(page.getByText(/Off your cards through/i)).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
});

test("MPR10 C3 + A2 + B3: two-tab News, Rival Promoter Dossier (Industry & Relations), and borderless milestone cinematic",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 let industryReads=0;
 await page.route("**/api/session",r=>r.fulfill({json:baseSession("BRICK")}));
 await page.route("**/api/card",r=>{
  const body=r.request().postDataJSON() as {method:string};
  if(body.method==="industry"){
   industryReads++;
   return r.fulfill({json:{
    worldName:"Genesis",year:1,week:8,worldRevision:14,phase:"OPEN",nextLockEpoch:Date.now()/1000+5000,
    kpBalance:120,ownPromotionId:"promo-cwa",ownPromotionName:"Northstar Pro",
    promotions:[
     {promotionId:"promotion-001",name:"WWE",tier:"GLOBAL",ownerName:"Vince McMahon",rank:1,
      mediaReach:89,homeMarket:"North District",managementMode:"AI",humanControlled:false,
      publicIdentity:"Star-driven wrestling",latestCompletedWeekIndex:6,
      recentAverageCrowd:83.4,recentShowCount:8,isYours:false},
     {promotionId:"promo-cwa",name:"Northstar Pro",tier:"INDEPENDENT",ownerName:"Test Promoter",rank:9,
      mediaReach:22,homeMarket:"River Market",managementMode:"HUMAN",humanControlled:true,
      publicIdentity:null,latestCompletedWeekIndex:6,recentAverageCrowd:74.2,recentShowCount:4,isYours:true}
    ],
    headlines:[],
    broadcasts:[{showId:"show-wwe-1",promotionId:"promotion-001",promotionName:"WWE",
     showName:"Monday Night Raw",bookingClass:"REGULAR",year:1,week:7,crowdResponse:85,
     showDay:1,humanManaged:false,publicResults:true,isYours:false},
     {showId:"private-draft",promotionId:"promotion-001",promotionName:"WWE",showName:"Private rehearsal",
      bookingClass:"REGULAR",year:1,week:7,crowdResponse:0,humanManaged:true,publicResults:false,isYours:false}]
   }});
  }
  if(body.method==="industryNews"){
   return r.fulfill({json:{
    year:1,week:8,latestEdition:{year:1,week:7},awards:[],stories:[
     {id:"match:show-wwe-1:main",year:1,week:7,desk:"OFFICIAL",certainty:"CONFIRMED",sourceKind:"MATCH",
      promotionId:"promotion-001",promotionName:"WWE",showId:"show-wwe-1",showName:"Monday Night Raw",
      title:"Bayley wins a 4.50-star bout at Monday Night Raw",
      summary:"Bayley vs Giulia delivered a 4.50-star match at Monday Night Raw. Giulia got two. Bayley kicked out. The referee counted three. A clean pinfall settled the contest. Bayley took the decision. The format was singles match."}
    ],promoters:[]
   }});
  }
  if(body.method==="talentSharing"){
   return r.fulfill({json:{
    revision:14,open:true,own:{id:"promo-cwa",name:"Northstar Pro"},
    partner:null,partners:[],pact:null,hasOtherHumanController:false
   }});
  }
  return r.fulfill({json:{}});
 });

 // 1. Official News / Dirt Sheets balanced 2-tab nav + varied deterministic fallback summary
 await page.goto("/#/news");
 const desks=page.getByRole("navigation",{name:"News desks"});
 await expect(desks.getByRole("button")).toHaveCount(2);
 await expect(desks.getByRole("button",{name:"Official News"})).toBeVisible();
 await expect(desks.getByRole("button",{name:"Dirt Sheets"})).toBeVisible();
 await expect(desks.getByRole("button",{name:"Make a media play"})).toHaveCount(0);
 // Varied fallback prose removes repetitive stock boilerplate
 await expect(page.locator(".ppw-news-story")).toContainText("Bayley");
 await expect(page.locator(".ppw-news-story")).not.toContainText("The referee counted three.");
 await expect(page.locator(".ppw-news-story")).not.toContainText("The format was singles match.");
 await capture(page,"mpr10-c3-news-two-tabs-390.png");

 // 2. Rival Promoter Dossier from Industry (zero extra queries!)
 await page.goto("/#/industry");
 const wweCard=page.locator(".ppw-industry-company").first();
 await expect(wweCard).toBeVisible();
 const readsAfterLoad=industryReads;
 await wweCard.locator("summary").click();
 await wweCard.getByRole("button",{name:"Promoter dossier"}).click();
 const dossier=page.getByRole("dialog",{name:/Vince McMahon · Promoter dossier/});
 await expect(dossier).toBeVisible();
 await expect(dossier).toContainText("on-screen leadership");
 await expect(dossier).not.toContainText("TKO Group Holdings");
 await expect(dossier).not.toContainText("Private rehearsal");
 await expect(dossier).toContainText("Commanding showman");
 await expect(dossier.locator(".ppw-promoter-portrait")).toHaveJSProperty("naturalWidth",480);
 await expect(dossier).toContainText("Monday Night Raw");
 expect(industryReads).toBe(readsAfterLoad);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
 await capture(page,"mpr10-a2-promoter-dossier-390.png");
 await dossier.getByRole("button",{name:"Close"}).click();
 await expect(dossier).toHaveCount(0);

 // 3. Rival Promoter Dossier from Promoter Relations -> Promoters tab
 await page.getByRole("button",{name:"Promoter Relations"}).click();
 const rel=page.getByRole("dialog",{name:"Promoter Relations"});
 await expect(rel).toBeVisible();
 await rel.getByRole("button",{name:"Promoters"}).click();
 await expect(rel).toContainText("Vince McMahon · WWE");
 await expect(rel.locator(".ppw-relations-promoter-row").filter({hasText:"Vince McMahon · WWE"}).locator("img"))
  .toHaveJSProperty("naturalWidth",480);
 await rel.getByRole("button",{name:"Dossier"}).click();
 await expect(page.getByRole("dialog",{name:/Vince McMahon · Promoter dossier/})).toBeVisible();
 await page.getByRole("dialog",{name:/Vince McMahon · Promoter dossier/}).getByRole("button",{name:"Close"}).click();
 await rel.getByRole("button",{name:"Close"}).click();

 // 4. Borderless milestone cinematic playback (five-star)
 await page.goto("/#/home");
 await page.getByRole("button",{name:"Promoter profile",exact:true}).click();
 await page.getByRole("dialog",{name:"Promoter profile"}).getByRole("button",{name:"Game Settings",exact:true}).click();
 const previewBtn=page.getByRole("button",{name:"Preview · The Five-Star Club",exact:true});
 await previewBtn.click();
 const cinema=page.getByRole("dialog",{name:"The Five-Star Club cinematic",exact:true});
 await expect(cinema).toBeVisible();
 const geom=await cinema.evaluate(el=>{
  const r=el.getBoundingClientRect();
  const s=getComputedStyle(el);
  const v=el.querySelector("video")!;
  const vs=getComputedStyle(v);
  return {x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),
   vw:innerWidth,vh:innerHeight,border:s.borderWidth,radius:s.borderRadius,bg:s.backgroundColor,
   objectFit:vs.objectFit,activeTag:document.activeElement?.tagName,
   skipFocused:document.activeElement===el.querySelector(".ppw-cinematic-skip")};
 });
 expect(geom.x).toBe(0);
 expect(geom.y).toBe(0);
 expect(geom.w).toBe(geom.vw);
 expect(geom.h).toBe(geom.vh);
 expect(geom.radius).toBe("0px");
 expect(geom.bg).toBe("rgb(0, 0, 0)");
 expect(geom.objectFit).toBe("contain");
 expect(geom.activeTag).toBe("DIALOG");
 expect(geom.skipFocused).toBe(false);
 await capture(page,"mpr10-b3-borderless-cinematic-390.png");
 await page.keyboard.press("Escape");
 await expect(cinema).toHaveCount(0);
 await expect(previewBtn).toBeFocused();
});
