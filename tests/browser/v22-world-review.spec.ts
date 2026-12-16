import {test,expect} from "@playwright/test";
const overview={world:{revision:38,name:"PPW",year:1,week:38,phase:"OPEN",nextLockEpoch:Date.now()/1000+6000,serverEpoch:Date.now()/1000},membership:"ACTIVE",promotion:{id:"cwa",name:"Chaotic Wrestling Alliance",tier:"NATIONAL",cash:2000000,debt:0,lastWeeklyNet:0,financialDistress:"HEALTHY"}};
const promotions=[["atlas","Atlas Wrestling","NATIONAL",71,81],["cwa","Chaotic Wrestling Alliance","NATIONAL",65,80],["rev","Revolution Pro","NATIONAL",64,79],["frontier","Frontier Wrestling","RISING",52,76]].map(([promotionId,name,tier,mediaReach,recentAverageCrowd],i)=>({promotionId,name,tier,mediaReach,recentAverageCrowd,rank:i+1,isYours:promotionId==="cwa",ownerName:"Owner",recentShowCount:6}));
const broadcasts=[["cwa","Chaotic Wrestling Alliance","Ascension","REGULAR",82],["rev","Revolution Pro","Revolution","REGULAR",81],["atlas","Atlas Wrestling","Atlas Live","REGULAR",83],["frontier","Frontier Wrestling","Frontier","REGULAR",75],["cwa","Chaotic Wrestling Alliance","The Lottery","PREMIUM",87]].map(([promotionId,promotionName,showName,bookingClass,crowdResponse],i)=>({showId:"show"+i,promotionId,promotionName,showName,bookingClass,crowdResponse,audienceFormat:bookingClass==="PREMIUM"?"PPV":"TV",householdRating:bookingClass==="PREMIUM"?null:[.1,.1,.21,.07][i],year:1,week:37,isYours:promotionId==="cwa",humanManaged:true}));
const stories=[{id:"programme:official:cwa-title",year:1,week:37,desk:"OFFICIAL",certainty:"CONFIRMED",promotionId:"cwa",promotionName:"Chaotic Wrestling Alliance",showId:"show0",showName:"Ascension",title:"Ospreay leaves Ascension with the gold",summary:"A decisive pinfall over Samoa Joe changes the championship picture. CWA now has a new champion to build around.",sourceKind:"TITLE",editorial:{fans:["That title change is the kind of ending that makes me want to see next week.","Love a clean main event finish. Now give the new champ a proper challenger.","The title scene has a new direction."]}},{id:"broadcast:rev",year:1,week:37,desk:"OFFICIAL",certainty:"CONFIRMED",promotionId:"rev",promotionName:"Revolution Pro",showId:"show1",title:"Revolution Pro holds its ground",summary:"The latest edition drew a steady audience.",sourceKind:"EVENT"},{id:"rumour:next",year:1,week:37,desk:"DIRT",certainty:"SPECULATION",promotionId:"cwa",promotionName:"Chaotic Wrestling Alliance",showId:"show0",title:"Is there tension over the next title challenger?",summary:"An unconfirmed backstage whisper suggests several wrestlers have their eye on the next title opportunity. Nothing has been announced.",sourceKind:"CROWD",editorial:{fans:["Nothing confirmed yet.","The champion needs a credible challenger."]}},{id:"rumour:alliance",year:1,week:37,desk:"DIRT",certainty:"SPECULATION",promotionId:"rev",promotionName:"Revolution Pro",showId:"show1",title:"A new alliance on the horizon?",summary:"Sources disagree on the direction.",sourceKind:"EVENT"}];
const hist=(name:string,ratings:number[])=>ratings.map((householdRating,i)=>({showId:name+i,showName:name,year:1,week:37-i,householdRating,estimatedViewers:Math.round(householdRating*1500000)}));
const ownHistory=hist("Ascension",[.1,.1,.08,.1,.09,.09]),rivalHistory=hist("Revolution",[.1,.1,.09,.08,.1,.08]);
const business={name:"Chaotic Wrestling Alliance",tier:"NATIONAL",year:1,week:38,worldRevision:38,phase:"OPEN",cash:2000000,debt:0,homeMarketName:"Midlands",mediaReach:65,weeklyMediaIncome:0,weeklySponsorIncome:0,weeklyFixedOverhead:0,weeklyGuarantees:0,weeklyStaffPayroll:0,recurringMargin:0,lastWeeklyNet:0,runwayWeeks:null,financialDistress:"HEALTHY",territories:[],recentTransactions:[],standing:null,rollingFourWeeks:{income:0,spending:0,net:0,byCategory:[]},recentTvEpisodes:6,averageTvRating:.09,recentAverageCrowd:80,shows:[],competitorBroadcasts:[{promotionId:"cwa",name:"CWA",showName:"Ascension",day:2,year:1,week:37,airingHour:20,householdRating:.1,estimatedViewers:150000,ratingsWarOpponents:1,isYours:true,humanManaged:true,history:ownHistory},{promotionId:"rev",name:"Revolution Pro",showName:"Revolution",day:2,year:1,week:37,airingHour:20,householdRating:.1,estimatedViewers:150000,ratingsWarOpponents:1,isYours:false,humanManaged:false,history:rivalHistory}],commercialAgreements:[],commercialQualified:[],commercialOffers:[],partnerInventory:[]};
test("V22 World running app captures six actual authenticated screens",async({page},info)=>{
 await page.setViewportSize({width:390,height:844});
 await page.emulateMedia({reducedMotion:"reduce"});
 await page.route("**/api/session",r=>r.fulfill({json:{worldId:"world",playerId:"owner",csrfToken:"opaque",overview,availablePromotions:[]}}));
 await page.route("**/api/card",r=>{const method=r.request().postDataJSON().method;return r.fulfill({json:method==="industry"?{worldName:"PPW",year:1,week:38,phase:"OPEN",ownPromotionId:"cwa",ownPromotionName:"Chaotic Wrestling Alliance",promotions,broadcasts,headlines:[]}:method==="industryNews"?{latestEdition:{year:1,week:37},awards:[],annualAwards:[],voices:[],stories}:method==="business"?business:method==="overview"?overview:{}});});
 for(const [name,route,selector] of [["industry","#/industry",".ppw-industry-company"],["ratings-war","#/ratings-war",".ppw-v22-ratings-chart"],["wire","#/news",".ppw-news-official .ppw-news-story"],["dirt-sheets","#/news/dirt",".ppw-news-dirt .ppw-news-story"],["hot-tag-comments","#/news/hot",".ppw-news-official .ppw-hot-tag-thread summary"],["broadcasts","#/broadcasts",".ppw-industry-broadcast"]]){
  await page.goto("/"+route);await expect(page.locator(selector).first()).toBeVisible();if(name==="hot-tag-comments"){await expect(page).toHaveURL(/#\/news$/);await page.locator(selector).first().click();await expect(page.locator(".ppw-hot-tag-news-post").first()).toBeVisible();}await page.evaluate(async()=>{await document.fonts.ready;await Promise.race([Promise.all([...document.images].filter(i=>i.loading==="eager"&&i.src.startsWith(location.origin)).map(i=>i.decode().catch(()=>{}))),new Promise(resolve=>setTimeout(resolve,1200))]);window.scrollTo(0,0);});
  await page.evaluate(()=>{(document.activeElement as HTMLElement|null)?.blur();});
  const tab=page.locator(".ppw-v22-world-tabs").first().locator("a").first();
  await expect(tab).toHaveCSS("font-size","12px");
  const wrapped=await page.locator(".ppw-v22-world-tabs a").evaluateAll(links=>links.some(link=>{const r=document.createRange();r.selectNodeContents(link);return r.getClientRects().length>1;}));expect(wrapped,name+" navigation wraps").toBe(false);
  if(name==="industry"){
   const heading=page.getByRole("heading",{name:"Promotion landscape"});
   await expect(heading).toHaveCSS("font-size","19px");
   const lines=await heading.evaluate(h=>{const r=document.createRange();r.selectNodeContents(h);return r.getClientRects().length;});expect(lines).toBe(1);
  }
  if(name==="industry"||name==="broadcasts")await expect(page.locator(".ppw-industry-company-crest-img img").first()).toBeVisible();
  if(name==="ratings-war")await expect(page.locator(".ppw-v22-ratings-crest img")).toBeVisible();
  if(name==="broadcasts"){
   const firstBroadcast=page.locator(".ppw-v22-broadcast-identity").first();
   await expect(firstBroadcast).toContainText("Results available");
   await expect(firstBroadcast).not.toContainText("0.10 rating");
   await page.evaluate(()=>localStorage.setItem("ppw-ringside:v1:"+JSON.stringify(["world","owner","show0"]),
    JSON.stringify({revealed:1,full:true})));
   await page.reload();
   await expect(firstBroadcast).toContainText("TV · 0.10 rating");
   const title=await page.getByRole("heading",{name:"Broadcasts",exact:true}).boundingBox();const measured=await page.evaluate(()=>["#account","#game","#game>.ppw-workspace",".ppw-v22-broadcast-head",".ppw-v22-broadcast-head h1"].map(s=>{const n=document.querySelector(s)!;const c=getComputedStyle(n);const r=n.getBoundingClientRect();return {s,y:r.y,height:r.height,padding:c.padding,margin:c.margin,display:c.display,position:c.position,transform:c.transform,justifyContent:c.justifyContent,gap:c.gap};}));console.log("V22 broadcast layout",JSON.stringify(measured));await info.attach("broadcast-layout.json",{body:JSON.stringify(measured,null,2),contentType:"application/json"});await page.screenshot({path:info.outputPath("broadcasts-actual.png"),animations:"disabled"});expect(title?.y).toBeLessThan(130);
  }
  await page.screenshot({path:info.outputPath(name+"-actual.png"),animations:"disabled"});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),name).toBeLessThanOrEqual(1);
 }
});

test("the closest AI gives way to human rivals and all four other managers can be selected",async({page})=>{
 await page.setViewportSize({width:320,height:844});
 let activeHumans=0;
 const company=(promotionId:string,name:string,mediaReach:number,rank:number,isYours=false,humanControlled=false)=>({
  promotionId,name,mediaReach,rank,isYours,humanControlled,managementMode:humanControlled?"HUMAN":"AI",
  tier:"INDEPENDENT",recentShowCount:0,publishedForm:{shows:0,crowd:null}
 });
 await page.route("**/api/session",r=>r.fulfill({json:{worldId:"world",playerId:"owner",csrfToken:"opaque",
  overview:{...overview,promotion:{...overview.promotion,id:"promotion-009",name:"Northstar Pro"}},
  availablePromotions:[]}}));
 await page.route("**/api/card",r=>r.fulfill({json:{
  worldName:"PPW",year:1,week:38,phase:"OPEN",ownPromotionId:"promotion-009",ownPromotionName:"Northstar Pro",
  promotions:[company("promotion-012","Northstar Championship Wrestling",37,1),
   company("promotion-009","Northstar Pro",35,2,true,true),
   company("promotion-010","Crown Pro",33,3,false,activeHumans>=1),
   company("promotion-011","Revolution Championship Wrestling",27,4,false,activeHumans>=2),
   company("promotion-013","Apex Alliance",24,5,false,activeHumans>=3),
   company("promotion-014","Fourth Rival Promotion",20,6,false,activeHumans>=4)],
  broadcasts:[],headlines:[]
 }}));
 await page.goto("/#/industry");
 const comparison=page.getByRole("region",{name:"Competitive landscape"});
 await expect(comparison).toContainText("Northstar Championship Wrestling");
 await expect(comparison).toContainText("AI promotion");
 activeHumans=1;await page.reload();
 await expect(comparison).toContainText("Crown Pro");
 await expect(comparison).toContainText("Human manager");
 activeHumans=4;await page.reload();
 for(const name of ["Revolution Championship Wrestling","Apex Alliance","Fourth Rival Promotion","Crown Pro"]){
  const picker=comparison.getByRole("button",{name:/Human rival · /});
  await picker.click();
  await page.getByRole("dialog",{name:"Human rival"}).getByRole("button",{name,exact:true}).click();
  await expect(comparison.locator(".ppw-public-pair")).toContainText(name);
  await expect(picker).toBeFocused();
 }
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
});
