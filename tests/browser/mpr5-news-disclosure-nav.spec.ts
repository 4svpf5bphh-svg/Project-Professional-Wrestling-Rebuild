import {test,expect} from "@playwright/test";
import {mockSignedSession} from "../fixtures/browser-session.js";

const baseOverview=(overrides?:{
 year?:number;week?:number;phase?:string;
 titleWeek?:number;injuryWeek?:number;
})=>{
 const year=overrides?.year??2;
 const week=overrides?.week??7;
 const publishedWeek=overrides?.titleWeek??6;
 return {
  world:{revision:4,name:"PPW",year,week,phase:overrides?.phase??"OPEN",
   nextLockEpoch:Date.now()/1000+6000,serverEpoch:Date.now()/1000},
  membership:"ACTIVE",
  promotion:{
   id:"human",name:"Crown Wrestling",tier:"REGIONAL",
   cash:1000000,debt:0,lastWeeklyNet:12000,financialDistress:"HEALTHY",
   latestShow:{year,week:publishedWeek,showName:"Crown Weekly",crowdResponse:84},
   latestShows:[{showId:"own-s1",year,week:publishedWeek,showName:"Crown Weekly",crowdResponse:84,bookingClass:"REGULAR"}],
   attention:{
    unpreparedShow:false,pendingBackstage:false,expiringTalent:false,
    pendingContractOffers:false,plannedShows:1,
    titleNews:[{id:"t-1",championshipId:"c-1",titleName:"Crown World Title",
     winnerName:"Maya Storm",holderType:"PERSON",personId:"w-maya",year,week:publishedWeek}],
    injuryNews:[{id:"inj-1",personId:"w-hank",name:"Hank Walker",severity:"MINOR",
     originalWeeksOut:2,year,week:overrides?.injuryWeek??publishedWeek}],
    medicalClearances:[],
    worldStories:[{eventId:"ev-1",kind:"CAREER_BREAKTHROUGH",year,week:publishedWeek,
     personId:"w-hank",personName:"Hank Walker",promotionName:"Metro Pro",toTier:null}],
   },
  },
 };
};

test("MPR5 Section B: Official News elevates Malenko & Hank Walker over routine strong matches and aligns Dirt Sheets",async({page},testInfo)=>{
 const overview=baseOverview();
 const session={worldId:"world-news-b",playerId:"owner-a",csrfToken:"tok-b",overview,availablePromotions:[]};
 await page.setViewportSize({width:390,height:844});
 await page.addInitScript(({worldId,playerId})=>{
  localStorage.setItem("ppw-ringside:v1:"+JSON.stringify([worldId,playerId,"own-s1"]),
   JSON.stringify({revealed:2,full:true}));
 },session);
 await mockSignedSession(page,session);

 let includeMalenko=true;
 let quietMode=false;
 await page.route("**/api/card",route=>{
  const method=String(route.request().postDataJSON().method);
  if(method==="industry")return route.fulfill({json:{
   worldName:"PPW",year:2,week:7,worldRevision:4,phase:"OPEN",nextLockEpoch:Date.now()/1000+6000,
   ownPromotionId:"human",ownPromotionName:"Crown Wrestling",
   promotions:[],broadcasts:[],
   headlines:quietMode?[]:[
    ...(includeMalenko?[{id:"leg-1",kind:"LEGEND_ARRIVED",year:2,week:6,
     personId:"w-malenko",personName:"Dean Malenko",careerStage:null,fromStage:null,
     promotionName:null,legendId:"dean-malenko",legendTier:"LEGEND"}]:[]),
    {id:"brk-1",kind:"CAREER_BREAKTHROUGH",year:2,week:6,
     personId:"w-hank",personName:"Hank Walker",careerStage:null,fromStage:null,
     promotionName:"Metro Pro"},
   ],
  }});
  if(method==="industryNews")return route.fulfill({json:{
   awards:[],annualAwards:[],voices:[],
   stories:quietMode?[
    {year:2,week:6,id:"angle:s9:a1",desk:"OFFICIAL",certainty:"CONFIRMED",
     promotionId:"ai-1",promotionName:"Metro Pro",showId:"s9",
     title:"Rivals trade words in the ring",summary:"An ordinary quiet-week segment.",sourceKind:"ANGLE"},
   ]:[
    {year:2,week:6,id:"match:s1:m1",desk:"OFFICIAL",certainty:"CONFIRMED",
     promotionId:"ai-1",promotionName:"Metro Pro",showId:"s1",
     title:"Alpha vs Beta steals the show",summary:"The pair delivered a 4.75-star match.",sourceKind:"MATCH"},
    {year:2,week:6,id:"match:s2:m2",desk:"OFFICIAL",certainty:"CONFIRMED",
     promotionId:"ai-2",promotionName:"Pacific Pro",showId:"s2",
     title:"Gamma vs Delta impresses the crowd",summary:"The pair delivered a 4.65-star match.",sourceKind:"MATCH"},
    {year:2,week:6,id:"breakthrough:w-hank",desk:"OFFICIAL",certainty:"CONFIRMED",
     promotionId:"ai-1",promotionName:"Metro Pro",showId:"s1",
     title:"Hank Walker breaks through at Metro Night",
     summary:"Hank Walker delivered a verified career breakthrough.",sourceKind:"EVENT"},
    {year:2,week:6,id:"dirt-long-1",desk:"DIRT",certainty:"SPECULATION",
     promotionId:"ai-2",promotionName:"World Championship International Federation",showId:"s2",
     title:"Are major international champions quietly exploring an unprecedented multi-promotion alliance ahead of summer?",
     summary:"Backstage whispers are circulating with zero confirmation from either front office.",sourceKind:"EVENT"},
    {year:2,week:6,id:"wild:s2",desk:"DIRT",certainty:"SPECULATION",
     promotionId:"ai-1",promotionName:"Metro Pro",showId:"s1",
     title:"Did a masked mysterious challenger arrive in a helicopter before doors opened?",
     summary:"Conflicting locker-room gossip with no verified proof.",sourceKind:"EVENT"},
   ],
  }});
  return route.fulfill({json:method==="overview"?overview:{}});
 });

 // 1. Manager who has seen Malenko reveal sees Malenko #1, Hank Walker #2, ahead of 4.75★ matches, with zero duplicate Hank Walker
 await page.goto("/#/news");
 const stories=page.locator(".ppw-news-official .ppw-news-story");
 await expect(stories.first()).toContainText("Dean Malenko");
 await expect(stories.first()).toHaveClass(/ppw-news-lead/);
 await expect(stories.nth(1)).toContainText("Hank Walker breaks through");
 const allTitles=await stories.locator(".ppw-news-story-title").allTextContents();
 const walkerCount=allTitles.filter(t=>t.includes("Hank Walker")).length;
 expect(walkerCount).toBe(1);
 const walkerIdx=allTitles.findIndex(t=>t.includes("Hank Walker"));
 const crossPromoMatchIdx=allTitles.findIndex(t=>t.includes("Gamma vs Delta"));
 expect(walkerIdx).toBeGreaterThan(0);
 expect(crossPromoMatchIdx).toBeGreaterThan(walkerIdx);
 await expect(page.locator(".ppw-news-official .ppw-news-brief")).toContainText("Alpha vs Beta");
 await page.screenshot({path:testInfo.outputPath("mpr5-official-news-390.png"),fullPage:true});

 // 2. Dirt Sheets alignment & spacing at 320, 390, 430px
 await page.getByRole("button",{name:"Dirt Sheets"}).click();
 await expect(page.locator(".ppw-news-dirt .ppw-news-story")).toHaveCount(2);
 await expect(page.locator(".ppw-news-dirt")).toContainText("Unconfirmed report");
 await expect(page.locator(".ppw-news-dirt")).toContainText("Unconfirmed gossip");

 for(const width of [320,390,430]){
  await page.setViewportSize({width,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  const metrics=await page.locator(".ppw-news-dirt .ppw-news-story").first().evaluate(card=>{
   const desk=card.querySelector<HTMLElement>(".ppw-news-desk")!.getBoundingClientRect();
   const badge=card.querySelector<HTMLElement>(".ppw-v22-rumour")!.getBoundingClientRect();
   const title=card.querySelector<HTMLElement>(".ppw-news-story-title")!.getBoundingClientRect();
   const outlet=card.querySelector<HTMLElement>(".ppw-dirt-outlet")!;
   const byline=card.querySelector<HTMLElement>(".ppw-dirt-byline")!;
   const outletRect=outlet.getBoundingClientRect();
   const bylineRect=byline.getBoundingClientRect();
   return {
    deskToBadgeGap:badge.top-desk.bottom,
    badgeToTitleGap:title.top-badge.bottom,
    outletPaddingBottom:parseFloat(getComputedStyle(outlet).paddingBottom),
    baselineDiff:Math.abs(outletRect.bottom-bylineRect.bottom),
    sameLine:Math.abs(outletRect.top-bylineRect.top)<12,
   };
  });
  expect(metrics.deskToBadgeGap).toBeGreaterThanOrEqual(3);
  expect(metrics.badgeToTitleGap).toBeGreaterThanOrEqual(4);
  expect(metrics.outletPaddingBottom).toBe(0);
  if(metrics.sameLine)expect(metrics.baselineDiff).toBeLessThanOrEqual(2.5);
  if(width===320||width===390)
   await page.screenshot({path:testInfo.outputPath(`mpr5-dirt-sheets-${width}.png`),fullPage:true});
 }

 // 3. Second manager who hasn't seen Malenko reveal sees Hank Walker #1 and never sees Malenko
 includeMalenko=false;
 await page.setViewportSize({width:390,height:844});
 await page.goto("/#/news");
 await page.reload();
 await expect(page.locator(".ppw-news-official .ppw-news-story").first()).toContainText("Hank Walker breaks through");
 await expect(page.locator(".ppw-news-official")).not.toContainText("Dean Malenko");

 // 4. Quiet week renders cleanly without crashes
 quietMode=true;
 await page.reload();
 await expect(page.locator(".ppw-news-official .ppw-news-story")).toHaveCount(1);
 await expect(page.locator(".ppw-news-official")).toContainText("Rivals trade words in the ring");
});

test("MPR5 Section C1: Reveal post-show updates persists by world, player and published week without unlocking other scopes or failing when storage throws",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 let currentOverview=baseOverview({year:2,week:7,titleWeek:6});
 let currentSession={worldId:"world-c",playerId:"player-a",csrfToken:"tok-c",overview:currentOverview,availablePromotions:[]};
 const calls:string[]=[];

 await page.route("**/api/session",route=>route.fulfill({json:{authenticated:true,
  user:{id:currentSession.playerId,email:"a@ppw.test",name:"Manager"},
  worlds:[{worldId:currentSession.worldId,name:"PPW",year:currentOverview.world.year,week:currentOverview.world.week}],
  activeWorldId:currentSession.worldId,
  ...currentSession,overview:currentOverview}}));
 await page.route("**/api/card",route=>{
  const method=String(route.request().postDataJSON().method);
  calls.push(method);
  if(method==="overview")return route.fulfill({json:currentOverview});
  if(method==="industry")return route.fulfill({json:{
   worldName:"PPW",year:currentOverview.world.year,week:currentOverview.world.week,worldRevision:4,phase:"OPEN",
   nextLockEpoch:Date.now()/1000+6000,ownPromotionId:"human",ownPromotionName:"Crown Wrestling",
   promotions:[],headlines:[],broadcasts:[]}});
  if(method==="industryNews")return route.fulfill({json:{awards:[],annualAwards:[],voices:[],stories:[]}});
  return route.fulfill({json:{}});
 });

 // Sealed initially on Home
 await page.goto("/#/home");
 await page.locator("details.ppw-home-updates > summary").click();
 const details=page.locator("details.ppw-home-show-updates");
 await expect(details).toBeVisible();
 expect(await details.evaluate(el=>(el as HTMLDetailsElement).open)).toBe(false);

 // Reveal -> zero extra DB/RPC calls
 const beforeCalls=calls.length;
 await details.locator("summary").click();
 expect(await details.evaluate(el=>(el as HTMLDetailsElement).open)).toBe(true);
 await expect(details).toContainText("Maya Storm won Crown World Title");
 expect(calls.length).toBe(beforeCalls);

 // Navigate away and return -> still open
 await page.goto("/#/news");
 await expect(page.locator(".ppw-news-official")).toBeVisible();
 await page.goto("/#/home");
 expect(await page.locator("details.ppw-home-show-updates").evaluate(el=>(el as HTMLDetailsElement).open)).toBe(true);

 // Notifications shares the same scoped reveal -> already revealed
 await page.goto("/#/notifications");
 await expect(page.locator(".ct-post-show-update")).toHaveCount(3);
 await expect(page.getByRole("button",{name:"Reveal post-show updates"})).toHaveCount(0);

 // Reload -> persists on Notifications and Home
 await page.reload();
 await expect(page.locator(".ct-post-show-update")).toHaveCount(3);
 await page.goto("/#/home");
 expect(await page.locator("details.ppw-home-show-updates").evaluate(el=>(el as HTMLDetailsElement).open)).toBe(true);

 // Different player in same world -> sealed
 currentSession={...currentSession,playerId:"player-b"};
 await page.reload();
 expect(await page.locator("details.ppw-home-show-updates").evaluate(el=>(el as HTMLDetailsElement).open)).toBe(false);

 // Different world for same player -> sealed
 currentSession={...currentSession,worldId:"world-other",playerId:"player-a"};
 await page.reload();
 expect(await page.locator("details.ppw-home-show-updates").evaluate(el=>(el as HTMLDetailsElement).open)).toBe(false);

 // Next published week in original scope -> sealed
 currentOverview=baseOverview({year:2,week:8,titleWeek:7});
 currentSession={...currentSession,worldId:"world-c",playerId:"player-a",overview:currentOverview};
 await page.reload();
 expect(await page.locator("details.ppw-home-show-updates").evaluate(el=>(el as HTMLDetailsElement).open)).toBe(false);

 // Future / unpublished spoiler item (week 9 while world is week 7) -> stays sealed even though week 7 was revealed
 currentOverview=baseOverview({year:2,week:7,titleWeek:9,injuryWeek:9});
 currentSession={...currentSession,worldId:"world-c",playerId:"player-a",overview:currentOverview};
 await page.reload();
 expect(await page.locator("details.ppw-home-show-updates").evaluate(el=>(el as HTMLDetailsElement).open)).toBe(false);

 // Unavailable storage (throws) degrades cleanly in-tab with zero page errors
 const pageErrors:string[]=[];
 page.on("pageerror",err=>pageErrors.push(err.message));
 await page.addInitScript(()=>{
  Storage.prototype.getItem=()=>{throw new Error("QuotaDenied");};
  Storage.prototype.setItem=()=>{throw new Error("QuotaDenied");};
  Storage.prototype.removeItem=()=>{throw new Error("QuotaDenied");};
 });
 currentOverview=baseOverview({year:2,week:7,titleWeek:6});
 currentSession={...currentSession,worldId:"world-c",playerId:"player-a",overview:currentOverview};
 await page.reload();
 await page.locator("details.ppw-home-updates > summary").click();
 const restricted=page.locator("details.ppw-home-show-updates");
 expect(await restricted.evaluate(el=>(el as HTMLDetailsElement).open)).toBe(false);
 await restricted.locator("summary").click();
 expect(await restricted.evaluate(el=>(el as HTMLDetailsElement).open)).toBe(true);
 // Same-tab route switch keeps in-tab fallback open
 await page.goto("/#/notifications");
 await expect(page.locator(".ct-post-show-update")).toHaveCount(3);
 expect(pageErrors).toEqual([]);
});

test("MPR5 Section C2: Back to top works across long views, hides on short/empty views, respects reduced motion and clears floating dock",async({page},testInfo)=>{
 const overview=baseOverview();
 const session={worldId:"world-nav",playerId:"owner-a",csrfToken:"tok-nav",overview,availablePromotions:[]};
 await page.emulateMedia({reducedMotion:"reduce"});
 await page.setViewportSize({width:390,height:844});
 await mockSignedSession(page,session);

 const manyPeople=Array.from({length:12},(_,i)=>({
  personId:`p-${i}`,name:`Wrestler ${i+1}`,ringName:`Wrestler ${i+1}`,
  division:"MEN",alignment:"FACE",careerStage:"PRIME",status:"ACTIVE",
  popularity:72,recognition:70,momentum:68,overness:74,
  inRingQuality:78,matchCraft:76,presentation:74,
  availability:"FREE_AGENT",interest:"OPEN",remainingDates:20,
  contractFamily:"LIMITED_NON_EXCLUSIVE",estimatedWeeklyValue:15000,
  offerDateLimits:[1,2,3,4],pendingOffer:false,medicalWeeksRemaining:null,
 }));
 const manyLegends=Array.from({length:8},(_,i)=>({
  id:`leg-${i}`,tier:i<2?"IMMORTAL":i<4?"ICON":i<6?"LEGEND":"CULT",
  unlocked:i<2,collected:false,revealSeen:true,visibility:"KNOWN",
  name:i<2?`Legend ${i+1}`:null,clue:`World milestone ${i+1}`,
  achievement:i<2?"Verified achievement":null,year:i<2?1:null,week:i<2?5:null,
  price:100,collectibleReady:false,cardAsset:null,personIds:[],managerOnly:false,
 }));
 const manyMoments=Array.from({length:8},(_,i)=>({
  id:`mom-${i}`,kind:"TITLE",year:2,week:6-Math.min(i,5),
  promotionName:"Crown Wrestling",showId:`s-${i}`,
  title:`Historic moment ${i+1}`,description:`Verified landmark moment ${i+1}.`,
 }));
 const manyNews=Array.from({length:8},(_,i)=>({
  year:2,week:6,id:`event:m-${i}`,desk:"OFFICIAL",certainty:"CONFIRMED",
  promotionId:`p-${i}`,promotionName:`Promo ${i+1}`,showId:`s-${i}`,
  title:`Headline ${i+1} from around the wrestling World`,
  summary:`Detailed certified recap of event ${i+1} for mobile scrolling verification.`,sourceKind:"EVENT",
 }));
 const manyRosterBackstage=Array.from({length:8},(_,i)=>({
  personId:`p-${i}`,name:`Wrestler ${i+1}`,isCurrent:true,managerOnly:false,status:"ACTIVE",
  latestIncoming:{conversationId:`conv-${i}`,kind:"BOOKING",status:"PENDING",
   created_week_index:5,read_week_index:null,archived:false,subject:`Check-in ${i+1}`},
  lastMessage:null,
 }));

 await page.route("**/api/card",route=>{
  const body=route.request().postDataJSON();
  const method=String(body.method);
  if(method==="overview")return route.fulfill({json:overview});
  if(method==="industry")return route.fulfill({json:{
   worldName:"PPW",year:2,week:7,worldRevision:4,phase:"OPEN",nextLockEpoch:Date.now()/1000+6000,
   ownPromotionId:"human",ownPromotionName:"Crown Wrestling",
   promotions:Array.from({length:6},(_,i)=>({
    promotionId:`pr-${i}`,name:`Promotion ${i+1}`,tier:"REGIONAL",rank:i+1,
    isYours:i===0,ownerName:`Owner ${i+1}`,mediaReach:50000-i*2000,
    recentShowCount:4,recentAverageCrowd:80-i,publicIdentity:"Traditional",
   })),
   headlines:[],broadcasts:[],
  }});
  if(method==="industryNews")return route.fulfill({json:{awards:[],annualAwards:[],voices:[],stories:manyNews}});
  if(method==="legendsVault")return route.fulfill({json:{balance:120,curated:8,entries:manyLegends}});
  if(method==="worldHeritage")return route.fulfill({json:{honours:[],hall:[],moments:manyMoments,moreMoments:false}});
  if(method==="promotionRecordBook")return route.fulfill({json:{leaders:manyPeople.slice(0,8).map((p,i)=>({
   personId:p.personId,name:p.name,wins:10-i,matches:12,averageStars:4.2-i*0.1}))}});
  if(method==="wrestlerDirectory"){
   const search=String(body.filter?.search??"");
   const people=search==="EMPTY_QUERY"?[]:manyPeople;
   return route.fulfill({json:{year:2,week:7,currentWeekIndex:58,worldRevision:4,canEdit:true,
    hasMore:false,people,offerBudget:{availableWeekly:200000,cash:1000000,talentManager:null}}});
  }
  if(method==="wrestlerProfile")return route.fulfill({json:{
   personId:"p-0",name:"Wrestler 1",division:"MEN",alignment:"FACE",careerStage:"PRIME",status:"ACTIVE",
   onYourRoster:true,canEdit:true,canBookThisWeek:true,currentWeekIndex:58,managerOnly:false,managerSkill:null,
   overness:82,popularity:84,recognition:80,momentum:78,inRingQuality:85,matchCraft:82,presentation:80,
   stamina:80,safety:85,morale:75,fatigue:20,wear:10,medicalWeeksRemaining:null,medicalSeverity:null,
   championships:["Crown World Title"],
   persona:{personaName:"Wrestler 1",gimmickId:"TECHNICIAN",primaryStyle:"TECHNICAL",secondaryStyle:null,
    signatureMoves:[],finishingMoves:[]},
   contracts:[{contractId:"c-1",promotion:"Crown Wrestling",isYours:true,remainingDates:20,expiresWeekIndex:80,appearanceFee:5000}],
   history:[],traits:[],relationships:[],recentAchievement:null,activeProgrammes:[],commitment:null,motivation:null,
  }});
  if(method==="backstage")return route.fulfill({json:{
   worldYear:2,worldWeek:7,worldRevision:4,canEdit:true,
   personId:body.personId??null,personName:"Wrestler 1",
   roster:manyRosterBackstage.map(r=>({...r,latestIncoming:{...r.latestIncoming,kind:"TITLE_AMBITION",read_week_index:5}})),
   staffContacts:[],worldMessages:[],
   persona:{personaName:"Wrestler 1",gimmickId:"TECHNICIAN",primaryStyle:"TECHNICAL",secondaryStyle:null,signatureMoves:[],finishingMoves:[]},
   conversations:Array.from({length:5},(_,i)=>({
    conversationId:`conv-${i}`,kind:"TITLE_AMBITION",status:"ANSWERED",decision:"TALK",
    createdWeekIndex:52+i,respondedWeekIndex:52+i,settledWeekIndex:53+i,followThroughWeekIndex:null,
    dueWeekIndex:null,promiseAvailableThrough:null,titlePromiseAvailable:false,
    partnerAvailable:true,assessmentReason:null,trustDelta:0,relatedPersonId:null,
    managementContext:null,bookingFocus:null,observedMatchShows:3,averageCrowd:80,
   })),
   recentRequests:[],history:[],documentedAlternates:[],nextPitchWeek:0,
  }});
  return route.fulfill({json:{}});
 });

 async function assertBackToTopWorks(label:string,capture?:string){
  const btn=page.locator("button.ppw-back-to-top:visible").last();
  await expect(btn,`${label}: Back to top button visible`).toBeVisible();
  await btn.scrollIntoViewIfNeeded();
  if(label==="Backstage Inbox"||label==="Backstage People"){
   // Unlike the conversation thread, these views retain the floating dock.
   const padding=await page.evaluate(()=>parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom));
   expect(padding,label+": reserves the full dock on focus/scrollIntoView").toBeGreaterThanOrEqual(94);
  }
  await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
  const layout=await btn.evaluate(node=>{
   const b=node.getBoundingClientRect();
   const dock=document.querySelector<HTMLElement>(".ppw-bottom-navigation")?.getBoundingClientRect()??null;
   return {
    btnBottom:b.bottom,btnLeft:b.left,btnRight:b.right,btnHeight:b.height,
    dockTop:dock&&dock.height>0?dock.top:null,
    overflow:document.documentElement.scrollWidth-innerWidth,
   };
  });
  expect(layout.overflow,`${label}: no horizontal overflow`).toBeLessThanOrEqual(1);
  expect(layout.btnHeight,`${label}: 44px touch target`).toBeGreaterThanOrEqual(44);
  if(layout.dockTop!==null)
   expect(layout.btnBottom,`${label}: clears floating dock`).toBeLessThanOrEqual(layout.dockTop+2);
  if(capture)await page.screenshot({path:testInfo.outputPath(capture)});
  // Keyboard activation returns to top cleanly
  await btn.focus();
  await page.keyboard.press("Enter");
  await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBeLessThanOrEqual(80);
 }

 // 1. News (Official)
 await page.goto("/#/news");
 await assertBackToTopWorks("News","mpr5-back-to-top-news-390.png");

 // 2. Legends Vault (and hides when filtered to 0 results)
 await page.goto("/#/industry/legends");
 await assertBackToTopWorks("Legends Vault");
 await page.getByLabel("Search Legends").fill("no-match-xyz");
 await expect(page.locator("button.ppw-back-to-top:visible")).toHaveCount(0);

 // 3. Almanac (Records)
 await page.goto("/#/records");
 await assertBackToTopWorks("Almanac Records");

 // 4. Roster (and hides on empty search)
 await page.goto("/#/roster");
 await assertBackToTopWorks("Roster");
 await page.getByLabel("Search wrestlers").fill("EMPTY_QUERY");
 await page.getByLabel("Search wrestlers").press("Enter");
 await expect(page.locator("button.ppw-back-to-top:visible")).toHaveCount(0);

 // 5. Talent Market
 await page.goto("/#/market");
 await assertBackToTopWorks("Talent Market");

 // 6. Wrestler Dossier (opened via real navigation button; hides on short Contract tab)
 await page.goto("/#/records");
 await page.getByRole("button",{name:"Dossier →"}).first().click();
 await assertBackToTopWorks("Wrestler Dossier");
 await page.locator(".ppw-wrestler-profile").getByRole("button",{name:"Contract",exact:true}).click();
 await expect(page.locator(".ppw-wrestler-profile button.ppw-back-to-top:visible")).toHaveCount(0);

 // 7. Backstage (Inbox, hides on short filter, and People + Conversation Thread)
 await page.goto("/#/backstage");
 await assertBackToTopWorks("Backstage Inbox");
 await page.getByLabel("Search Backstage conversations").fill("Wrestler 1");
 await expect(page.locator("button.ppw-back-to-top:visible")).toHaveCount(0);
 await page.getByLabel("Search Backstage conversations").fill("");
 await page.getByRole("button",{name:"People",exact:true}).click();
 await assertBackToTopWorks("Backstage People");
 await page.locator(".ppw-directory-person").first().click();
 await assertBackToTopWorks("Backstage Thread");

 // 8. Narrow 320px and wide 430px dock clearance check on News
 for(const width of [320,430]){
  await page.setViewportSize({width,height:844});
  await page.goto("/#/news");
  await assertBackToTopWorks(`News ${width}px`,width===320?"mpr5-back-to-top-news-320.png":undefined);
 }
});
