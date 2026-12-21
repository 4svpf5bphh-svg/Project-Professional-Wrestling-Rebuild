import {expect,test} from "@playwright/test";
import {mockSignedSession} from "../fixtures/browser-session.js";

const overview={
 world:{revision:12,name:"PPW Living World",year:1,week:12,phase:"OPEN",
  nextLockEpoch:Date.now()/1000+6000,serverEpoch:Date.now()/1000},
 membership:"ACTIVE",
 promotion:{id:"crown",name:"Crown Wrestling",tier:"NATIONAL",
  cash:1_500_000,debt:0,lastWeeklyNet:12_000,financialDistress:"HEALTHY"}
};
const session={worldId:"mpr5-world",playerId:"owner-a",csrfToken:"csrf-mpr5",overview,availablePromotions:[]};

const promotions=[
 {promotionId:"crown",name:"Crown Wrestling",tier:"NATIONAL",ownerName:"Owner A",rank:1,mediaReach:72,managementMode:"HUMAN",publicIdentity:null,latestCompletedWeekIndex:10,recentAverageCrowd:82,recentShowCount:6,isYours:true},
 {promotionId:"stardom",name:"STARDOM",tier:"NATIONAL",ownerName:"Rossy Ogawa",rank:2,mediaReach:70,managementMode:"AI",publicIdentity:"Match-quality showcase",latestCompletedWeekIndex:10,recentAverageCrowd:86,recentShowCount:6,isYours:false},
 {promotionId:"atlas",name:"Atlas Wrestling",tier:"NATIONAL",ownerName:"Owner B",rank:3,mediaReach:66,managementMode:"HUMAN",publicIdentity:null,latestCompletedWeekIndex:10,recentAverageCrowd:80,recentShowCount:6,isYours:false},
 {promotionId:"longpromo",name:"International Championship Wrestling Federation",tier:"RISING",ownerName:"K. Vance",rank:4,mediaReach:45,managementMode:"AI",publicIdentity:"Storyline-first",latestCompletedWeekIndex:10,recentAverageCrowd:75,recentShowCount:4,isYours:false}
];

const broadcasts=[
 {showId:"stardom-ppv",promotionId:"stardom",promotionName:"STARDOM",showName:"STARDOM Dream Queendom International Showcase",bookingClass:"PREMIUM",year:1,week:11,day:7,crowdResponse:88,audienceFormat:"PPV",householdRating:null,ppvBuys:64200,isYours:false,humanManaged:false,publicResults:true},
 {showId:"atlas-ppv-zero",promotionId:"atlas",promotionName:"Atlas Wrestling",showName:"Atlas Zero Hour",bookingClass:"PREMIUM",year:1,week:11,day:6,crowdResponse:70,audienceFormat:"PPV",householdRating:null,ppvBuys:0,isYours:false,humanManaged:true,publicResults:true},
 {showId:"long-ppv-missing",promotionId:"longpromo",promotionName:"International Championship Wrestling Federation",showName:"Legacy Title Night",bookingClass:"PREMIUM",year:1,week:11,day:5,crowdResponse:77,audienceFormat:"PPV",householdRating:null,ppvBuys:null,isYours:false,humanManaged:false,publicResults:true},
 {showId:"stardom-tv",promotionId:"stardom",promotionName:"STARDOM",showName:"STARDOM Live",bookingClass:"REGULAR",year:1,week:11,day:3,crowdResponse:83,audienceFormat:"TV",householdRating:0.42,ppvBuys:null,isYours:false,humanManaged:false,publicResults:true},
 {showId:"own-tv",promotionId:"crown",promotionName:"Crown Wrestling",showName:"Ascension",bookingClass:"REGULAR",year:1,week:11,day:2,crowdResponse:85,audienceFormat:"TV",householdRating:0.35,ppvBuys:null,isYours:true,humanManaged:true}
];

const publicShows:Record<string,unknown>={
 "stardom-ppv":{
  showId:"stardom-ppv",promotionName:"STARDOM",showName:"STARDOM Dream Queendom International Showcase",
  year:1,week:11,bookingClass:"PREMIUM",audienceFormat:"PPV",householdRating:null,ppvBuys:64200,crowdResponse:88,
  entries:[
   {slotId:"s1",position:0,type:"SEGMENT",headline:"Opening World Challenge",outcome:"HAPPENS",winner:null,ratingStars:null,crowdResponse:84},
   {slotId:"m1",position:1,type:"MATCH",headline:"Mayu Iwatani vs Syuri",outcome:"CLEAN_PIN",winner:"Mayu Iwatani",ratingStars:4.75,crowdResponse:93,programme:"Red Belt Chase · Finale"}
  ]
 },
 "atlas-ppv-zero":{
  showId:"atlas-ppv-zero",promotionName:"Atlas Wrestling",showName:"Atlas Zero Hour",
  year:1,week:11,bookingClass:"PREMIUM",audienceFormat:"PPV",householdRating:null,ppvBuys:0,crowdResponse:70,
  entries:[
   {slotId:"m2",position:0,type:"MATCH",headline:"Liam Cole vs Jax Reed",outcome:"SUBMISSION",winner:"Liam Cole",ratingStars:3.5,crowdResponse:71}
  ]
 },
 "long-ppv-missing":{
  showId:"long-ppv-missing",promotionName:"International Championship Wrestling Federation",showName:"Legacy Title Night",
  year:1,week:11,bookingClass:"PREMIUM",audienceFormat:"PPV",householdRating:null,ppvBuys:null,crowdResponse:77,
  entries:[
   {slotId:"m3",position:0,type:"MATCH",headline:"Dana Brooks vs Tess Park",outcome:"CLEAN_PIN",winner:"Dana Brooks",ratingStars:4.0,crowdResponse:79}
  ]
 },
 "stardom-tv":{
  showId:"stardom-tv",promotionName:"STARDOM",showName:"STARDOM Live",
  year:1,week:11,bookingClass:"REGULAR",audienceFormat:"TV",householdRating:0.42,ppvBuys:null,crowdResponse:83,
  entries:[
   {slotId:"m4",position:0,type:"MATCH",headline:"AZM vs Starlight Kid",outcome:"CLEAN_PIN",winner:"AZM",ratingStars:4.25,crowdResponse:85}
  ]
 }
};

test("MPR5 Section A: rival broadcasts show certified PPV buys/unavailable, STARDOM fits cleanly, and public reports open directly",async({page},info)=>{
 const legacyEventRequests:string[]=[];
 page.on("request",req=>{
  if(req.url().includes("/events/"))legacyEventRequests.push(req.url());
 });
 await mockSignedSession(page,session);
 await page.route("**/api/card",route=>{
  const body=route.request().postDataJSON() as {method:string;targetShowId?:string;showId?:string};
  if(body.method==="industry")return route.fulfill({json:{
   worldName:overview.world.name,year:1,week:12,worldRevision:12,phase:"OPEN",
   nextLockEpoch:overview.world.nextLockEpoch,kpBalance:0,
   ownPromotionId:"crown",ownPromotionName:"Crown Wrestling",
   promotions,broadcasts,headlines:[]
  }});
  if(body.method==="publicResults")return route.fulfill({json:publicShows[body.targetShowId??""]});
  if(body.method==="results")return route.fulfill({json:{
   showId:"own-tv",promotionName:"Crown Wrestling",showName:"Ascension",year:1,week:11,
   bookingClass:"REGULAR",crowdResponse:85,matchCount:1,angleCount:0,
   audience:{format:"TV",householdRating:0.35,estimatedViewers:525000,ppvBuys:null},
   entries:[{slotId:"own-m1",position:0,type:"MATCH",headline:"Will Ospreay vs Samoa Joe",outcome:"CLEAN_PIN",crowdResponse:86,summary:"",actorIds:[],targetIds:[]}],
   staffReport:null
  }});
  return route.fulfill({json:body.method==="overview"?overview:{}});
 });

 for(const width of [320,390,430]){
  await page.setViewportSize({width,height:844});
  await page.goto("/#/promotions");
  await expect(page.locator(".ppw-industry-company").first()).toBeVisible();
  const stardomStandingCrest=page.locator(".ppw-industry-company").filter({hasText:"STARDOM"}).locator(".ppw-industry-company-crest");
  await expect(stardomStandingCrest).toHaveText("STARDOM");
  const standingFit=await stardomStandingCrest.evaluate(el=>({sw:el.scrollWidth,cw:el.clientWidth}));
  expect(standingFit.sw,`STARDOM Standings crest must not clip at ${width}px`).toBeLessThanOrEqual(standingFit.cw+1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),`Standings overflow at ${width}px`).toBeLessThanOrEqual(1);

  await page.goto("/#/broadcasts");
  await expect(page.locator(".ppw-industry-broadcast").first()).toBeVisible();
  await expect(page.getByText("no TV rating")).toHaveCount(0);
  await expect(page.locator(".ppw-industry-broadcast").filter({hasText:"STARDOM Dream Queendom"})).toContainText("PPV · 64,200 buys");
  await expect(page.locator(".ppw-industry-broadcast").filter({hasText:"Atlas Zero Hour"})).toContainText("PPV · 0 buys");
  await expect(page.locator(".ppw-industry-broadcast").filter({hasText:"Legacy Title Night"})).toContainText("PPV · Buys unavailable");
  await expect(page.locator(".ppw-industry-broadcast").filter({hasText:"STARDOM Live"})).toContainText("TV · 0.42 rating");
  await expect(page.locator(".ppw-industry-broadcast").filter({hasText:"Ascension"})).toContainText("Results available");
  const broadcastCrestFit=await page.locator(".ppw-industry-broadcast .ppw-industry-company-crest").evaluateAll(nodes=>
   nodes.map(el=>({text:el.textContent?.trim()??"",sw:el.scrollWidth,cw:el.clientWidth}))
  );
  for(const c of broadcastCrestFit){
   expect(c.sw,`Broadcast crest "${c.text}" clipped at ${width}px`).toBeLessThanOrEqual(c.cw+1);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),`Broadcasts overflow at ${width}px`).toBeLessThanOrEqual(1);
  if(width===390||width===320)await page.screenshot({path:info.outputPath(`broadcasts-${width}.png`),animations:"disabled"});

  // Open rival PPV directly: full certified public card, Arena Pulse opening, PPV buys, no progressive controls.
  await page.locator(".ppw-industry-broadcast").filter({hasText:"STARDOM Dream Queendom"}).getByRole("button",{name:/Read Results/}).click();
  await expect(page.getByRole("heading",{name:"STARDOM Dream Queendom International Showcase"})).toBeVisible();
  await expect(page.getByRole("button",{name:"Reveal next segment"})).toHaveCount(0);
  await expect(page.getByRole("button",{name:"View full show"})).toHaveCount(0);
  await expect(page.getByRole("button",{name:"After the Bell"})).toHaveCount(0);
  await expect(page.locator(".ppw-public-opening img.ppw-ringside-event-art")).toHaveAttribute("src","/branding/arena-pulse/weekly-match.webp");
  // Unspoiled the first time. Once watched, the show reopens on its results.
  if(width===320){
   await expect(page.locator(".ppw-public-summary")).toHaveCount(0);
   await page.getByRole("button",{name:"Go straight to the results"}).click();
  }
  await expect(page.locator(".ppw-public-summary")).toContainText("64,200");
  await expect(page.locator(".ppw-public-result")).toHaveCount(2);
  await expect(page.getByText("Opening World Challenge")).toBeVisible();
  await expect(page.getByText("Mayu Iwatani vs Syuri")).toBeVisible();
  await expect(page.getByText("WINNER · Mayu Iwatani")).toBeVisible();
  await expect(page.getByText("POST-SHOW MANAGEMENT BRIEF")).toHaveCount(0);
  const publicCrestFit=await page.locator(".ppw-public-brand-crest").evaluate(el=>({sw:el.scrollWidth,cw:el.clientWidth}));
  expect(publicCrestFit.sw,`Public opening crest clipped at ${width}px`).toBeLessThanOrEqual(publicCrestFit.cw+1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),`Public PPV overflow at ${width}px`).toBeLessThanOrEqual(1);
  if(width===390||width===320)await page.screenshot({path:info.outputPath(`public-ppv-${width}.png`),animations:"disabled"});

  await page.getByRole("button",{name:"← Back to Broadcasts"}).click();
  await expect(page.getByRole("heading",{name:"Broadcasts",exact:true})).toBeVisible();
 }

 // Check genuine zero and historical missing PPV buys + rival TV rating in public reports
 await page.setViewportSize({width:390,height:844});
 await page.locator(".ppw-industry-broadcast").filter({hasText:"Atlas Zero Hour"}).getByRole("button",{name:/Read Results/}).click();
 await page.getByRole("button",{name:"Go straight to the results"}).click();
 await expect(page.locator(".ppw-public-summary")).toContainText("PPV BUYS");
 await expect(page.locator(".ppw-public-summary strong").nth(1)).toHaveText("0");
 await page.getByRole("button",{name:"← Back to Broadcasts"}).click();

 await page.locator(".ppw-industry-broadcast").filter({hasText:"Legacy Title Night"}).getByRole("button",{name:/Read Results/}).click();
 await page.getByRole("button",{name:"Go straight to the results"}).click();
 await expect(page.locator(".ppw-public-summary")).toContainText("Unavailable");
 await page.getByRole("button",{name:"← Back to Broadcasts"}).click();

 await page.locator(".ppw-industry-broadcast").filter({hasText:"STARDOM Live"}).getByRole("button",{name:/Read Results/}).click();
 await expect(page.locator(".ppw-public-opening img.ppw-ringside-event-art")).toHaveAttribute("src","/branding/arena-pulse/home-arena.webp");
 await page.getByRole("button",{name:"Go straight to the results"}).click();
 await expect(page.locator(".ppw-public-summary")).toContainText("0.42");
 await page.getByRole("button",{name:"← Back to Broadcasts"}).click();

 expect(legacyEventRequests,"Rival broadcasts and public reports must not request legacy /events/*.svg assets").toEqual([]);

 // Preserve MPR4 progressive-only owner Results
 await page.locator(".ppw-industry-broadcast").filter({hasText:"Ascension"}).getByRole("button",{name:/Open Results/}).click();
 await expect(page.getByRole("button",{name:"Reveal next segment"})).toBeVisible();
 await expect(page.getByRole("button",{name:"View full show"})).toHaveCount(0);
 await expect(page.locator(".ppw-result-entry")).toHaveCount(0);
});
