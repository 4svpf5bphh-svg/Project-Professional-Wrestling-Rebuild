import {readdirSync} from "node:fs";
import {test,expect} from "@playwright/test";
import {mkdirSync} from "node:fs";
import {openDisclosure} from "../fixtures/browser-details.js";
const images="test-results/presentation-screenshots";
mkdirSync(images,{recursive:true});

/** Self-contained rendered visual QA; no world writes, no production credentials. */
const overview={world:{revision:4,name:"Genesis",year:1,week:5,phase:"OPEN",
 nextLockEpoch:Date.now()/1000+5000,serverEpoch:Date.now()/1000},
 membership:"ACTIVE",promotion:{id:"aew",name:"AEW",tier:"GLOBAL",cash:5000000,
 debt:0,lastWeeklyNet:null,financialDistress:"HEALTHY"}};
const session={worldId:"genesis",playerId:"owner",csrfToken:"secret",
 overview,availablePromotions:[]};
const person=(personId:string,name:string,division:"MEN"|"WOMEN"="MEN")=>({
 personId,name,division,popularity:79,recognition:75,momentum:80,
 inRingQuality:78,matchCraft:82,presentation:76
});
for(const width of [320,390]){
 test("iPhone "+width+"px: cached wrestler cards keep a portrait well after image failure and never overlap text",async({page},testInfo)=>{
  await page.setViewportSize({width,height:844});
  const calls:string[]=[];
  await page.route("**/api/session",route=>route.fulfill({json:session}));
  await page.route("**/commons.wikimedia.org/**",route=>route.fulfill({status:404,body:""}));
  await page.route("**/api/card",route=>{
   const method=String(route.request().postDataJSON().method);calls.push(method);
   return route.fulfill({json:method==="tagTeams"?{
    year:1,week:5,worldRevision:4,canEdit:true,roster:[
     person("joe","Samoa Joe"),person("unpictured","Unpictured Wrestler","WOMEN")],teams:[]
   }:{}});
  });
  await page.goto("/#/teams");
  const cards=page.locator(".ppw-pair-picks .ppw-wrestler-card");
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(0)).toHaveAttribute("data-portrait","unavailable");
  await expect(cards.nth(1)).toHaveAttribute("data-portrait","unavailable");
  await expect(page.locator(".ppw-wrestler-media")).toHaveCount(2);
  for(const card of await cards.all()){
   const boxes=await card.evaluate(el=>{
    const rect=(query:string)=>{
     const r=el.querySelector(query)?.getBoundingClientRect();
     return r?{top:r.top,bottom:r.bottom,left:r.left,right:r.right,width:r.width,height:r.height}:null;
    };
    return {media:rect(".ppw-wrestler-media"),name:rect(".ppw-wrestler-name"),
      copy:rect(".ppw-wrestler-copy"),card:el.getBoundingClientRect().width};
   });
   expect(boxes.media?.width).toBeGreaterThan(40);
   expect(boxes.name?.left??0).toBeGreaterThan((boxes.media?.right??0)-1);
   expect(boxes.copy?.width).toBeGreaterThan(70);
   expect(boxes.card).toBeLessThanOrEqual(width);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  await testInfo.attach("wrestler-fallback-"+width,{
   body:await page.screenshot({fullPage:true}),contentType:"image/png"});
  await page.screenshot({path:images+"/wrestler-fallback-"+width+".png",fullPage:true});
  expect(calls).toEqual(["tagTeams"]);
 });
 test("iPhone "+width+"px: compact TV and PPV names fit the calendar and actions",async({page},testInfo)=>{
  await page.setViewportSize({width,height:844});
  const weekly={seriesId:"dynamite",name:"AEW Dynamite",role:"FLAGSHIP",eventType:"REGULAR",
   cadenceWeeks:1,anchorWeek:0,importance:70,active:true};
  const ppv={seriesId:"all-in",name:"All In",role:"PREMIUM",eventType:"MAJOR",
   cadenceWeeks:52,anchorWeek:4,importance:97,active:true};
  const requests:string[]=[];
  await page.route("**/api/session",route=>route.fulfill({json:session}));
  await page.route("**/api/card",route=>{
   const method=String(route.request().postDataJSON().method);requests.push(method);
   return route.fulfill({json:method==="calendar"?{promotionId:"aew",promotionName:"AEW",
    year:1,week:5,worldRevision:4,canEdit:false,series:[weekly,ppv],bookings:[],
    weeks:[{year:1,week:5,offset:0,shows:[weekly,ppv]}],worldWeeks:[]}:{}});
  });
  await page.goto("/#/calendar");
  await expect(page.locator(".ppw-calendar-event-art")).toHaveCount(0);
  const cards=page.locator(".ppw-calendar-event-compact");
  await expect(cards).toHaveCount(2);
  await expect(cards.locator(".ppw-calendar-compact-title"))
   .toHaveText(["AEW Dynamite","All In"]);
  await expect(page.locator(".ppw-calendar-artwork-shell")).toHaveCount(0);
  const heights=await cards.evaluateAll(nodes=>
   nodes.map(n=>n.getBoundingClientRect().height));
  expect(heights.every(h=>h>=35&&h<200),
   "A compact seven-day agenda must not render giant repeated posters").toBe(true);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  await testInfo.attach("event-calendar-"+width,{
   body:await page.screenshot({fullPage:true}),contentType:"image/png"});
  await page.screenshot({path:images+"/event-calendar-"+width+".png",fullPage:true});
  expect(requests).toEqual(["calendar"]);
 });
}
test("Backstage keeps the directory dock and hides it in conversation, with a direct exit to the previous desk",async({page},testInfo)=>{
 await page.setViewportSize({width:390,height:844});
 const roster={view:"ROSTER",year:1,week:5,worldRevision:4,canEdit:true,
  hasMore:false,currentWeekIndex:4,people:[]};
 const contact={personId:"ada",name:"Ada Stone",isCurrent:true,morale:67,momentum:58,
  lastMessage:null,latestIncoming:{request_id:"c-1",kind:"CONTRACT",status:"PENDING",
   created_week_index:4,read_week_index:4,archived:false}};
 const backstage={personId:"ada",personName:"Ada Stone",roster:[contact],
  worldYear:1,worldWeek:5,worldRevision:4,canEdit:false,
  persona:{personaName:"Ada Stone",gimmickId:"AUTHENTIC",primaryStyle:"TECHNICAL",
   secondaryStyle:null,signatureMoves:[],finishingMoves:[]},
  recentRequests:[],documentedAlternates:[],history:[],archetypes:[],
  nextPitchWeek:0,conversations:[]};
 const calls:string[]=[];
 await page.route("**/api/session",route=>route.fulfill({json:session}));
 await page.route("**/api/card",route=>{
  const req=route.request().postDataJSON();calls.push(String(req.method));
  return route.fulfill({json:req.method==="wrestlerDirectory"?roster:
   req.method==="backstage"?req.personId?backstage:{...backstage,personId:null,personName:"",persona:null}:{}});
 });
 await page.goto("/#/roster");
 await expect(page.getByRole("heading",{name:"My Roster"})).toBeVisible();
 await page.getByRole("button",{name:"More",exact:true}).click();
 await page.getByRole("dialog",{name:"More"}).getByRole("button",{name:/^Backstage,/}).click();
 await expect(page.getByRole("dialog",{name:"More"})
  .getByRole("link",{name:"Backstage",exact:true})).toBeVisible();
 // Backstage must remember the previous desk when leaving on mobile.
 await page.getByRole("dialog",{name:"More"}).getByRole("link",{name:"Backstage",exact:true}).click();
 await expect(page).toHaveURL(/#\/backstage$/);
 const menu=page.getByRole("button",{name:"More",exact:true});
 await expect(menu).toBeVisible();
 await expect(page.getByRole("button",{name:"Leave Backstage"})).toBeVisible();
 await openDisclosure(page,".ppw-backstage-secondary");
 await page.getByRole("button",{name:"Unread",exact:true}).click();
 await page.getByRole("button",{name:"People",exact:true}).click();
 const search=page.getByRole("searchbox",{name:"Search Backstage people"});
 await expect(search).toBeFocused();
 await expect(menu).toBeHidden();
 await search.blur();
 await expect(menu).toBeVisible();
 await page.getByRole("button",{name:"Back to messages"}).click();
 const views=page.getByRole("navigation",{name:"Backstage inbox views"});
 await expect(views.getByRole("button")).toHaveText(["All messages","Action Needed","Archive"]);
 await expect(page.getByRole("navigation",{name:"Backstage messages and contacts"}).getByRole("button"))
  .toHaveText(["Inbox","People","Promises","Locker Room"]);
 await openDisclosure(page,".ppw-backstage-secondary");
 const channels=page.locator(".ppw-backstage-secondary");
 await expect(channels.getByRole("button",{name:"Rivalries",exact:true})).toBeVisible();
 await channels.getByRole("button",{name:"Scouting",exact:true}).click();
 await expect(page.getByRole("button",{name:"Scouting",exact:true})).toHaveClass(/ppw-persona-selected/);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
  .toBeLessThanOrEqual(1);
 await page.getByRole("button",{name:"Unread",exact:true}).click();
 await expect(page.getByRole("button",{name:"Unread",exact:true})).toHaveClass(/ppw-persona-selected/);
 await views.getByRole("button",{name:"All messages",exact:true}).click();
 const replyStatus=page.locator(".ppw-messenger-inbox .ppw-messenger-awaiting").first();
 await expect(replyStatus).toBeVisible();
 await expect(replyStatus).toHaveCSS("color","rgb(233, 255, 245)");
 await expect(replyStatus).toHaveCSS("background-color","rgb(40, 96, 79)");
 await page.locator(".ppw-backstage-contact").first().click();
 await expect(page.getByLabel("Conversation with Ada Stone")).toBeVisible();
 await expect(menu).toBeHidden();
 await page.getByRole("button",{name:"Back to messages"}).click();
 await expect(page.locator(".ppw-messenger-inbox")).toBeVisible();
 await testInfo.attach("backstage-inbox",{
  body:await page.screenshot({fullPage:true}),contentType:"image/png"});
 await page.screenshot({path:images+"/backstage-inbox-390.png",fullPage:true});
 await page.getByRole("button",{name:"Leave Backstage"}).click();
 await expect(page).toHaveURL(/#\/roster$/);
 await expect(menu).toBeVisible();
 expect(calls.filter(x=>x==="backstage")).toHaveLength(2);
});

for(const width of [320,390]){
 test("iPhone "+width+"px: World home stays readable and retains its existing protected navigation",async({page})=>{
  await page.setViewportSize({width,height:844});
  await page.route("**/api/session",route=>route.fulfill({json:session}));
  await page.route("**/api/card",route=>route.fulfill({json:overview}));
  await page.goto("/#/home");
  await expect(page.locator(".ppw-home-phase-tag")).toBeVisible();
  if(await page.getByRole("button",{name:/Skip intro/}).isVisible().catch(()=>false))
   await page.getByRole("button",{name:/Skip intro/}).click();
  const menu=page.getByRole("button",{name:"More",exact:true});
  await expect(menu).toBeVisible();
  const bounds=await page.evaluate(()=>{
   const nav=document.querySelector(".ppw-bottom-tab")!.getBoundingClientRect();
   const head=document.querySelector(".ppw-account-banner")!.getBoundingClientRect();
   return {nav:{top:nav.top,bottom:nav.bottom,width:nav.width},
    head:{top:head.top,bottom:head.bottom}};
  });
  expect(bounds.nav.width).toBeGreaterThanOrEqual(44);
  expect(bounds.nav.width).toBeGreaterThanOrEqual(44);
  expect(bounds.nav.top).toBeGreaterThan(bounds.head.bottom);
  expect(bounds.nav.bottom).toBeGreaterThan(bounds.head.bottom);
  await menu.click();
  await expect(page.getByRole("dialog",{name:"More"})).toBeVisible();
  await page.locator(".ppw-nav-drawer-close").click();

  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
   .toBeLessThanOrEqual(1);
  const logo=page.locator(".ppw-home-promotion-mark[data-logo-ready=true] > .ppw-authentic-promotion-logo");
  if(await logo.count()){
   const bounds=await logo.evaluate(el=>{
    const image=el.getBoundingClientRect();
    const hero=el.closest(".ppw-home-hero")!.getBoundingClientRect();
    const container=el.parentElement!.getBoundingClientRect();
    return {left:image.left,right:image.right,top:image.top,bottom:image.bottom,
     heroLeft:hero.left,heroRight:hero.right,heroTop:hero.top,heroBottom:hero.bottom,
     containerLeft:container.left,containerRight:container.right};
   });
   expect(bounds.left).toBeGreaterThanOrEqual(bounds.heroLeft-1);
   expect(bounds.right).toBeLessThanOrEqual(bounds.heroRight+1);
   expect(bounds.left).toBeGreaterThanOrEqual(bounds.containerLeft-1);
   expect(bounds.right).toBeLessThanOrEqual(bounds.containerRight+1);
  }
  await page.screenshot({path:images+"/home-"+width+".png",fullPage:true});
 });
}

test("iPhone retains readable authentic promotion identity without an extra calendar image fetch",async({page})=>{
 await page.setViewportSize({width:320,height:700});
 await page.route("**/api/session",route=>route.fulfill({json:session}));
 await page.route("**/commons.wikimedia.org/**",route=>route.fulfill({status:404,body:""}));
 const a={seriesId:"a",name:"AEW Dynamite",role:"FLAGSHIP",eventType:"REGULAR",
   cadenceWeeks:1,anchorWeek:0,importance:72,active:true};
 await page.route("**/api/card",route=>route.fulfill({json:{
  promotionId:"aew",promotionName:"AEW",year:1,week:5,worldRevision:4,
  canEdit:false,series:[a],bookings:[],worldWeeks:[],weeks:[
   {year:1,week:5,offset:0,shows:[a]}]}}));
 await page.goto("/#/calendar");
 const card=page.locator(".ppw-calendar-event-compact");
 await expect(card).toHaveCount(1);
 await expect(card).toHaveAttribute("data-event-promotion","aew");
 await expect(card.locator(".ppw-calendar-compact-title")).toHaveText("AEW Dynamite");
 await expect(page.locator(".ppw-calendar-owner-mark")).toHaveCount(0);
 await expect(page.locator(".ppw-calendar-event-art")).toHaveCount(0);
 const dimensions=await card.locator(".ppw-calendar-compact-title").evaluate(n=>({
  width:n.getBoundingClientRect().width,visible:getComputedStyle(n).display!=="none",
  label:getComputedStyle(n).fontSize
 }));
 expect(dimensions.width).toBeGreaterThan(100);
 expect(dimensions.visible).toBe(true);
 expect(dimensions.label).not.toBe("0px");
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
 await page.screenshot({path:images+"/logo-fallback-320.png",fullPage:true});
});

test("Championship visual acceptance: clear text-first women, singles, tag and secondary titles",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.route("**/api/session",route=>route.fulfill({json:session}));
 const definitions=[
  {championshipId:"world",name:"World Heavyweight Championship",division:"SINGLES",status:"ACTIVE",prestige:96},
  {championshipId:"women",name:"Women's Championship",division:"SINGLES",status:"ACTIVE",prestige:88},
  {championshipId:"tag",name:"World Tag Team Championship",division:"TAG",status:"ACTIVE",prestige:85},
  {championshipId:"secondary",name:"Intercontinental Championship",division:"SINGLES",status:"ACTIVE",prestige:76}
 ] as const;
 await page.route("**/api/card",route=>route.fulfill({json:{
  worldName:"Genesis",year:1,week:5,viewerPromotionId:"wwe",
  titles:definitions.map(d=>({...d,promotionId:"wwe",promotionName:"WWE",
   currentReignId:null,holderId:null,holderType:null,holderName:null,defenses:0}))
 }}));
 await page.goto("/#/championships");
 const names=page.locator(".ppw-belt-name");
 await expect(names).toHaveCount(4);
 await expect(names).toHaveText(["World Heavyweight Championship",
  "Women's Championship","World Tag Team Championship","Intercontinental Championship"]);
 const families=await page.locator(".ppw-belt-card").evaluateAll(
  cards=>cards.map(c=>(c as HTMLElement).dataset.titleFamily));
 expect(families).toEqual(["world","women","tag","secondary"]);
 await expect(page.locator(".ppw-belt-graphic")).toHaveCount(0);
 await expect(page.locator(".ppw-belt-plate")).toHaveCount(0);
 await page.screenshot({path:images+"/four-championship-variants-390.png",fullPage:true});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
});

test("all shipped championship and broadcast SVGs parse as real standalone images",async({page})=>{
 const urls=[
  ...readdirSync("apps/web/public/events").filter(s=>s.endsWith(".svg")).map(s=>"/events/"+s),
  ...readdirSync("apps/web/public/belts").filter(s=>s.endsWith(".svg")).map(s=>"/belts/"+s),
  ...readdirSync("apps/web/public/branding").filter(s=>s.endsWith(".svg")).map(s=>"/branding/"+s)
 ];
 await page.route("**/api/session",route=>route.fulfill({status:401,json:{error:"sign in"}}));
 await page.goto("/");
 const faults=await page.evaluate(async urls=>{
  const parser=new DOMParser();
  const bad:string[]=[];
  for(const url of urls){
   const response=await fetch(url);
   if(!response.ok){bad.push(url+" "+response.status);continue;}
   const xml=parser.parseFromString(await response.text(),"image/svg+xml");
   if(xml.querySelector("parsererror")||xml.documentElement.localName!=="svg")
    bad.push(url+" invalid SVG syntax");
  }
  return bad;
 },urls);
 expect(faults).toEqual([]);
 expect(urls.length).toBeGreaterThan(120);
});

test("player-created shows carry their real names in a compact PPV and TV calendar",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.route("**/api/session",route=>route.fulfill({json:session}));
 const weekly={seriesId:"player-tv",name:"Tuesday Thunder",role:"FLAGSHIP",
  eventType:"REGULAR",cadenceWeeks:1,anchorWeek:0,importance:76,active:true};
 const major={seriesId:"player-ppv",name:"Blood Moon Bash",role:"SPECIAL",
  eventType:"MAJOR",cadenceWeeks:52,anchorWeek:4,importance:92,active:true};
 await page.route("**/api/card",route=>route.fulfill({json:{
  promotionId:"aew",promotionName:"AEW",year:1,week:5,worldRevision:4,canEdit:false,
  series:[weekly,major],bookings:[],worldWeeks:[],
  weeks:[{year:1,week:5,offset:0,shows:[weekly,major]}]
 }}));
 await page.goto("/#/calendar");
 const cards=page.locator(".ppw-calendar-event");
 await expect(cards).toHaveCount(2);
 await expect(cards.nth(0).locator(".ppw-calendar-compact-title")).toHaveText("Tuesday Thunder");
 await expect(cards.nth(1).locator(".ppw-calendar-compact-title")).toHaveText("Blood Moon Bash");
 await expect(cards.locator(".ppw-calendar-event-art")).toHaveCount(0);
 await expect(cards.locator(".ppw-dynamic-event-heading")).toHaveCount(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
  .toBeLessThanOrEqual(1);
 await page.screenshot({path:images+"/named-custom-events-390.png",fullPage:true});
});

test("AEW compact Calendar does not request a redundant brand image",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.route("**/api/session",route=>route.fulfill({json:session}));
 const mockLogo='<svg xmlns="http://www.w3.org/2000/svg" width="200" height="92" viewBox="0 0 200 92"><rect width="200" height="92" fill="#000"/><text x="100" y="64" text-anchor="middle" fill="#fff" font-size="60" font-family="Arial Black,Arial" font-weight="900">AEW</text></svg>';
 await page.route("**/commons.wikimedia.org/**",route=>route.fulfill({
  status:200,contentType:"image/svg+xml",body:mockLogo}));
 const show={seriesId:"dynamite",name:"AEW Dynamite",role:"FLAGSHIP",
  eventType:"REGULAR",cadenceWeeks:1,anchorWeek:0,importance:70,active:true};
 await page.route("**/api/card",route=>route.fulfill({json:{
  promotionId:"aew",promotionName:"AEW",year:1,week:5,worldRevision:4,
  canEdit:false,series:[show],bookings:[],weeks:[{year:1,week:5,offset:0,shows:[show]}],
  worldWeeks:[]
 }}));
 await page.goto("/#/calendar");
 const card=page.locator(".ppw-calendar-event-compact");
 await expect(card).toHaveAttribute("data-event-promotion","aew");
 await expect(card.locator(".ppw-calendar-compact-title")).toHaveText("AEW Dynamite");
 await expect(page.locator(".ppw-calendar-owner-mark")).toHaveCount(0);
 await expect(page.locator(".ppw-calendar-event-art")).toHaveCount(0);
 await page.screenshot({path:images+"/real-aew-logo-compositing-390.png",fullPage:true});
});

test("WWE compact Calendar shows brand identity without an intrusive black-square logo",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.route("**/api/session",route=>route.fulfill({json:{...session,
  overview:{...session.overview,promotion:{...session.overview.promotion,
   id:"wwe",name:"WWE"}}}}));
 const blackField='<svg xmlns="http://www.w3.org/2000/svg" width="200" height="92" viewBox="0 0 200 92"><rect width="200" height="92" fill="#000"/><text x="100" y="65" text-anchor="middle" fill="#fff" font-size="60" font-family="Arial Black,Arial" font-weight="900">WWE</text></svg>';
 await page.route("**/commons.wikimedia.org/**",route=>route.fulfill({
  status:200,contentType:"image/svg+xml",body:blackField}));
 const show={seriesId:"raw",name:"WWE Raw",role:"FLAGSHIP",eventType:"REGULAR",
  cadenceWeeks:1,anchorWeek:0,importance:76,active:true};
 await page.route("**/api/card",route=>route.fulfill({json:{
  promotionId:"wwe",promotionName:"WWE",year:1,week:5,worldRevision:4,
  canEdit:false,series:[show],bookings:[],weeks:[{year:1,week:5,offset:0,shows:[show]}],
  worldWeeks:[]
 }}));
 await page.goto("/#/calendar");
 const card=page.locator(".ppw-calendar-event-compact");
 await expect(card).toHaveAttribute("data-event-promotion","wwe");
 await expect(card.locator(".ppw-calendar-compact-title")).toHaveText("WWE Raw");
 await expect(page.locator(".ppw-calendar-owner-mark")).toHaveCount(0);
 await expect(page.locator(".ppw-calendar-event-art")).toHaveCount(0);
 await page.screenshot({path:images+"/real-wwe-logo-compositing-390.png",fullPage:true});
});
