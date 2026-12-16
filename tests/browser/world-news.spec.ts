import {test,expect} from "@playwright/test";
import {mockSignedSession,revisionPath} from "../fixtures/browser-session.js";
const overview={world:{revision:4,name:"PPW",year:2,week:7,phase:"OPEN",
 nextLockEpoch:Date.now()/1000+6000,serverEpoch:Date.now()/1000},
 membership:"ACTIVE",promotion:{id:"human",name:"Human Pro",tier:"LOCAL",
 cash:1000000,debt:0,lastWeeklyNet:10,financialDistress:"HEALTHY"}};
function assertUnique(texts:string[]){const keys=texts.map(t=>t.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu," ").trim());expect(new Set(keys).size).toBe(keys.length);}
const session={worldId:"world",playerId:"owner",csrfToken:"opaque",overview,
 availablePromotions:[]};
const signedRevision={worldId:session.worldId,playerId:session.playerId,
 promotionId:overview.promotion.id,year:2,week:7,revision:4};
test("iPhone World News awards, official and dirt sheets render on demand and never spill plans",async({page},testInfo)=>{
 await page.setViewportSize({width:390,height:844});
 const calls:string[]=[];
 await page.addInitScript(({worldId,playerId})=>{
  localStorage.setItem("ppw-ringside:v1:"+JSON.stringify([worldId,playerId,"s1"]),
   JSON.stringify({revealed:2,full:true}));
 },session);
 await mockSignedSession(page,session);
 await page.route("**/api/card",route=>{
  const method=String(route.request().postDataJSON().method);
  calls.push(method);
  if(method==="industry")return route.fulfill({json:{
   worldName:"PPW",year:2,week:7,worldRevision:4,phase:"OPEN",nextLockEpoch:Date.now()/1000+6000,
   ownPromotionId:"human",ownPromotionName:"Human Pro",
   promotions:[],headlines:[
    {id:"stage-1",kind:"CAREER_STAGE_CHANGED",year:2,week:6,
     personId:"a",personName:"Maya Storm",careerStage:"SPECIAL_ATTRACTION",
     fromStage:"VETERAN",promotionName:null},
    {id:"retire-1",kind:"WRESTLER_RETIRED",year:2,week:6,
     personId:"b",personName:"Alex Rook",careerStage:null,fromStage:null,
     promotionName:null}],broadcasts:[]}});
  if(method==="programmes")return route.fulfill({json:{
   year:2,week:7,worldRevision:4,canEdit:true,
   people:[{kind:"PERSON",refId:"a",name:"Alice"}],
   teams:[],championships:[],programmes:[]}});
  if(method==="industryNews")return route.fulfill({json:{
   voices:[{year:2,week:6,showId:"s1",showName:"Fight Night",
    promotionName:"Human Pro",headline:"Alice's night earns an official dispatch",
    summary:"Alice made her presence felt during the verified Fight Night show, giving the promotion an authoritative completed-week headline without disclosing anything about future booking."}],
   awards:[{year:2,week:6,kind:"MATCH",promotionId:"ai",
    promotionName:"AI Elite",showId:"s2",showName:"Final Clash",slotId:"m2",
    title:"Cara vs Drew",peopleNames:["Cara","Drew"],personIds:["c","d"],
    rating:4.75,ratingUnit:"STARS"},
    {year:2,week:6,kind:"ANGLE",promotionId:"human",promotionName:"Human Pro",
    showId:"s1",showName:"Fight Night",slotId:"a1",title:"Alice — Turn",
    peopleNames:["Alice"],personIds:["a"],rating:88,ratingUnit:"CROWD"}],
   annualAwards:[{year:1,week:37,kind:"MATCH",promotionId:"ai",
    promotionName:"AI Elite",showId:"last-year",showName:"World Classic",
    slotId:"m1",title:"Great Match of the Year",rating:5,ratingUnit:"STARS"}],
   stories:[{year:2,week:6,id:"match:s2:m2",desk:"OFFICIAL",certainty:"CONFIRMED",
    promotionId:"ai",promotionName:"AI Elite",showId:"s2",
    title:"A certified classic",summary:"4.75 star match",sourceKind:"MATCH"},
    {year:2,week:6,id:"angle:s1:a1",desk:"OFFICIAL",certainty:"CONFIRMED",
    promotionId:"human",promotionName:"Human Pro",showId:"s1",
    title:"Alice turns at Fight Night",summary:"The crowd witnessed her change of course.",sourceKind:"ANGLE"},
    {year:2,week:6,id:"broadcast:network:BROADCAST_TV:warning:s3",
     desk:"OFFICIAL",certainty:"CONFIRMED",
     promotionId:"human",promotionName:"Human Pro",showId:"s1",
     title:"BBS Sports demands better television from Human Pro",
     summary:'Three certified broadcast misses. BBS Sports responded: "Three misses. The board expects a credible turnaround." The signed deal continues.',
     sourceKind:"EVENT"},
    {year:2,week:6,id:"s1",desk:"DIRT",certainty:"SPECULATION",
    promotionId:"human",promotionName:"Human Pro",showId:"s1",
    title:"Creative shake-up?",summary:"No plans have been confirmed.",sourceKind:"CROWD"},
    {year:2,week:6,id:"wild:s1",desk:"DIRT",certainty:"SPECULATION",
    promotionId:"human",promotionName:"Human Pro",showId:"s1",
    title:"Did Alice walk out after Fight Night? Conflicting sources",
    summary:"One anonymous claim alleges a departure. A competing account denies it. No backstage incident has been established.",
    sourceKind:"EVENT"}]
  }});
  return route.fulfill({json:method==="overview"?overview:{}});
 });
 await page.goto("/#/news");
 await expect(page.getByRole("heading",{name:"World News"})).toHaveCount(0);
 await expect(page.getByText("PPW Rebuild Genesis")).toHaveCount(0);
 await expect(page.getByRole("button",{name:"Promotions"})).toHaveCount(0);
 // Opening the News root fetches the weekly public desk once.
 await page.getByRole("button",{name:"Official News"}).click();
 const officialMark=page.locator(".ppw-news-official .ppw-news-masthead-art");
 await expect(officialMark).toBeVisible();
 await expect(officialMark).toHaveAttribute("src","/branding/arena-pulse/wire.webp");
 await expect.poll(()=>officialMark.evaluate(img=>(img as HTMLImageElement).naturalWidth)).toBeGreaterThanOrEqual(760);
 for(const kind of ["match","angle"]){
  const poster=page.locator('.ppw-news-poster[data-kind="'+kind+'"]');
  const art=poster.locator("img.ppw-legacy-artwork");
  await expect(art).toHaveCount(1);
  await expect(art).toHaveAttribute("src","/branding/arena-pulse/weekly-"+kind+".webp");
  await art.scrollIntoViewIfNeeded();
  await expect(art).toBeVisible();
  await expect.poll(()=>art.evaluate(img=>(img as HTMLImageElement).naturalWidth)).toBe(1440);
  await expect(art).toHaveCSS("object-fit","cover");
  await expect(poster).not.toHaveCSS("background-image",/award-(match|angle)\.webp/);
 }
 await expect(page.getByText("MATCH OF THE WEEK")).toBeVisible();
 await expect(page.getByText("ANGLE OF THE WEEK")).toBeVisible();
 await expect(page.getByText("4.75 ★")).toBeVisible();
 await expect(page.getByText("88/100 CROWD")).toBeVisible();
 await expect(page.locator('.ppw-news-poster[data-kind="angle"]')
  .getByRole("button",{name:"Read completed show"})).toBeVisible();
 await expect(page.locator('.ppw-news-poster[data-kind="match"]')
  .getByRole("button",{name:"Read completed show"}),"AI promotions do not expose private card detail through human awards").toHaveCount(0);
 await expect(page.locator(".ppw-news-story-title").filter({hasText:"A certified classic"})).toBeVisible();
 await expect(page.locator(".ppw-news-official .ppw-news-voices-heading"))
  .toHaveText("THE PROMOTION / POST-SHOW DISPATCHES");
 const dispatch=page.locator(".ppw-news-official .ppw-news-voice");
 await expect(dispatch).toHaveCount(1);
 await expect(dispatch).toContainText("Alice's night earns an official dispatch");
 await expect(dispatch).toContainText("Fight Night");
 await expect(dispatch.getByRole("button",{name:"Read the completed show"})).toBeVisible();
 await expect(page.locator(".ppw-news-official")).not.toContainText("GROQ");
 await page.locator(".ppw-news-official").screenshot({
  path:testInfo.outputPath("phase45-official-news-390.png")});

 const officialThread=page.locator(".ppw-news-official .ppw-news-story").filter({hasText:"A certified classic"}).locator(".ppw-hot-tag-thread");
 await officialThread.locator("summary").click();
 const comment=officialThread.locator(".ppw-hot-tag-news-copy p").first();
 await expect(comment).toBeVisible();
 await expect(comment).toHaveCSS("color","rgb(230, 236, 248)");
 // A verified wrestler post plus a variable three-to-six fan reactions.
 const officialTotal=await officialThread.locator(".ppw-hot-tag-news-copy p").count();
 const editionFans=await page.locator(".ppw-news-official .ppw-hot-tag-news-post:not(.ppw-hot-tag-wrestler):not(.ppw-hot-tag-network) .ppw-hot-tag-news-copy p").allTextContents();
 assertUnique(editionFans);
 expect(officialTotal).toBeGreaterThanOrEqual(4);
 expect(officialTotal).toBeLessThanOrEqual(7);
 await expect(officialThread.locator(".ppw-hot-tag-wrestler")).toHaveCount(1);
 await expect(officialThread.locator(".ppw-hot-tag-wrestler")).toContainText("Cara");
 await expect(officialThread.getByRole("button",{name:"View wrestler dossier"})).toHaveCount(1);
 const networkBrief=page.locator(".ppw-news-official .ppw-news-brief").filter({hasText:"BBS Sports demands better television"});
 await networkBrief.locator(":scope > summary").click();
 await expect(networkBrief.locator(".ppw-legacy-thumb")).toHaveAttribute("src",/news-industry-news\.webp$/);
 const networkThread=networkBrief.locator(".ppw-hot-tag-thread");
 await networkThread.locator("summary").click();
 const networkPost=networkThread.locator(".ppw-hot-tag-network");
 await expect(networkPost).toHaveCount(1);
 await expect(networkPost).toContainText("BBS Sports");
 await expect(networkPost).toContainText("Verified network");
 await expect(networkPost).toContainText("The board expects");
 // Certified broadcaster + varied, stable fan participation.
 const networkTotal=await networkThread.locator(".ppw-hot-tag-news-post").count();
 expect(networkTotal).toBeGreaterThanOrEqual(4);
 expect(networkTotal).toBeLessThanOrEqual(7);
 await expect(networkPost.getByRole("button",{name:"Develop programme"})).toHaveCount(0);
 await expect(page.getByText("Maya Storm becomes a special attraction")).toBeVisible();
 await expect(page.getByText("Alex Rook hangs up the boots")).toBeVisible();
 await expect(page.getByText(/Career stage: veteran → special attraction/)).toBeVisible();
 for(const width of [390,320]){
  await page.setViewportSize({width,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
   .toBeLessThanOrEqual(1);
 }
 await page.setViewportSize({width:390,height:844});
 await expect(page.locator(".ppw-news-annual")).toHaveCount(0);
 // The annual awards now have their own World destination.
 const poster=page.locator(".ppw-news-poster").first();
 const rect=await poster.boundingBox();
 expect(rect).not.toBeNull();
 expect(rect!.x).toBeGreaterThanOrEqual(0);
 expect(rect!.x+rect!.width).toBeLessThanOrEqual(391);
 await page.getByRole("button",{name:"Dirt Sheets"}).click();
 const dirtMark=page.locator(".ppw-news-dirt .ppw-news-masthead-art");
 await expect(dirtMark).toBeVisible();
 await expect(dirtMark).toHaveAttribute("src","/branding/arena-pulse/dirt.webp");
 await expect.poll(()=>dirtMark.evaluate(img=>(img as HTMLImageElement).naturalWidth)).toBeGreaterThanOrEqual(760);
 await page.locator(".ppw-news-dirt").screenshot({
  path:testInfo.outputPath("phase45-dirt-sheets-390.png")});

 await expect(page.locator(".ppw-news-story-title").filter({hasText:"Creative shake-up?"})).toBeVisible();
 await expect(page.getByText("Unconfirmed report",{exact:true})).toBeVisible();
 await expect(page.getByText("Unconfirmed gossip",{exact:true})).toBeVisible();
 await expect(page.locator(".ppw-dirt-outlet")).toHaveCount(2);
 await expect(page.locator(".ppw-news-dirt")).toHaveCount(1);
 await expect(page.locator(".ppw-news-dirt .ppw-news-voice"),
  "Owner's certified report does not appear in unverified Dirt Sheets").toHaveCount(0);
 await expect(page.getByText("Fictional in-game wrestling reporting.",{exact:false})).toHaveCount(0);
 await expect(page.locator(".ppw-news-story-title").filter({hasText:"Did Alice walk out after Fight Night"})).toBeVisible();
 const threads=page.locator(".ppw-news-dirt .ppw-hot-tag-thread");
 await expect(threads).toHaveCount(2);
 await threads.first().locator("summary").click();
 await expect(threads.first().locator(".ppw-hot-tag-brand")).toContainText("HOT TAG");
 // Dirt Sheet comments vary naturally, but never invent verified accounts.
 const dirtTotal=await threads.first().locator(".ppw-hot-tag-news-post").count();
 expect(dirtTotal).toBeGreaterThanOrEqual(3);
 expect(dirtTotal).toBeLessThanOrEqual(6);
 await expect(threads.locator(".ppw-hot-tag-wrestler"),
  "Unverified reports must never impersonate an official wrestler account").toHaveCount(0);
 await expect(threads.first().locator(".ppw-hot-tag-brand")).toContainText("Tag in. Sound off.");
 for(const width of [320,390]){
  await page.setViewportSize({width,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
   .toBeLessThanOrEqual(1);
 }
 await expect(page.locator(".ppw-news-wild-theory")).toHaveCount(1);
 await expect(page.getByText("A certified classic")).toHaveCount(0);
 await expect(page.getByText("SECRET PRIVATE CONTRACT")).toHaveCount(0);
 await page.getByRole("button",{name:"Official News"}).click();
 expect(calls).toEqual(["industry","industryNews","industryNews"]);
  await expect(page.getByRole("button",{name:"Hot Tag",exact:true})).toHaveCount(0);
  await expect(page.locator(".ppw-news-official .ppw-hot-tag-thread").first()).toBeVisible();
  expect(calls).toEqual(["industry","industryNews","industryNews"]);
 // The owned, certified angle opens the regular creative desk with the
 // real wrestler selected. Rival-company posts never grant this action.
 const owned=page.locator(".ppw-news-official .ppw-news-story").filter({hasText:"Alice turns at Fight Night"}).locator(".ppw-hot-tag-thread");
 await owned.locator("summary").click();
 await expect(owned.locator(".ppw-hot-tag-wrestler")).toContainText("Alice");
 await expect(officialThread.getByRole("button",{name:"Develop programme"})).toHaveCount(0);
 await owned.getByRole("button",{name:"Develop programme"}).click();
 await expect(page).toHaveURL(/#\/programmes$/);
 await expect(page.locator(".ppw-programme-create-fold")).toHaveAttribute("open","");
 await expect(page.getByRole("button",{name:/^Side [AB] participant/}).first())
  .toContainText("Alice");
 expect(calls).toEqual(["industry","industryNews","industryNews","programmes"]);
});

test("World News reuses one edition until the signed revision changes or access fails",async({page})=>{
 const calls:string[]=[];
 let revision=4,week=7,probeStatus=200;
 await page.clock.install();
 await page.route("**/api/session",route=>{
  calls.push("session");
  return probeStatus===403?route.fulfill({status:401,json:{error:"Sign in required"}}):
   route.fulfill({json:session});
 });
 await page.route(revisionPath,route=>{
  calls.push("revision");
  return route.fulfill({status:probeStatus,json:probeStatus===200?
   {...signedRevision,revision,week}:{error:"World data unavailable"}});
 });
 await page.route("**/api/card",route=>{
  const method=String(route.request().postDataJSON().method);calls.push(method);
  return route.fulfill({json:method==="industry"?{
   worldName:"PPW",year:2,week,worldRevision:revision,phase:"OPEN",ownPromotionId:"human",
   ownPromotionName:"Human Pro",promotions:[],broadcasts:[],headlines:[]
  }:{
   latestEdition:{year:2,week:week-1},awards:[],annualAwards:[],voices:[],
   stories:[{year:2,week:week-1,id:"edition-"+week,desk:"OFFICIAL",certainty:"CONFIRMED",
    promotionId:"rival",promotionName:"Rival Pro",showId:"s1",
    title:"Certified edition "+(week-1),summary:"Verified results.",sourceKind:"EVENT"}]
  }});
 });
 const edition=(n:number)=>page.locator(".ppw-news-story-title").filter({hasText:"Certified edition "+n});
 const official=page.getByRole("button",{name:"Official News"});
 const dirt=page.getByRole("button",{name:"Dirt Sheets"});
 await page.goto("/#/news");
 await official.click();
 await expect(edition(6)).toBeVisible();
 expect(calls.splice(0)).toEqual(["session","industry","industryNews"]);

 await page.clock.fastForward(1501);
 await dirt.click();
 await expect(page.locator(".ppw-news-dirt")).toBeVisible();
 await expect(page.getByText(/No (?:fresh dirt-sheet stories|new rumours)/)).toBeVisible();
 expect(calls.splice(0)).toEqual(["revision","industryNews"]);
 await official.click();
 await expect(edition(6)).toBeVisible();
 expect(calls.splice(0)).toEqual([]);

 revision++;week++;
 // Concurrent foreground signals share the same in-flight check.
 const foreground=()=>page.evaluate(()=>{
  document.dispatchEvent(new Event("visibilitychange"));
  document.dispatchEvent(new Event("visibilitychange"));
 });
 await foreground();
 await expect(edition(7)).toBeVisible();
 await expect(edition(6)).toHaveCount(0);
 await expect(page.locator(".ppw-shell-brand small")).toContainText("Y2 W8");
 expect(calls.splice(0)).toEqual(["revision","industry","industryNews"]);

 revision++;week++;probeStatus=503;
 await foreground();
 await expect(edition(8)).toBeVisible();
 await expect(edition(7)).toHaveCount(0);
 expect(calls.splice(0)).toEqual(["revision","industry","industryNews"]);

 probeStatus=403;
 await page.clock.fastForward(1501);
 await dirt.click();
 await expect(page.getByRole("button",{name:"Sign in",exact:true})).toBeVisible();
 await expect(edition(8)).toHaveCount(0);
 await expect(page.locator(".ppw-industry")).toHaveCount(0);
 expect(calls).toEqual(["revision","session"]);
});

test("Final Bell uses the recorded MAJOR retirement flag and exact event id, never ordinary retirements",async({page})=>{
 const headlines=[
  {id:"retire-major",kind:"WRESTLER_RETIRED",year:2,week:6,personId:"star",personName:"Major Star",significance:"MAJOR"},
  {id:"retire-notable",kind:"WRESTLER_RETIRED",year:2,week:6,personId:"veteran",personName:"Local Veteran",significance:"NOTABLE"},
  {id:"retire-legacy",kind:"WRESTLER_RETIRED",year:2,week:6,personId:"legacy",personName:"Historic Veteran"}
 ];
 const calls:string[]=[];
 await mockSignedSession(page,session);
 await page.route("**/api/card",r=>{
  const method=String(r.request().postDataJSON().method);calls.push(method);
  return r.fulfill({json:method==="industry"?{
   worldName:"PPW",year:2,week:7,worldRevision:4,phase:"OPEN",ownPromotionId:"human",ownPromotionName:"Human Pro",
   promotions:[],broadcasts:[],headlines
  }:method==="industryNews"?{latestEdition:{year:2,week:6},awards:[],annualAwards:[],stories:[],voices:[]}:{}});
 });
 await page.route("**/cinematics/retirement.mp4",r=>r.abort());
 await page.goto("/#/news");
 await page.getByRole("button",{name:"Official News"}).click();
 const film=page.getByRole("button",{name:"Watch The Final Bell · Major Star"});
 await expect(film).toBeVisible();
 await expect(page.getByRole("button",{name:/Watch The Final Bell/})).toHaveCount(1);
 const before=calls.length;
 await film.click();
 await expect(page.getByText("Film unavailable · certified moment shown")).toBeVisible();
 await expect(film).toHaveCount(0);expect(calls.length).toBe(before);
 await page.getByRole("button",{name:"Dirt Sheets"}).click();
 await page.getByRole("button",{name:"Official News"}).click();
 await expect(page.getByText("Major Star hangs up the boots")).toBeVisible();
 await expect(film).toHaveCount(0);
});

for(const width of [320,390,430,1280]){
 test(`The Industry desk reports the coming era at ${width}px`,async({page},info)=>{
  await page.setViewportSize({width,height:840});
  const requests:string[]=[];
  await page.route("**/api/session",r=>r.fulfill({json:session}));
  await page.route("**/api/card",r=>{
   const method=r.request().postDataJSON().method;
   requests.push(method);
   if(method!=="industry")return r.fulfill({json:{stories:[],awards:[],annualAwards:[],voices:[]}});
   return r.fulfill({json:{worldName:"PPW",year:2,week:40,phase:"OPEN",nextLockEpoch:Date.now()/1000+6000,
    ownPromotionId:"human",ownPromotionName:"Human Pro",promotions:[],broadcasts:[],headlines:[],
    era:{current:{name:"Technical Renaissance",trend:"TECHNIQUE",start:0,end:103,climate:15},
     next:{name:"Rivalry Cycle",trend:"STORIES",start:104,end:259,climate:-15},history:[]}}});
  });
  await page.goto("/#/industry");
  const era=page.locator(".ppw-industry-era");
  await expect(era.getByRole("heading",{name:"Technical Renaissance",exact:true})).toBeVisible();
  await expect(era.getByText("Current audiences lean toward technical wrestling.",{exact:true})).toBeVisible();
  await expect(era.getByText("Through Year 2 · Week 52 · Expanding event demand",{exact:true})).toBeVisible();
  await expect(era.getByText("Next era · Rivalry Cycle · Year 3 · Week 1",{exact:true})).toBeVisible();
  expect(requests).toEqual(["industry"]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  await page.screenshot({path:info.outputPath("industry-era-"+width+".png"),fullPage:true});
 });
}

test("all approved news thumbnail labels fit their source aspect ratio in each desk",async({page})=>{
 test.setTimeout(60_000);
 const widths=[320,390,430,1280];
 const categories=[
  ["belt","TITLE","title-news"],["press:event","EVENT","press-room"],
  ["signing:one","EVENT","signing"],["injury:one","EVENT","injury-update"],
  ["return:one","EVENT","return"],["departure:one","EVENT","departure"],
  ["programme:official:one","ANGLE","programme-update"],
  ["broadcast:clash:one","EVENT","ratings-war"],["industry:one","EVENT","industry-news"],
  ["standard:one","EVENT","wire"]
 ] as const;
 const overview={world:{id:"world",name:"PPW",year:1,week:5,phase:"OPEN",revision:5},
  membership:"ACTIVE",promotion:{id:"owner-promotion",name:"Crown Wrestling",tier:"LOCAL",cash:10000}};
 const stories=categories.map(([id,sourceKind,category])=>({
  id,sourceKind,year:1,week:4,desk:"OFFICIAL",certainty:"CONFIRMED",
  promotionId:"owner-promotion",promotionName:"Crown Wrestling",showName:"Ascension",showId:"tv-4",
  title:"Published "+category,summary:"The certified World record carries this update.",
  editorial:{fans:["The crowd has something to say this week."]}
 }));
 await page.addInitScript(()=>{
  localStorage.setItem('ppw-ringside:v1:["world","owner","tv-4"]',JSON.stringify({revealed:2,full:true}));
 });
 await page.route("**/api/session",r=>r.fulfill({json:{
  overview,worldId:"world",playerId:"owner",csrfToken:"fixture",availablePromotions:[]
 }}));
 await page.route("**/api/card",r=>{
  const {method}=r.request().postDataJSON();
  return r.fulfill({json:method==="industryNews"?{
   latestEdition:{year:1,week:4},awards:[],stories:[...stories,{
    ...stories[0],id:"dirt:story",desk:"DIRT",certainty:"SPECULATION",title:"A change being discussed",
   }]
  }:{worldName:"PPW",year:1,week:5,phase:"OPEN",ownPromotionId:"owner-promotion",
   ownPromotionName:"Crown Wrestling",promotions:[],headlines:[],broadcasts:[]}});
 });
 for(const route of ["/#/news","/#/news/dirt"]){
  await page.goto(route);
  const names=route.endsWith("/dirt")?["dirt-sheets"]:[...categories.map(row=>row[2]),"hot-tag"];
  for(const name of names){
   const image=page.locator('img[src$="/news-'+name+'.webp"]').first();
   await image.evaluate(el=>{
    for(let ancestor=el.parentElement;ancestor;ancestor=ancestor.parentElement)
     if(ancestor instanceof HTMLDetailsElement)ancestor.open=true;
   });
   await image.scrollIntoViewIfNeeded();
   await expect.poll(()=>image.evaluate((el:HTMLImageElement)=>el.naturalWidth)).toBeGreaterThan(0);
   for(const width of widths){
    await page.setViewportSize({width,height:844});
    const media=await image.evaluate((el:HTMLImageElement)=>{
     const bounds=el.getBoundingClientRect();
     return {difference:Math.abs(bounds.width/bounds.height-el.naturalWidth/el.naturalHeight),
      width:bounds.width,left:bounds.left,right:bounds.right,fit:getComputedStyle(el).objectFit};
    });
    expect(media.width).toBeGreaterThan(80);
    expect(media.left).toBeGreaterThanOrEqual(0);
    expect(media.right).toBeLessThanOrEqual(width);
    expect(media.fit).toBe("contain");
    expect(media.difference).toBeLessThan(0.03);
   }
  }
 }
});
