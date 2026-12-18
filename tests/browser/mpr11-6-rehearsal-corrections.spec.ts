import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {expect,test} from "@playwright/test";
import {mockSignedSession} from "../fixtures/browser-session.js";
import {derivePromoterAchievements,EMPTY_PROMOTER_COUNTERS} from "../../src/domain/promoter-achievements.js";
import {BROADCAST_PACKAGES} from "../../src/domain/broadcast-packages.js";

const MAX_PROMOTION_NAME="International Championship Wrestling Federation Alliance"; // 56 chars (max permitted)

const baseOverview=(overrides:Record<string,unknown>={})=>({
 world:{
  id:"rehearsal-world",revision:18,name:"Private Beta World",year:1,week:8,day:4,
  phase:"OPEN",nextLockEpoch:Date.now()/1000+7200,serverEpoch:Date.now()/1000,
 },
 membership:"ACTIVE",
 promotion:{
  id:"crown-pro",name:"Crown Pro",tier:"LOCAL",
  homeMarketName:"London",cash:245_000,debt:0,lastWeeklyNet:18_400,
  financialDistress:"HEALTHY",kpBalance:1_850,
  flagshipName:"Crown Pro Weekly",
  broadcastPackageStyle:null,
  promoterPrestige:{rank:"RISING STAR",earnedCount:8,total:61,prestigeScore:9},
  upcomingShows:[{
   showId:"crown-tv-8",showName:"Crown Pro Weekly",bookingClass:"REGULAR",
   year:1,week:8,day:4,status:"DRAFT",ready:false,hasVenue:true,venueName:"Camden Ballroom",
   capacity:1500,broadcastFormat:"TV",matches:3,segments:1,
  }],
  recentResults:[{
   showId:"crown-tv-7",showName:"Crown Pro Weekly",bookingClass:"REGULAR",
   year:1,week:7,day:4,crowdResponse:82,broadcastFormat:"TV",
  }],
  attention:{
   plannedShows:1,unpreparedShow:false,pendingBackstage:false,
   expiringTalent:false,pendingContractOffers:false,kpClaimAvailable:false,unseenLegends:0,
  },
  ...overrides,
 },
});

const realAchievements=derivePromoterAchievements({
 ...EMPTY_PROMOTER_COUNTERS,
 shows:4,profitableShows:2,totalAttendance:3_940,
 liveSegments:3,hotSegments:2,greatMatches:2,titleDefences:2,hotShows:1,
});

const rivalryPromotions=[
 {
  promotionId:"crown-pro",name:"Crown Pro",tier:"LOCAL",ownerName:"You",rank:1,
  mediaReach:34,managementMode:"HUMAN",humanControlled:true,homeMarket:"London",
  publicIdentity:null,latestCompletedWeekIndex:6,recentAverageCrowd:82.4,recentShowCount:4,
  publishedForm:{crowd:82,shows:4},isYours:true,
 },
 {
  promotionId:"next-level",name:"Next Level Entertainment",tier:"LOCAL",ownerName:"Rival Owner",rank:2,
  mediaReach:32,managementMode:"HUMAN",humanControlled:true,homeMarket:"Manchester",
  publicIdentity:null,latestCompletedWeekIndex:6,recentAverageCrowd:79.8,recentShowCount:4,
  publishedForm:{crowd:80,shows:4},isYours:false,
 },
 {
  promotionId:"max-name",name:MAX_PROMOTION_NAME,tier:"LOCAL",ownerName:"Max Owner",rank:3,
  mediaReach:31,managementMode:"HUMAN",humanControlled:true,homeMarket:"Birmingham",
  publicIdentity:null,latestCompletedWeekIndex:6,recentAverageCrowd:78.1,recentShowCount:4,
  publishedForm:{crowd:78,shows:4},isYours:false,
 },
];

const rivalryBroadcasts=[
 {
  showId:"nle-tv-7",promotionId:"next-level",promotionName:"Next Level Entertainment",
  showName:"Next Level Friday Night Spotlight",bookingClass:"REGULAR",year:1,week:7,day:5,
  crowdResponse:80,audienceFormat:"TV",householdRating:0.18,ppvBuys:null,
  isYours:false,humanManaged:true,publicResults:true,
 },
 {
  showId:"max-ppv-7",promotionId:"max-name",promotionName:MAX_PROMOTION_NAME,
  showName:"Federation Grand Championship Night",bookingClass:"PREMIUM",year:1,week:7,day:7,
  crowdResponse:78,audienceFormat:"PPV",householdRating:null,ppvBuys:14_200,
  isYours:false,humanManaged:true,publicResults:true,
 },
 {
  showId:"crown-tv-7",promotionId:"crown-pro",promotionName:"Crown Pro",
  showName:"Crown Pro Weekly",bookingClass:"REGULAR",year:1,week:7,day:4,
  crowdResponse:82,audienceFormat:"TV",householdRating:0.21,ppvBuys:null,
  isYours:true,humanManaged:true,publicResults:true,
 },
];

const standardShowResults={
 showId:"crown-tv-7",promotionName:"Crown Pro",showName:"Crown Pro Weekly",
 year:1,week:7,day:4,bookingClass:"REGULAR",crowdResponse:82,
 venueName:"Camden Ballroom",attendance:1_180,capacity:1_500,matchCount:2,angleCount:1,
 activeBroadcastPackage:null,activeEventPoster:null,activeResultsSkin:null,
 audience:{format:"TV",householdRating:0.21,estimatedViewers:315_000,ppvBuys:null},
 entries:[
  {slotId:"s1",position:0,type:"SEGMENT",headline:"Kenny Omega addresses Crown Pro",outcome:"HAPPENS",crowdResponse:83,summary:"Omega sets the tone for the main event.",actorIds:["omega"],targetIds:[]},
  {slotId:"m1",position:1,type:"MATCH",headline:"Kenny Omega vs Ace Mercer",outcome:"CLEAN_PIN",winner:"Kenny Omega",ratingStars:4.25,crowdResponse:86,summary:"Crisp title bout won cleanly.",actorIds:["omega","ace"],targetIds:[]},
  {slotId:"m2",position:2,type:"MATCH",headline:"Lyra Vance vs Nina Hart",outcome:"SUBMISSION",winner:"Lyra Vance",ratingStars:3.75,crowdResponse:79,summary:"Hard-fought showcase.",actorIds:["lyra","nina"],targetIds:[]},
 ],
 staffReport:null,
};

const ppvShowResults={
 ...standardShowResults,
 showId:"crown-ppv-8",showName:"Crown Kingdom",bookingClass:"PREMIUM",week:8,day:7,
 audience:{format:"PPV",householdRating:null,estimatedViewers:null,ppvBuys:24_500},
};

const archiveItems=[
 {
  showId:"crown-ppv-8",showName:"Crown Kingdom",bookingClass:"PREMIUM",
  year:1,week:8,day:7,crowdResponse:86,venueName:"Wembley Pavilion",attendance:4_200,
  audience:{format:"PPV",householdRating:null,ppvBuys:24_500},matchCount:5,angleCount:2,
 },
 {
  showId:"crown-tv-7",showName:"Crown Pro Weekly",bookingClass:"REGULAR",
  year:1,week:7,day:4,crowdResponse:82,venueName:"Camden Ballroom",attendance:1_180,
  audience:{format:"TV",householdRating:0.21,ppvBuys:null},matchCount:4,angleCount:2,
 },
];

const strategicMediaPayload={
 worldRevision:18,revision:18,year:1,week:8,weekIndex:7,open:true,
 recent:[],
 upcomingTv:[{showId:"crown-tv-8",showName:"Crown Pro Weekly",year:1,week:8}],
 press:{
  index:7,used:false,
  options:[
   {id:"shot:nle",category:"SHOT",label:"Question Next Level Entertainment’s drawing power",targetPromotionId:"next-level"},
   {id:"spec:omega",category:"SPECULATION",label:"Tease a major championship announcement on Crown Pro Weekly"},
   {id:"prom:crowd",category:"PROMISE",label:"Guarantee a bigger crowd response than Next Level Entertainment this week"},
  ],
  history:[
   {
    id:"press-1",category:"SHOT",playedWeek:6,dueWeek:7,
    text:"Crown Pro management questioned whether Next Level Entertainment can keep pace once real championship stakes enter the picture in London.",
    outcome:null,promise:null,
   },
   {
    id:"press-2",category:"SPECULATION",playedWeek:5,dueWeek:6,
    text:"Word around the wrestling circuit suggests Crown Pro is preparing a landmark world-title announcement that could reshape the British scene before Week 10.",
    outcome:null,promise:null,
   },
   {
    id:"press-3",category:"PROMISE",playedWeek:4,dueWeek:5,
    text:"Crown Pro publicly promised to outdraw every rival in the local territory on Friday night.",
    promise:"Outdraw Next Level Entertainment in Week 5",outcome:"DELIVERED",
   },
  ],
  relationships:[{promotionId:"next-level",name:"Next Level Entertainment",score:-2,interactions:3}],
 },
};

const cardEditorPayload={
 worldId:"rehearsal-world",worldName:"Private Beta World",worldRevision:18,year:1,week:8,
 phase:"OPEN",nextLockEpoch:Date.now()/1000+7200,serverEpoch:Date.now()/1000,
 promotionId:"crown-pro",promotionName:"Crown Pro",promotionTier:"LOCAL",
 showId:"crown-tv-8",showName:"Crown Pro Weekly",bookingClass:"REGULAR",status:"DRAFT",
 day:4,venueId:"camden",venueName:"Camden Ballroom",marketName:"London",venueCapacity:1500,
 ticketStrategy:"STANDARD",ready:false,canEdit:true,
 programme:{format:"TV",limitMinutes:60,targetMinutes:60,contracted:true},
 slots:[],selectedPeople:[],programmeLinks:[],
 championships:[{
  championshipId:"crown-world",name:"Crown World Championship",division:"SINGLES",
  bookingDivision:"MEN",holderName:"Kenny Omega",holderType:"PERSON",
  holderPeople:["omega"],reignId:"reign-1",prestige:90,
 }],
 programmes:[],tagTeams:[],stables:[],titleOpportunities:[],tournaments:[],
};

const heritagePayload={
 worldName:"Private Beta World",year:1,week:8,kpBalance:1_850,
 hallOfFame:[{personId:"omega",name:"Kenny Omega",inductedYear:1,reason:"Founding icon"}],
 annualAwards:[{year:1,category:"Match of the Year",winnerName:"Kenny Omega vs Ace Mercer",promotionName:"Crown Pro",detail:"4.25★"}],
 moments:[{id:"m1",year:1,week:7,headline:"Kenny Omega captures Crown World Championship",promotionName:"Crown Pro",classic:true}],
 hasOlderMoments:false,
};

const recordBookPayload={
 worldName:"Private Beta World",year:1,week:8,kpBalance:1_850,
 promotionId:"crown-pro",promotionName:"Crown Pro",
 records:[{personId:"omega",name:"Kenny Omega",wins:3,losses:0,draws:0,matches:3,bestRating:86,avgRating:84,titles:1}],
};

for(const width of [320,390,430]){
 test(`MPR11.6 mobile verification and evidence at ${width}px`,async({page},info)=>{
  test.setTimeout(120_000);
  const evidenceDir=process.env.PPW_MPR116_EVIDENCE;
  if(evidenceDir)await mkdir(evidenceDir,{recursive:true});
  const shot=async(name:string)=>{
   await page.evaluate(()=>window.scrollTo(0,0));
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
   expect(overflow,`${name} horizontal overflow at ${width}px`).toBeLessThanOrEqual(1);
   const target=evidenceDir?resolve(evidenceDir,`${name}-${width}.png`):info.outputPath(`${name}-${width}.png`);
   await page.screenshot({path:target,animations:"disabled"});
  };

  let premiumMode=false;
  const obsoleteSvgRequests:string[]=[];
  page.on("request",req=>{
   if(/\/events\/(custom-weekly|custom-premium|weekly|signature)\.svg/.test(req.url())){
    obsoleteSvgRequests.push(req.url());
   }
  });

  await page.setViewportSize({width,height:844});
  await mockSignedSession(page,{
   worldId:"rehearsal-world",playerId:"crown-owner",csrfToken:"csrf-116",
   overview:baseOverview(),availablePromotions:[],
  });

  await page.route("**/api/card",route=>{
   const body=route.request().postDataJSON() as {method:string;showId?:string};
   if(body.method==="overview"){
    return route.fulfill({json:baseOverview(premiumMode?{
     broadcastPackageStyle:BROADCAST_PACKAGES[0]!.style,
    }:{})});
   }
   if(body.method==="achievements"){
    return route.fulfill({json:{
     promotionName:"Crown Pro",worldYear:1,week:8,activeBadge:"GOLD",kpBalance:1_850,
     rank:realAchievements.rank,prestigeScore:realAchievements.prestigeScore,
     earnedCount:realAchievements.earnedCount,
     total:realAchievements.total,
     achievements:realAchievements.achievements,
    }});
   }
   if(body.method==="industry"){
    return route.fulfill({json:{
     worldName:"Private Beta World",year:1,week:8,worldRevision:18,phase:"OPEN",
     nextLockEpoch:Date.now()/1000+7200,kpBalance:1_850,
     ownPromotionId:"crown-pro",ownPromotionName:"Crown Pro",
     promotions:rivalryPromotions,broadcasts:rivalryBroadcasts,headlines:[],
    }});
   }
   if(body.method==="talentSharing"){
    return route.fulfill({json:{
     revision:18,year:1,week:8,open:true,hasOtherHumanController:true,partnerAvailable:true,
     own:{id:"crown-pro",name:"Crown Pro"},
     partner:{id:"next-level",name:"Next Level Entertainment"},
     partners:[{id:"next-level",name:"Next Level Entertainment"}],
     pact:null,history:[],invasionShows:[],
    }});
   }
   if(body.method==="strategicMedia")return route.fulfill({json:strategicMediaPayload});
   if(body.method==="results"){
    const base=body.showId==="crown-ppv-8"?ppvShowResults:standardShowResults;
    return route.fulfill({json:premiumMode?{
     ...base,
     broadcastPackage:BROADCAST_PACKAGES[0]!.style,
     resultsSkin:"GOLD_CROWN",
    }:base});
   }
   if(body.method==="resultsArchive"){
    return route.fulfill({json:{
     promotionName:"Crown Pro",
     items:archiveItems.map(item=>({...item,promotionName:"Crown Pro"})),
     nextCursor:null,
    }});
   }
   if(body.method==="load")return route.fulfill({json:cardEditorPayload});
   if(body.method==="bookingSkeletons")return route.fulfill({json:{skeletons:[]}});
   if(body.method==="promotionRecordBook")return route.fulfill({json:recordBookPayload});
   if(body.method==="worldHeritage")return route.fulfill({json:heritagePayload});
   if(body.method==="worldRankings")return route.fulfill({json:{worldName:"Private Beta World",year:1,week:8,men:[],women:[]}});
   if(body.method==="industryNews")return route.fulfill({json:{worldName:"Private Beta World",year:1,week:8,editions:[],stories:[],promoters:[]}});
   return route.fulfill({json:{}});
  });

  // 1. COMPLETED ACHIEVEMENTS
  await page.goto("/#/achievements");
  await expect(page.getByRole("heading",{name:"TROPHY ROOM"})).toBeVisible();
  await page.getByRole("button",{name:"Earned",exact:true}).click();
  const earnedTiles=page.locator(".ppw-trophy-grid .ppw-trophy-tile");
  await expect(earnedTiles.first()).toBeVisible();
  await expect(page.getByText("Achievement unlocked")).toHaveCount(0);
  // Verify exact example achievements show genuine requirements and recorded accomplishments
  for(const [name,requirement,recorded] of [
   ["First Bell","Finish your first certified show.","Recorded: 4 shows"],
   ["Packed House","Bring 1,000 fans through your gates in total.","Recorded: 3,940 total fans"],
   ["Let Them Talk","Complete your first live on-screen segment.","Recorded: 3 on-screen segments"],
   ["Pipe Bomb","Deliver an on-screen segment rated at least 80 by the crowd.","Recorded: 2 hot segments"],
   ["In The Black","Complete one profitable event.","Recorded: 2 profitable shows"],
  ] as const){
   const tile=earnedTiles.filter({hasText:name}).first();
   await expect(tile).toBeVisible();
   await expect(tile.locator(".ppw-trophy-item-description")).toBeVisible();
   await expect(tile.locator(".ppw-trophy-item-description")).toContainText(requirement);
   await expect(tile).toContainText(recorded);
  }
  await page.locator(".ppw-trophy-grid").first().scrollIntoViewIfNeeded();
  await page.screenshot({path:evidenceDir?resolve(evidenceDir,`01-achievements-earned-${width}.png`):info.outputPath(`01-achievements-earned-${width}.png`),animations:"disabled"});

  // 2. HUMAN RIVALRY — MOBILE LAYOUT (Crown Pro vs Next Level Entertainment + 56-char max name)
  await page.goto("/#/promotions");
  const rivalry=page.locator(".ppw-public-comparison");
  await expect(rivalry).toBeVisible();
  await expect(rivalry.getByRole("heading",{name:"Human rivalry"})).toBeVisible();
  await expect(rivalry).toContainText("Crown Pro");
  await expect(rivalry).toContainText("Next Level Entertainment");
  // Verify VS badge does not overlap either promotion name
  const [leftBox,vsBox,rightBox]=await Promise.all([
   rivalry.locator(".ppw-public-company-name").nth(0).boundingBox(),
   rivalry.locator(".ppw-public-pair > em").boundingBox(),
   rivalry.locator(".ppw-public-company-name").nth(1).boundingBox(),
  ]);
  expect(leftBox&&vsBox&&rightBox).toBeTruthy();
  expect(leftBox!.x+leftBox!.width).toBeLessThanOrEqual(vsBox!.x+1);
  expect(vsBox!.x+vsBox!.width).toBeLessThanOrEqual(rightBox!.x+1);
  // Verify rival show info and Read rival results button are clearly separated without excessive gap & button meets touch target
  const showBox=await rivalry.locator(".ppw-public-rival-show").boundingBox();
  const btnBox=await rivalry.locator(".ppw-public-rival-action").boundingBox();
  expect(showBox&&btnBox).toBeTruthy();
  expect(btnBox!.height).toBeGreaterThanOrEqual(44);
  const gap=btnBox!.y-(showBox!.y+showBox!.height);
  expect(gap,`rival result gap at ${width}px`).toBeGreaterThanOrEqual(8);
  expect(gap,`rival result gap must not have flex-basis inflation at ${width}px`).toBeLessThanOrEqual(24);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),`rivalry overflow at ${width}px`).toBeLessThanOrEqual(1);
  await rivalry.scrollIntoViewIfNeeded();
  await page.screenshot({path:evidenceDir?resolve(evidenceDir,`02-human-rivalry-nle-${width}.png`):info.outputPath(`02-human-rivalry-nle-${width}.png`),animations:"disabled"});

  // Switch rival to maximum permitted 56-char company name
  await rivalry.getByRole("button",{name:/Human rival/}).click();
  await page.getByRole("dialog").getByRole("button",{name:MAX_PROMOTION_NAME}).click();
  await expect(rivalry).toContainText(MAX_PROMOTION_NAME);
  const [maxLeft,maxVs,maxRight]=await Promise.all([
   rivalry.locator(".ppw-public-company-name").nth(0).boundingBox(),
   rivalry.locator(".ppw-public-pair > em").boundingBox(),
   rivalry.locator(".ppw-public-company-name").nth(1).boundingBox(),
  ]);
  expect(maxLeft!.x+maxLeft!.width).toBeLessThanOrEqual(maxVs!.x+1);
  expect(maxVs!.x+maxVs!.width).toBeLessThanOrEqual(maxRight!.x+1);
  await rivalry.scrollIntoViewIfNeeded();
  await page.screenshot({path:evidenceDir?resolve(evidenceDir,`03-human-rivalry-maxname-${width}.png`):info.outputPath(`03-human-rivalry-maxname-${width}.png`),animations:"disabled"});

  // 3. PROMOTER RELATIONS — MEDIA PLAYS FORMATTING
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.getByRole("button",{name:"Promoter Relations",exact:true}).click();
  const dialog=page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button",{name:"Media plays",exact:true}).click();
  const pressCards=dialog.locator(".ppw-press-history");
  await expect(pressCards).toHaveCount(3);
  // Verify category top-left, date top-right, full-width statement body beneath (no narrow indented column!)
  for(let i=0;i<3;i++){
   const card=pressCards.nth(i);
   const [cardBox,headBox,bodyBox]=await Promise.all([
    card.boundingBox(),
    card.locator(".ppw-press-history-head").boundingBox(),
    card.locator(".ppw-press-history-body").boundingBox(),
   ]);
   expect(cardBox&&headBox&&bodyBox).toBeTruthy();
   // Statement body sits below header and spans at least 85% of inner card width
   expect(bodyBox!.y).toBeGreaterThanOrEqual(headBox!.y+headBox!.height);
   expect(bodyBox!.width).toBeGreaterThanOrEqual((cardBox!.width-32)*0.85);
   // No awkward left indentation relative to the header
   expect(Math.abs(bodyBox!.x-headBox!.x)).toBeLessThanOrEqual(2);
  }
  await expect(pressCards.nth(0)).toContainText("Take a Shot");
  await expect(pressCards.nth(1)).toContainText("Stir Speculation");
  await expect(pressCards.nth(2)).toContainText("Make Public Promise");
  await page.screenshot({path:evidenceDir?resolve(evidenceDir,`04-media-plays-formatted-${width}.png`):info.outputPath(`04-media-plays-formatted-${width}.png`),animations:"disabled"});
  await dialog.getByRole("button",{name:"Close"}).click();

  // 4. ALMANAC NAVIGATION WITHOUT PROMOTER RELATIONS (ALL 4 SCREENS)
  for(const [hash,label,captureName] of [
   ["#/records","Record Book","05-almanac-records"],
   ["#/hall-of-fame","Hall of Fame","06-almanac-hall"],
   ["#/annual-awards","Annual Awards",null],
   ["#/world-moments","World Moments",null],
  ] as const){
   await page.goto(hash);
   await expect(page.getByRole("button",{name:"Promoter Relations",exact:true}),`No Promoter Relations on ${label}`).toHaveCount(0);
   await expect(page.getByRole("navigation",{name:"World history"})).toBeVisible();
   await expect(page.getByRole("navigation",{name:"Promotion navigation"})).toBeVisible();
   if(captureName)await shot(captureName);
  }
  // Confirm Promoter Relations remains accessible on Industry Standings
  await page.goto("/#/promotions");
  await expect(page.getByRole("button",{name:"Promoter Relations",exact:true})).toBeVisible();

  // 5. DEFAULT ARENA PULSE FALLBACK EVENT GRAPHICS (Home, Tape Library, Completed Show Results TV & PPV, Booking Room)
  await page.goto("/#/home");
  const homeSpotlight=page.locator(".ppw-home-show-spotlight .ppw-standard-event-graphic");
  await expect(homeSpotlight).toBeVisible();
  await expect(homeSpotlight).toContainText("Crown Pro Weekly");
  await homeSpotlight.scrollIntoViewIfNeeded();
  await page.screenshot({path:evidenceDir?resolve(evidenceDir,`07-default-home-graphic-${width}.png`):info.outputPath(`07-default-home-graphic-${width}.png`),animations:"disabled"});

  // Tape Library / Results Archive (via Results archive button on Home)
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.getByRole("button",{name:/Last show|Results archive/i}).click();
  await expect(page.locator(".ppw-standard-event-graphic[data-standard-variant='thumbnail']").first()).toBeVisible();
  await expect(page.getByRole("button",{name:/Crown Kingdom/i}).first()).toBeVisible();
  await shot("08-default-tape-library");

  // Completed Show Results (Default fallback - Weekly TV)
  await page.getByRole("button",{name:/Crown Pro Weekly/i}).first().click();
  const viewFull=page.getByRole("button",{name:"View full show"});
  if(await viewFull.isVisible())await viewFull.click();
  await expect(page.locator(".ppw-standard-event-graphic")).toBeVisible();
  await expect(page.locator(".ppw-standard-event-graphic")).toContainText("Crown Pro Weekly");
  await expect(page.locator(".ppw-standard-event-graphic")).toContainText("Crown Pro");
  await shot("09-default-results-tv");

  // Completed Show Results (Default fallback - PPV)
  await page.getByRole("button",{name:/Tape Library/i}).first().click();
  await expect(page.locator(".ppw-standard-event-graphic[data-standard-variant='thumbnail']").first()).toBeVisible();
  await page.getByRole("button",{name:/Crown Kingdom/i}).first().click();
  const viewFullPpv=page.getByRole("button",{name:"View full show"});
  if(await viewFullPpv.isVisible())await viewFullPpv.click();
  await expect(page.locator(".ppw-standard-event-graphic[data-event-kind='ppv']")).toBeVisible();
  await expect(page.locator(".ppw-standard-event-graphic")).toContainText("Crown Kingdom");
  await shot("10-default-results-ppv");

  // Booking Room preview (Default fallback via Home -> Prepare card)
  await page.goto("/#/home");
  await page.getByRole("button",{name:/Prepare card/i}).first().click();
  await expect(page.locator(".ppw-card-show-identity")).toBeVisible();
  await expect(page.locator(".ppw-card-show-identity")).toContainText("Crown Pro Weekly");
  await expect(page.locator(".ppw-card-show-identity")).toContainText("Camden Ballroom");
  await expect(page.locator(".ppw-alert.ppw-error")).toHaveCount(0);
  await shot("11-default-booking-preview");

  // 6. PREMIUM SKINS REMAIN UNCHANGED (Active Broadcast Package on Home & Completed Show Results)
  premiumMode=true;
  await page.goto("/#/home");
  await expect(page.locator(".ppw-home-show-spotlight .ppw-tv-frame")).toBeVisible();
  await expect(page.locator(".ppw-home-show-spotlight .ppw-standard-event-graphic")).toHaveCount(0);
  await page.getByRole("button",{name:/Last show|Results archive/i}).click();
  await page.getByRole("button",{name:/Crown Pro Weekly/i}).first().click();
  const viewFullPrem=page.getByRole("button",{name:"View full show"});
  if(await viewFullPrem.isVisible())await viewFullPrem.click();
  await expect(page.locator(".ppw-tv-frame")).toBeVisible();
  await expect(page.locator(".ppw-standard-event-graphic")).toHaveCount(0);
  await shot("12-premium-skin-results");

  expect(obsoleteSvgRequests,"No obsolete purple/blue generic event SVGs may be requested").toEqual([]);
 });
}
