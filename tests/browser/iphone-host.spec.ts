import {openDisclosure} from "../fixtures/browser-details.js";
import {mockSignedSession} from "../fixtures/browser-session.js";
import {test,expect} from "@playwright/test";
const overview={
 world:{revision:4,name:"Genesis",year:1,week:5,phase:"OPEN",
  nextLockEpoch:Date.now()/1000+5000,serverEpoch:Date.now()/1000},
 membership:"ACTIVE",promotion:{id:"aew",name:"AEW",tier:"GLOBAL",
  cash:5000000,debt:0,lastWeeklyNet:null,financialDistress:"HEALTHY"}
};
const current={worldId:"genesis",playerId:"test-owner",
 csrfToken:"opaque-browser-csrf",overview,availablePromotions:[]};
test("failed opening film falls back to approved splash and accessible Enter PPW at 320/390",async({page})=>{
 let filmAttempts=0;
 await page.route("**/cinematics/opening.mp4",route=>{filmAttempts++;return route.abort();});
 await page.route("**/api/session",route=>route.fulfill({json:current}));
 await page.route("**/api/card",route=>route.fulfill({json:
  route.request().postDataJSON().method==="overview"?overview:{}}));
 for(const width of [320,390]){
  await page.setViewportSize({width,height:844});
  await page.goto("/");
  const opening=page.locator(".ppw-launch-splash");
  await expect(opening).toBeVisible();
  await expect(opening.locator("img")).toHaveCount(1);
  await expect(opening.locator("button")).toHaveCount(1);
  expect(filmAttempts).toBe(width===320?1:2);
  await expect(page.getByRole("dialog",{name:"Entering PPW cinematic"})).toHaveCount(0);
  const art=opening.getByRole("img",{name:/PPW/});
  await expect(art).toHaveAttribute("src","/branding/arena-pulse/launch-logo.svg");
  await expect.poll(()=>art.evaluate(x=>(x as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  const full=await opening.boundingBox();
  expect(full).not.toBeNull();
  expect(full!.width).toBeGreaterThanOrEqual(width-1);
  expect(full!.height).toBeGreaterThanOrEqual(843);
  const logo=await art.boundingBox();
  expect(logo).not.toBeNull();
  expect(logo!.width).toBeLessThanOrEqual(width);
  await expect(opening.getByRole("button",{name:/Enter PPW/})).toBeVisible();
  const continueButton=opening.getByRole("button",{name:/Enter PPW/});
  const continueBounds=await continueButton.boundingBox();
  expect(continueBounds).not.toBeNull();
  expect(continueBounds!.height,"Enter PPW should fit on one line").toBeLessThan(60);
  expect(continueBounds!.width).toBeLessThanOrEqual(width-20);
  await expect(opening).not.toContainText("THE LIVING WRESTLING WORLD");
  await expect(opening.locator(".ppw-launch-logo")).toHaveCount(1);
  // Capture the fully faded-in composition, not the translucent first frame.
  await art.evaluate(async node=>{
   await Promise.all(node.getAnimations().map(animation=>animation.finished));
  });
  await expect(opening).toHaveCSS("opacity","1");
  await opening.screenshot({path:`test-results/phase45r-iphone-intro-${width}.png`});
  await opening.getByRole("button",{name:/Enter PPW/}).click();
  await expect(opening).toHaveCount(0);
  // The game's normal Home opens without a second intro for this session.
  await expect(page.locator(".ppw-home-phase-tag")).toBeVisible();
  await page.evaluate(()=>sessionStorage.clear());
 }
});

test("the real opening cinematic plays before the PPW splash and does not repeat",async({page},info)=>{
 test.setTimeout(60000);
 await page.setViewportSize({width:390,height:844});
 await page.route("**/api/session",route=>route.fulfill({json:current}));
 await page.route("**/api/card",route=>route.fulfill({json:
  route.request().postDataJSON().method==="overview"?overview:{}}));
 await page.goto("/");
 const film=page.getByRole("dialog",{name:"Entering PPW cinematic"});
 const opening=page.locator(".ppw-launch-splash");
 await expect(film).toBeVisible();
 await expect(opening).toHaveCount(0);
 const video=film.locator("video");
 await expect.poll(()=>video.evaluate(v=>{
  const clip=v as HTMLVideoElement;
  return clip.readyState>=2&&clip.currentTime>.05&&!clip.error;
 }),{timeout:10000}).toBe(true);
 expect(await video.evaluate(v=>(v as HTMLVideoElement).muted)).toBe(true);
 const bounds=await film.boundingBox();
 expect(bounds?.width).toBeGreaterThanOrEqual(389);
 expect(bounds?.height).toBeGreaterThanOrEqual(843);
 await page.screenshot({path:info.outputPath("opening-film-before-splash.png")});
 await expect(opening).toBeVisible({timeout:25000});
 await expect(film).toHaveCount(0);
 const enter=opening.getByRole("button",{name:/Enter PPW/});
 await expect(enter).toBeFocused();
 await enter.click();
 await expect(opening).toHaveCount(0);
 await expect(page.locator(".ppw-home-phase-tag")).toBeVisible();
 await page.reload();
 await expect(page.locator(".ppw-home-phase-tag")).toBeVisible();
 await expect(film).toHaveCount(0);
 await expect(opening).toHaveCount(0);
 await page.evaluate(()=>sessionStorage.clear());
 await page.reload();
 await expect(film).toBeVisible();
 await film.getByRole("button",{name:/Skip intro/}).click();
 await expect(opening).toBeVisible();
 await expect(film).toHaveCount(0);
 await opening.getByRole("button",{name:/Enter PPW/}).click();
 await expect(opening).toHaveCount(0);
});

test("reduced motion and disabled films respect player launch preferences",async({page})=>{
 let filmAttempts=0;
 await page.route("**/cinematics/opening.mp4",route=>{filmAttempts++;return route.abort();});
 await page.route("**/api/session",route=>route.fulfill({json:current}));
 await page.route("**/api/card",route=>route.fulfill({json:
  route.request().postDataJSON().method==="overview"?overview:{}}));
 await page.emulateMedia({reducedMotion:"reduce"});
 await page.goto("/");
 await expect(page.locator(".ppw-home-phase-tag")).toBeVisible();
 await expect(page.locator(".ppw-launch-splash,.ppw-cinematic-dialog")).toHaveCount(0);
 expect(filmAttempts).toBe(0);
 await page.emulateMedia({reducedMotion:"no-preference"});
 await page.evaluate(()=>localStorage.setItem(
  "ppw-cinematic-preference:"+JSON.stringify(["genesis","test-owner"]),"off"));
 await page.reload();
 const opening=page.locator(".ppw-launch-splash");
 await expect(opening).toBeVisible();
 await expect(page.locator(".ppw-cinematic-dialog")).toHaveCount(0);
 expect(filmAttempts).toBe(0);
 await opening.getByRole("button",{name:/Enter PPW/}).click();
 await expect(opening).toHaveCount(0);
});

test("intentional five-year booking horizon stays intact without filling Home with a day counter",async({page})=>{
 const longWorld={...overview.world,
  nextLockEpoch:Date.now()/1000+1825*86400,serverEpoch:Date.now()/1000};
 const longOverview={...overview,world:longWorld};
 await page.route("**/api/session",route=>route.fulfill({json:{
  ...current,overview:longOverview
 }}));
 await page.route("**/api/card",route=>route.fulfill({json:
  route.request().postDataJSON().method==="overview"?longOverview:{}}));
 await page.goto("/#/home");
 await expect(page.locator(".ppw-home-countdown"))
  .toHaveText("Booking is open");
 await expect(page.locator(".ppw-manual-test")).toHaveCount(0);
 await expect(page.getByRole("button",{name:/Advance Week/})).toHaveCount(0);
 expect(longWorld.nextLockEpoch-longWorld.serverEpoch).toBeGreaterThan(1824*86400);
});

test("Home stays compact and avoids duplicate statuses or empty task panels at 320/390",async({page})=>{
 await page.route("**/api/session",route=>route.fulfill({json:current}));
 await page.route("**/api/card",route=>route.fulfill({json:
  route.request().postDataJSON().method==="overview"?overview:{}}));
 for(const width of [320,390]){
  await page.setViewportSize({width,height:844});
  await page.goto("/#/home");
  await expect(page.locator(".ppw-home-phase-tag")).toBeVisible();
  await expect(page.getByRole("button",{name:/Next [Ss]how/})).toBeVisible();
  await expect(page.locator(".ppw-home-brief")).toBeVisible();
  await expect(page.locator(".ppw-home-tags")).toHaveCount(0);
  await expect(page.locator(".ppw-home-broadcast")).toHaveCount(0);
  const height=await page.locator(".ppw-home-hero").evaluate(el=>el.getBoundingClientRect().height);
  expect(height).toBeLessThan(270);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
   .toBeLessThanOrEqual(1);
 }
});

test("iPhone signs in and opens every department through a single drawer",async({page})=>{
 let signedIn=false;const methods:string[]=[];
 await page.route("**/api/session",async route=>{
  await route.fulfill(signedIn?{json:current}:{status:401,json:{error:"Sign in required"}});
 });
 await page.route("**/api/auth",async route=>{
  signedIn=route.request().method()==="POST";
  await route.fulfill({json:{ok:true}});
 });
 await page.route("**/api/card",async route=>{
  const request=route.request().postDataJSON();
  expect(route.request().headers()["x-ppw-csrf"]).toBe(current.csrfToken);
  expect(request.worldId).toBe(current.worldId);
  expect(request.promotionId).toBe(overview.promotion.id);
  expect(request.playerId).toBeUndefined();
  methods.push(request.method);
  await route.fulfill({json:request.method==="overview"?overview:{}});
 });
 await page.goto("/#/home");
 await expect(page.getByRole("heading",{name:"Manager access"})).toBeVisible();
 const nav=page.getByRole("dialog",{name:"More"});
 await expect(nav).toBeHidden();
 await page.getByLabel("Player ID").fill("test-owner");
 await page.getByLabel("Private access code").fill("test-code-123456789");
 await page.getByRole("button",{name:"Sign in"}).click();
 const menu=page.getByRole("button",{name:"More",exact:true});
 await expect(menu).toBeVisible();
  const menuBox=await menu.boundingBox();
  expect(menuBox).not.toBeNull();
  expect(menuBox!.y).toBeGreaterThan(550);
  expect(menuBox!.height).toBeGreaterThanOrEqual(44);
  expect(menuBox!.width).toBeGreaterThanOrEqual(44);
 await expect(nav).toBeHidden();
 await expect(page.locator(".ppw-home-phase-tag")).toBeVisible();
 const before=methods.length;
 await menu.click();
 await expect(nav).toBeVisible();
 await expect(menu).toHaveAttribute("aria-expanded","true");
 await expect(page.locator("body")).toHaveClass(/ppw-drawer-active/);
 await expect(nav.getByRole("button",{name:"Close menu"})).toBeFocused();
 await page.keyboard.press("Escape");
 await expect(nav).toBeHidden();
 await expect(menu).toBeFocused();
 await expect(page.locator("body")).not.toHaveClass(/ppw-drawer-active/);
 await menu.click();
 await expect(nav.locator(".ppw-v22-hub-tiles")).toBeVisible();
 expect(methods.length,"The promotion drawer never reads Neon").toBe(before);
 await nav.getByRole("button",{name:/^Talent & titles,/}).click();
 await nav.getByRole("link",{name:"Talent Market"}).click();
 await expect(page).toHaveURL(/#\/market$/);
 await expect(nav).toBeHidden();
 await expect(menu).toHaveAttribute("aria-expanded","false");
 await page.getByRole("button",{name:"More",exact:true}).click();
 await nav.getByRole("button",{name:/^Talent & titles,/}).click();
 await nav.getByRole("link",{name:"Contract Desk"}).click();
 await expect(page).toHaveURL(/#\/contracts$/);
 await page.getByRole("link",{name:"Book",exact:true}).click();
 await expect(page).toHaveURL(/#\/book$/);
 await expect(page.getByRole("heading",{name:"Show Planner"})).toBeVisible();
 await page.goto("/#/home");
 await expect(nav).toBeHidden();
 await expect(page.locator(".ppw-home-phase-tag")).toBeVisible();
 expect(methods).toContain("overview");expect(methods).toContain("planner");
});
test("Home alerts open expiring agreements or pending offers directly without another lookup",async({page})=>{
 const methods:string[]=[];
 const home={...overview,promotion:{...overview.promotion,attention:{
  plannedShows:1,unpreparedShow:false,pendingBackstage:false,
  expiringTalent:true,pendingContractOffers:true
 }}};
 const contracts={year:1,week:5,worldRevision:4,canEdit:true,
  currentWeekIndex:4,roster:[],requests:[],renewals:[],offers:[],
  summary:{signed:0,expiringSoon:0,noDates:0,
   backstageContractDiscussions:0,pendingNegotiations:0,pendingRenewals:0,
   pendingOffers:0,weeklyGuarantees:0}};
 await page.route("**/api/session",async route=>route.fulfill({json:current}));
 await page.route("**/api/card",async route=>{
  const method=String(route.request().postDataJSON().method);
  methods.push(method);
  await route.fulfill({json:method==="overview"?home:
   method==="contracts"?contracts:{}});
 });
 await page.goto("/#/home");
 await page.getByRole("button",{name:/Contracts approaching expiry/}).click();
 await expect(page).toHaveURL(/#\/contracts\/expiring$/);
 await expect(page.getByRole("button",{name:"Expiring soon"})).toHaveAttribute("aria-pressed","true");
 await expect(page.getByRole("navigation",{name:"Contract Desk sections"})
  .getByRole("button",{name:/Needs action/})).toHaveAttribute("aria-current","page");
 await expect(page.getByText(/Contracts closest to expiry/)).toBeVisible();
 await page.goto("/#/home");
 await expect(page.getByRole("button",{name:/RESULTS ARCHIVE|LATEST CERTIFIED SHOW/})).toBeVisible();
 await expect(page.getByRole("button",{name:/Offers awaiting decisions/})).toHaveCount(0);
 expect(methods).toEqual(["overview","contracts","overview"]);
 await expect(page.getByRole("dialog",{name:"More"})).toBeHidden();
});

test("the Office opens the named expiring contract and keeps other contract matters accessible",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const calls:string[]=[];
 const home={...overview,promotion:{...overview.promotion,attention:{
  plannedShows:0,unpreparedShow:false,pendingBackstage:false,
  expiringTalent:true,pendingContractOffers:false,
  contractAlerts:[
   {contractId:"unused",personId:"ada",name:"Ada",kind:"DATES_EXHAUSTED",
    weeksRemaining:26,waiting:true},
   {contractId:"soon",personId:"bert",name:"Bert",kind:"EXPIRING",
    weeksRemaining:2,waiting:false},
   {contractId:"next",personId:"cara",name:"Cara",kind:"EXPIRING",
    weeksRemaining:3,waiting:false}]
 }}};
 const bert={personId:"bert",contractId:"soon",name:"Bert",family:"LIMITED_NON_EXCLUSIVE",
  status:"SIGNED",remainingDates:3,startWeekIndex:0,expiresWeekIndex:6,weeksRemaining:2,
  dateEntitlement:6,weeklyGuarantee:1200,appearanceFee:2000,signingBonus:0,
  roleExpectation:"FEATURED",creativeControl:"NONE",needsAttention:true,expiringSoon:true,
  renewalEligible:true,additionalDatesEligible:false,reason:null,pendingNegotiation:false,
  pendingRenewal:false,pendingRenewalOffer:false,renewalArranged:false,estimatedWeeklyValue:4000};
 const contracts={year:1,week:5,worldRevision:4,canEdit:true,currentWeekIndex:4,
  roster:[bert,{...bert,personId:"cara",contractId:"next",name:"Cara",weeksRemaining:3}],
  requests:[],renewals:[],offers:[],
  summary:{signed:2,expiringSoon:2,noDates:0,backstageContractDiscussions:0,
   pendingNegotiations:0,pendingRenewals:0,pendingOffers:0,weeklyGuarantees:2400}};
 await page.route("**/api/session",route=>route.fulfill({json:current}));
 await page.route("**/api/card",route=>{
  const method=String(route.request().postDataJSON().method);
  calls.push(method);
  return route.fulfill({json:method==="overview"?home:method==="contracts"?contracts:{}});
 });
 await page.goto("/#/home");
 await expect(page.getByText(/Ada has a negotiation pending/)).toHaveCount(0);
 const office=page.getByRole("region",{name:"At your desk"});
 // V22 presents the named decision as one accessible action row, not a separate heading.
 await expect(office.getByRole("button",{name:"Review Bert's contract"}).locator(".copy strong")).toHaveText(/Bert's contract expires after 2 weeks/);
 await expect(office.getByText(/Last contracted week: Y1 W6/)).toBeVisible();
 await expect(page.getByRole("button",{name:/Cara's contract expires after 3 weeks/})).toBeVisible();
 await expect(page.getByRole("button",{name:/Next [Ss]how/})).toBeVisible();
 await office.getByRole("button",{name:"Review Bert's contract"}).click();
 await expect(page).toHaveURL(/#\/contracts$/);
 await expect(page.locator("details[open]").filter({hasText:"Bert"})).toBeVisible();
 await expect(page.locator("details").filter({hasText:"Cara"})).toHaveCount(0);
 await expect(page.getByRole("navigation",{name:"Contract Desk sections"})
  .getByRole("button",{name:/Offers/})).toBeVisible();
 await page.goBack();
 await page.getByRole("button",{name:/Cara's contract expires after 3 weeks/}).click();
 await expect(page).toHaveURL(/#\/contracts\/expiring$/);
 await expect(page.getByRole("button",{name:"Expiring soon"})).toHaveAttribute("aria-pressed","true");
 expect(calls).toEqual(["overview","contracts","overview","contracts"]);
});
test("named Home concerns open only the intended wrestler conversation",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const methods:string[]=[];
 const home={...overview,promotion:{...overview.promotion,attention:{
  plannedShows:1,unpreparedShow:false,pendingBackstage:true,
  backstageRequests:[{personId:"p-adams",name:"Ava Adams",kind:"CREATIVE"}],
  expiringTalent:false,pendingContractOffers:false
 }}};
 await page.route("**/api/session",async route=>route.fulfill({json:current}));
 await page.route("**/api/card",async route=>{
  const request=route.request().postDataJSON() as Record<string,unknown>;
  const method=String(request.method);methods.push(method);
  if(method==="backstage"){
   expect(request.personId).toBe("p-adams");
   await route.fulfill({json:{
    personId:"p-adams",personName:"Ava Adams",worldYear:1,worldWeek:5,
    worldRevision:4,canEdit:true,persona:null,documentedAlternates:[],history:[],
    recentRequests:[],nextPitchWeek:0,archetypes:[],roster:[{
     personId:"p-adams",name:"Ava Adams",isCurrent:true,morale:65,momentum:52,
     lastMessage:null,latestIncoming:{archived:false,read_week_index:null,
      status:"PENDING",kind:"CREATIVE",created_week_index:4}}],
    conversations:[]
   }});
  }else if(method==="markBackstageRead"){
   expect(request.personId).toBe("p-adams");
   await route.fulfill({json:{readCount:1}});
  }else await route.fulfill({json:method==="overview"?home:{}});
 });
 await page.goto("/#/home");
 const prompt=page.getByRole("button",{name:/Open Backstage messages/});
 await expect(prompt).toBeVisible();
 await expect(prompt).toContainText("Ava Adams needs your decision");
 expect(methods).toEqual(["overview"]);
 await prompt.click();
 await expect(page).toHaveURL(/#\/backstage\/unread$/);
 await expect(page.getByRole("region",{name:"Conversation with Ava Adams"})).toBeVisible();
 await expect(page.getByRole("button",{name:"Back to messages"})).toBeVisible();
 await expect.poll(()=>methods.length).toBe(3);
 expect(methods).toEqual(["overview","backstage","markBackstageRead"]);
 expect(page.url()).not.toContain("p-adams");
 await page.getByRole("button",{name:"Back to messages"}).click();
 await expect(page.getByRole("heading",{name:"Messages"})).toBeVisible();
 expect(methods).toHaveLength(3);
});
test("Home keeps contract updates actionable without duplicating Backstage correspondence",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const calls:string[]=[];
 const home={...overview,promotion:{...overview.promotion,attention:{
  plannedShows:1,unpreparedShow:true,pendingBackstage:true,
  backstageRequests:[{personId:"p-adams",name:"Ava Adams",kind:"CREATIVE"}],
  expiringTalent:false,pendingContractOffers:false,
  offerResults:[{id:"offer-result:deal-7",personId:"p-smith",name:"Sam Smith",status:"ACCEPTED"}],
  backstageResults:[{id:"backstage-result:153",personId:"p-adams",name:"Ava Adams",status:"BROKEN"}]
 }}};
 await page.route("**/api/session",route=>route.fulfill({json:current}));
 await page.route("**/api/card",route=>{
  calls.push(String(route.request().postDataJSON().method));
  return route.fulfill({json:route.request().postDataJSON().method==="overview"?home:{}});
 });
 await page.goto("/#/home");
 await page.getByText("Read notifications",{exact:true}).click();
 await expect(page.getByText("Sam Smith has signed")).toBeVisible();
 await expect(page.getByText("Promises settled")).toHaveCount(0);
 await expect(page.getByText(/Ava Adams was left waiting/)).toHaveCount(0);
 await expect(page.getByRole("button",{name:"Dismiss Ava Adams's locker room update"})).toHaveCount(0);
 await expect(page.locator(".ppw-home-backstage-action")).toContainText("Ava Adams needs your decision");
 await expect(page.getByRole("button",{name:/Finish your booking card/})).toBeVisible();
 expect(calls).toEqual(["overview"]);
 await page.reload();
 await page.getByText("Read notifications",{exact:true}).click();
 await expect(page.getByText("Sam Smith has signed")).toBeVisible();
 await expect(page.getByText("Promises settled")).toHaveCount(0);
 expect(calls).toEqual(["overview","overview"]);
});
test("settled locker-room outcomes stay in Backstage and their original private thread remains reachable",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const methods:string[]=[];
 const home={...overview,promotion:{...overview.promotion,attention:{
  plannedShows:1,unpreparedShow:false,pendingBackstage:false,
  expiringTalent:false,pendingContractOffers:false,
  backstageResults:[{id:"backstage-result:77",personId:"p-victor",name:"Victor Vale",status:"FULFILLED"}]
 }}};
 await page.route("**/api/session",route=>route.fulfill({json:current}));
 await page.route("**/api/card",route=>{
  const req=route.request().postDataJSON() as Record<string,unknown>;
  const method=String(req.method);methods.push(method);
  if(method==="backstage"){
   if(req.personId)expect(req.personId).toBe("p-victor");
   return route.fulfill({json:{
    personId:req.personId??null,personName:req.personId?"Victor Vale":"",
    worldYear:1,worldWeek:5,worldRevision:4,canEdit:true,
    persona:null,history:[],documentedAlternates:[],
    recentRequests:[],nextPitchWeek:0,archetypes:[],
    roster:[{personId:"p-victor",name:"Victor Vale",isCurrent:true,
     lastMessage:null,latestIncoming:{archived:false,read_week_index:4,
      status:"FULFILLED",kind:"CREATIVE",created_week_index:2}}],
    conversations:[]
   }});
  }
  return route.fulfill({json:method==="overview"?home:{}});
 });
 await page.goto("/#/home");
 await expect(page.getByText(/Victor Vale saw your promise kept/)).toHaveCount(0);
 await expect(page.locator(".ppw-home-updates")).toHaveCount(0);
 await page.getByRole("button",{name:"Open Backstage messages"}).click();
 await expect(page).toHaveURL(/#\/backstage$/);
 await expect(page.getByRole("heading",{name:"Messages"})).toBeVisible();
 expect(methods).toEqual(["overview","backstage"]);
 await page.getByRole("button",{name:/Victor Vale/}).click();
 await expect(page.getByRole("region",{name:"Conversation with Victor Vale"})).toBeVisible();
 expect(methods).toEqual(["overview","backstage","backstage"]);
 expect(page.url()).not.toContain("p-victor");
});
test("iPhone clears all settled notices in one request and preserves urgent work",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const calls:string[]=[];let cleared=false;
 const home=()=>({...overview,promotion:{...overview.promotion,attention:{
  plannedShows:0,unpreparedShow:false,pendingBackstage:true,
  backstageRequests:[{personId:"p-adams",name:"Ava Adams",kind:"CREATIVE"}],
  expiringTalent:false,pendingContractOffers:false,
  offerResults:cleared?[]:[
   {id:"offer-result:one",personId:"p-lee",name:"Lee Harper",status:"ACCEPTED"},
   {id:"offer-result:two",personId:"p-jade",name:"Jade Quinn",status:"REJECTED"}],
  backstageResults:cleared?[]:[{
   id:"backstage-result:91",personId:"p-adams",name:"Ava Adams",status:"BROKEN"}]
 }}});
 await page.route("**/api/session",async route=>route.fulfill({json:current}));
 await page.route("**/api/card",async route=>{
  const request=route.request().postDataJSON() as Record<string,unknown>;
  calls.push(String(request.method));
  if(request.method==="dismissAttentionBatch"){
   expect(request.attentionIds).toEqual([
    "offer-result:one","offer-result:two"]);
   expect(request.playerId).toBeUndefined();
   cleared=true;
   await route.fulfill({json:{dismissed:2,firstDismissals:2}});
  }else await route.fulfill({json:request.method==="overview"?home():{}});
 });
 await page.goto("/#/home");
 await expect(page.locator(".ppw-home-updates")).toBeVisible();
 await page.locator(".ppw-home-updates:not([open]) > summary").click();
 await expect(page.getByRole("button",{name:"Clear all resolved updates"})).toBeVisible();
 await expect(page.getByText(/Ava Adams was left waiting/)).toHaveCount(0);
 await page.getByRole("button",{name:"Clear all resolved updates"}).click();
 await expect(page.getByText(/Lee Harper accepted the offer/)).toHaveCount(0);
 await expect(page.getByText("Promises settled")).toHaveCount(0);
 await expect(page.getByRole("button",{name:"Clear all resolved updates"})).toHaveCount(0);
 await expect(page.getByRole("button",{name:/Next [Ss]how/})).toBeVisible();
 await expect(page.locator(".ppw-home-backstage-action")).toContainText("Ava Adams needs your decision");
 expect(calls).toEqual(["overview","dismissAttentionBatch"]);
 await page.reload();
 await expect(page.locator(".ppw-home-backstage-action")).toContainText("Ava Adams needs your decision");
 await expect(page.getByText("Promises settled")).toHaveCount(0);
 expect(calls).toEqual(["overview","dismissAttentionBatch","overview"]);
});
test("Tag partner cards and roster disciplines stay fast without person-by-person reads",async({page})=>{
 const methods:string[]=[];
 const people=Array.from({length:50},(_,i)=>({
  personId:"person-"+i,name:"Talent "+String(i).padStart(2,"0"),
  division:i%5===0?"WOMEN":"MEN"
 }));
 await page.route("**/api/session",async route=>route.fulfill({json:current}));
 await page.route("**/api/card",async route=>{
  const method=String(route.request().postDataJSON().method);methods.push(method);
  await route.fulfill({json:method==="overview"?overview:
   method==="tagTeams"?{year:1,week:5,canEdit:true,worldRevision:4,
    roster:people,teams:[]}:
   method==="wrestlerDirectory"?{year:1,week:5,view:"ROSTER",
    worldRevision:4,canEdit:true,people:[],hasMore:false,currentWeekIndex:4}:{}});
 });
 await page.goto("/#/teams");
 await expect(page.getByRole("heading",{name:"Tag Teams"})).toBeVisible();
 await expect(page.locator(".ppw-pair-picks .ppw-wrestler-card")).toHaveCount(35);
 await page.getByRole("button",{name:"Women",exact:true}).click();
 await expect(page.locator(".ppw-pair-picks .ppw-wrestler-card")).toHaveCount(10);
 await page.locator(".ppw-pair-picks .ppw-wrestler-card").first().click();
 await expect(page.locator(".ppw-pair-picks .ppw-wrestler-card[aria-pressed=true]")).toHaveCount(1);
 await page.getByRole("button",{name:"Men",exact:true}).click();
 await expect(page.locator(".ppw-pair-picks .ppw-wrestler-card").first()).toBeDisabled();
 await page.goto("/#/roster");
 const controls=page.locator(".ppw-directory-filters .ppw-talent-controls");
 await expect(controls).toBeVisible();
 await expect(page.getByRole("navigation",{name:"Roster divisions"})).toHaveCount(0);
 await page.getByRole("button",{name:"Refine filters"}).click();
 const rosterChips=controls.getByRole("group",{name:"Quick roster filters · this page"});
 await expect(rosterChips.getByRole("button",{name:"Trios"})).toBeVisible();
 await expect(rosterChips.getByRole("button",{name:"Stables"})).toBeVisible();
 await expect(rosterChips.getByRole("button",{name:"Champions"})).toBeVisible();
 await rosterChips.getByRole("button",{name:"Tag Teams"}).click();
 await expect(page.getByRole("heading",{name:"Tag Teams"})).toBeVisible();
 expect(methods).not.toContain("wrestlerProfile");
 expect(methods.filter(x=>x==="tagTeams").length).toBe(2);
 // Roster → Teams is an in-shell workspace transition; the URL is not the
 // source of truth until a full navigation. Use the actual Back action.
 await page.getByRole("button",{name:"← Back to roster"}).click();
 await expect(page.getByRole("heading",{name:"My Roster"})).toBeVisible();
 await page.getByRole("button",{name:"Refine filters"}).click();
 await page.locator(".ppw-directory-filters .ppw-talent-controls")
  .getByRole("button",{name:"Trios",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Trios",exact:true})).toBeVisible();
 await expect(page.getByRole("heading",{name:"Named Trios"})).toBeVisible();
 await expect(page.getByRole("heading",{name:"Form a team"})).toHaveCount(0);
 const tabs=page.getByRole("navigation",{name:"Talent workspaces"});
 await expect(tabs.getByRole("button",{name:"Trios"})).toHaveAttribute("aria-pressed","true");
 const before=methods.filter(x=>x==="tagTeams").length;
 await tabs.getByRole("button",{name:"Tag Teams"}).click();
 await expect(page.getByRole("heading",{name:"Form a team"})).toBeVisible();
 await expect(page.getByRole("heading",{name:"Named Trios"})).toHaveCount(0);
 await expect(tabs.getByRole("button",{name:"Tag Teams"})).toHaveAttribute("aria-pressed","true");
 expect(methods.filter(x=>x==="tagTeams").length).toBe(before);
 expect(methods).not.toContain("wrestlerProfile");
 await page.getByRole("button",{name:"← Back to roster"}).click();
 await expect(page.getByRole("heading",{name:"My Roster"})).toBeVisible();
});
test("parent-company affiliates remain visible on the iPhone roster without editable parent contracts",async({page})=>{
 const people=[{
  personId:"nxt-entrant",name:"NXT Rookie",ringName:"NXT Rookie",division:"WOMEN",
  popularity:64,recognition:60,momentum:72,inRingQuality:71,matchCraft:67,
  presentation:74,morale:80,availability:"YOUR_ROSTER",family:"EXCLUSIVE",
  remainingDates:null,startsInWeeks:0,weeksRemaining:26,
  affiliatedViaParent:true,contractOwnerName:"WWE",
  weeklyGuarantee:12000,appearanceFee:0,pendingOffer:false
 },{
  personId:"own-entrant",name:"Direct Wrestler",ringName:"Direct Wrestler",division:"MEN",
  popularity:65,recognition:63,momentum:68,inRingQuality:73,matchCraft:66,
  presentation:70,morale:70,availability:"YOUR_ROSTER",family:"LIMITED_NON_EXCLUSIVE",
  remainingDates:4,startsInWeeks:0,weeksRemaining:6,
  affiliatedViaParent:false,contractOwnerName:null,
  weeklyGuarantee:0,appearanceFee:5000,pendingOffer:false
 }];
 const methods:string[]=[];
 await page.route("**/api/session",route=>route.fulfill({json:current}));
 await page.route("**/api/card",route=>{
  const body=route.request().postDataJSON();
  methods.push(String(body.method));
  return route.fulfill({json:body.method==="wrestlerDirectory"?{
   view:"ROSTER",year:1,week:5,worldRevision:4,canEdit:true,
   hasMore:false,currentWeekIndex:4,people}:{}});
 });
 await page.goto("/#/roster");
 await expect(page.getByText("NXT Rookie")).toBeVisible();
 const cards=page.locator(".ppw-directory-list .ppw-wrestler-card.ppw-wrestler-roster");
 await expect(cards).toHaveCount(2);
 const child=cards.first();
 await expect(child).toContainText("PARENT-COMPANY ROSTER · WWE");
 await expect(child.locator(".ppw-wrestler-stats")).toHaveCount(0);
 await expect(child.getByRole("button",{name:"Manage contract →"})).toHaveCount(0);
 const direct=cards.nth(1);
 await expect(direct.locator(".ppw-pulse-talent-stat").filter({has:page.getByText("Dates left",{exact:true})}).locator("strong")).toHaveText("4");
 await expect(direct).toHaveAccessibleName(/4 DATES LEFT/);
 await expect(direct.locator(".ppw-wrestler-stats")).toHaveCount(0);
 expect(methods,"These details must come from the same bounded roster read")
  .toEqual(["wrestlerDirectory"]);
});
test("Roster dossiers preserve filters and expanded cards without reloading the directory",async({page})=>{
 const methods:string[]=[];
 let directoryLoads=0;
 let releaseFilteredLoad!:()=>void;
 const pendingFilteredLoad=new Promise<void>(resolve=>{releaseFilteredLoad=resolve;});
 const directory={view:"ROSTER",year:1,week:5,worldRevision:4,canEdit:true,
  hasMore:false,currentWeekIndex:4,
  people:[{personId:"alice",name:"Alice",ringName:"Alice",division:"WOMEN",
   availability:"YOUR_ROSTER",family:"EXCLUSIVE",remainingDates:null,
   startsInWeeks:0,weeksRemaining:15,weeklyGuarantee:1000,appearanceFee:0,
   popularity:70,recognition:72,momentum:80,inRingQuality:89,matchCraft:83,
   presentation:88,morale:75,pendingOffer:false,roleExpectation:"MIDCARD",championships:["World Championship"]}]};
 const dossier={personId:"alice",name:"Alice",division:"WOMEN",status:"ACTIVE",
  careerStage:"REGULAR",popularity:70,recognition:72,momentum:80,morale:75,
  inRingQuality:89,matchCraft:83,presentation:88,stamina:70,safety:85,
  fatigue:0,wear:0,alignment:"FACE",canEdit:false,onYourRoster:true,
  sharedHuman:false,currentWeekIndex:4,worldRevision:4,
  persona:{personaName:"Alice",gimmickId:"AUTHENTIC",primaryStyle:"TECHNICAL",
   secondaryStyle:null,signatureMoves:[],finishingMoves:[]},
  championships:["World Championship"],
  contracts:[{promotionId:current.overview.promotion.id,promotion:current.overview.promotion.name,
   isYours:true,family:"LIMITED_NON_EXCLUSIVE",role:"MIDCARD",remainingDates:1,
   startWeekIndex:4,expiresWeekIndex:4,weeklyGuarantee:1000,appearanceFee:100,creativeControl:"NONE"}],
  teams:[],stables:[],connections:[],history:[]};
 await page.route("**/api/session",async route=>route.fulfill({json:current}));
 await page.route("**/api/card",async route=>{
  const method=String(route.request().postDataJSON().method);
  methods.push(method);
  if(method==="wrestlerDirectory"&&++directoryLoads===2)await pendingFilteredLoad;
  await route.fulfill({json:method==="wrestlerDirectory"?directory:
   method==="wrestlerProfile"?dossier:{}});
 });
 await page.goto("/#/roster");
 await expect(page.getByRole("heading",{name:"My Roster"})).toBeVisible();
 const search=page.getByLabel("Search wrestlers");
 await search.fill("Alice");
 await page.getByRole("button",{name:"Search",exact:true}).click();
 await expect(page.getByText("Updating directory…")).toBeVisible();
 await expect(page.locator(".ppw-directory-list .ppw-wrestler-card.ppw-wrestler-roster")).toHaveCount(0);
 releaseFilteredLoad();
 const alice=page.locator(".ppw-directory-list .ppw-wrestler-card.ppw-wrestler-roster").first();
 await expect(alice).toBeVisible();
 await expect(alice.locator(".ppw-v22-roster-role")).toHaveText("Women · Contract: Mid Card");
 await expect(alice.locator(".ppw-wrestler-championship-titles")).toHaveText("World Championship");
 const reads=methods.filter(x=>x==="wrestlerDirectory").length;
 await alice.click();
 const dialog=page.getByRole("dialog",{name:"Wrestler dossier"});
 await expect(dialog).toBeVisible();
 await expect(dialog.getByRole("list",{name:"Current championships"})).toContainText("World Championship");
 await expect(dialog.locator(".ppw-profile-role")).toHaveText("Regular");
 await dialog.getByRole("button",{name:"Contract",exact:true}).click();
 const facts=dialog.locator('[data-profile-tab="CONTRACT"] .ppw-talent-facts');
 await expect(facts.getByText("Role expectation").locator("+ dd")).toHaveText("Mid Card");
 await expect(facts.getByText("Dates left").locator("+ dd")).toHaveText("1");
 await expect(facts.getByText("Term remaining").locator("+ dd")).toHaveText(/^1 week · through /);
 await dialog.getByRole("button",{name:"‹ Back"}).click();
 await expect(dialog).toHaveCount(0);
 await expect(search).toHaveValue("Alice");
 await expect(alice).toBeVisible();
 expect(methods.filter(x=>x==="wrestlerDirectory").length).toBe(reads);
 expect(methods.filter(x=>x==="wrestlerProfile").length).toBe(1);
});

test("Home suppresses expired sponsorship noise and outgoing offers while retaining booking",async({page})=>{
 const home={...overview,promotion:{...overview.promotion,attention:{
  plannedShows:1,unpreparedShow:true,pendingBackstage:false,
  expiringTalent:false,pendingContractOffers:true,
  contractAlerts:[{contractId:"old",personId:"p-a",name:"Alex",
   kind:"DATES_EXHAUSTED",weeksRemaining:25,waiting:true}],
  businessUpdates:[{id:"business-update:77",kind:"COMMERCIAL_EXPIRED",
   year:1,week:4,prestigeDelta:null,before:null,after:null,
   dealKind:"SPONSOR",endedOfferCode:"legacy",replacementOfferCode:"active"}]
 }}};
 await page.route("**/api/session",route=>route.fulfill({json:current}));
 await page.route("**/api/card",route=>route.fulfill({json:
  route.request().postDataJSON().method==="overview"?home:{}}));
 await page.goto("/#/home");
 await expect(page.getByRole("button",{name:/Finish your booking card/})).toBeVisible();
 await expect(page.getByText(/1825d/)).toHaveCount(0); // Fixture deadline differs; never fabricate it.
 await expect(page.getByText(/negotiation pending/i)).toHaveCount(0);
 await expect(page.getByText(/Offers awaiting decisions/)).toHaveCount(0);
 await expect(page.getByText(/Previous sponsorship deal ended/)).toHaveCount(0);
 await expect(page.locator(".ppw-home-notification-inbox")).toHaveCount(0);
});

test("Home contract wire dismisses one resolved offer without suppressing show obligations or refetching",async({page})=>{
 const methods:string[]=[];
 const attention={plannedShows:0,unpreparedShow:false,pendingBackstage:false,
  expiringTalent:false,pendingContractOffers:false,
  offerResults:[
   {id:"offer-result:accept",personId:"alice",name:"Alice",status:"ACCEPTED"},
   {id:"offer-result:reject",personId:"bob",name:"Bob",status:"REJECTED"}
  ]};
 const home={...overview,promotion:{...overview.promotion,attention}};
 await page.route("**/api/session",async route=>route.fulfill({json:current}));
 await page.route("**/api/card",async route=>{
  const data=route.request().postDataJSON();methods.push(data.method);
  if(data.method==="dismissAttention"){
   expect(data.attentionId).toBe("offer-result:accept");
   expect(data.playerId).toBeUndefined();
   await route.fulfill({json:{dismissed:true,firstDismissal:true}});return;
  }
  await route.fulfill({json:data.method==="overview"?home:{}});
 });
 await page.goto("/#/home");
 await page.getByText("Read notifications",{exact:true}).click();
 await expect(page.getByText("Alice has signed")).toBeVisible();
 await expect(page.locator(".ppw-home-updates")).toBeVisible();
 await expect(page.getByText("Bob declined the offer")).toBeVisible();
 await expect(page.getByRole("button",{name:/Next [Ss]how/})).toBeVisible();
 // Resolved notices belong to Recent Changes, not to the urgent tasks stack.
 await page.getByRole("button",{name:"Dismiss Alice's contract update"}).click();
 await expect(page.getByText("Alice has signed")).toHaveCount(0);
 await expect(page.getByText("Bob declined the offer")).toBeVisible();
 await expect(page.getByRole("button",{name:/Next [Ss]how/})).toBeVisible();
 expect(methods).toEqual(["overview","dismissAttention"]);
});

test("iPhone finish confirmation preserves the authored match on cancel and clears only finish details on acceptance",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const methods:string[]=[];
 const alice={personId:"alice",contractId:"deal-alice"};
 const bob={personId:"bob",contractId:"deal-bob"};
 const booking={
  matchType:"SINGLES",family:"INDIVIDUAL",participants:[alice,bob],
  sides:[{sideId:"A",participants:[alice]},{sideId:"B",participants:[bob]}],
  scriptedWinnerSide:"A",plannedFinish:"CLEAN_PIN",intent:"COMPETITIVE",
  plannedLengthMinutes:18
 };
 let saved=booking as Record<string,unknown>,revision=4;
 const planner={
  worldName:"Genesis",promotionName:"AEW",year:1,week:5,canEdit:true,
  worldRevision:4,homeMarketId:"home",venues:[],
  weeks:[{year:1,week:5,offset:0,required:true,major:false,canEdit:true,scheduled:[],
   shows:[{draftId:"weekly",year:1,week:5,status:"DRAFT",
    eventType:"REGULAR",day:5,marketId:"home",venueId:"arena",
    marketName:"Home",venueName:"Arena",ticketStrategy:"STANDARD",
    ready:false,slots:1,bookingClass:"REGULAR",showSeriesId:null,showName:"Dynamite"}]}]
 };
 const view=()=>({
  showId:"weekly",year:1,week:5,canEdit:true,ready:false,worldRevision:revision,
  day:5,venueId:"arena",showName:"Dynamite",promotionName:"AEW",
  venueName:"Arena",marketName:"Home",bookingClass:"REGULAR",
  ticketStrategy:"STANDARD",championships:[],programmes:[],programmeLinks:[],
  selectedPeople:[{personId:"alice",name:"Alice",division:"MEN"},
   {personId:"bob",name:"Bob",division:"MEN"},
   ...("interference" in saved?[{personId:"outside",name:"Outside",division:"MEN"}]:[])],
  slots:[{slotId:"bout",kind:"MATCH",position:0,payload:saved}]
 });
 await page.route("**/api/session",async route=>route.fulfill({json:current}));
 await page.route("**/api/card",async route=>{
  const input=route.request().postDataJSON() as Record<string,unknown>;
  const method=String(input.method);methods.push(method);
  if(method==="save"){
   const matches=input.matches as {slotId:string;payload:Record<string,unknown>}[];
   saved=matches[0]!.payload;revision++;
  }
  await route.fulfill({json:method==="planner"?planner:method==="load"?view():
   method==="talent"?{talent:[{
    personId:"outside",contractId:"deal-outside",name:"Outside",division:"MEN",
    available:true,reason:"AVAILABLE",remainingDates:5,popularity:68,
    recognition:63,momentum:72,inRingQuality:84,matchCraft:77,presentation:80
   }],cursor:null}:method==="save"?{status:"APPLIED",result:{performers:3}}:{}});
 });
 await page.goto("/#/planner");
 await page.getByRole("button",{name:"Edit card"}).click();
 await expect(page).toHaveURL(/#\/card$/);
 await expect(page.getByRole("heading",{name:"The Card"})).toBeVisible();
 await page.reload();
 await expect(page.getByRole("heading",{name:"The Card"})).toBeVisible();
 await page.goBack();
 await expect(page).toHaveURL(/#\/planner$/);
 await expect(page.getByRole("heading",{name:"Show Planner"})).toBeVisible();
 await page.goForward();
 await expect(page).toHaveURL(/#\/card$/);
 await expect(page.getByRole("heading",{name:"The Card"})).toBeVisible();
 await expect(page.getByText("18 / 120 min")).toBeVisible();
 const airtime=page.getByRole("progressbar",{name:"Booked minutes against the weekly running time limit"});
 await expect(airtime).toHaveAttribute("aria-valuemin","0");
 await expect(airtime).toHaveAttribute("aria-valuemax","120");
 await expect(airtime).toHaveAttribute("aria-valuenow","18");
 await page.locator(".ppw-card-bar .ppw-expand").click();
 const focused=page.getByRole("dialog",{name:"Edit match"});
 await expect(focused).toBeVisible();
 await expect(page.locator(".ppw-card-list .ppw-card-body")).toHaveCount(0);
 await focused.getByRole("button",{name:"Next · Creative"}).click();
 await focused.getByRole("button",{name:/^Finish ·/}).click();
 await page.getByRole("dialog",{name:"Finish",exact:true}).getByRole("button",{name:/Foreign object/i}).click();
 await focused.getByRole("button",{name:/^Who uses the foreign object\? ·/}).click();
 await page.getByRole("dialog",{name:"Who uses the foreign object?",exact:true}).getByRole("button",{name:"Alice"}).click();
 await focused.getByRole("button",{name:/^Weapon used ·/}).click();
 await page.getByRole("dialog",{name:"Weapon used",exact:true}).getByRole("button",{name:"Steel chair"}).click();
 await focused.getByRole("button",{name:/^Referee spot ·/}).click();
 await page.getByRole("dialog",{name:"Referee spot",exact:true}).getByRole("button",{name:"Referee knocked down"}).click();
 await focused.getByRole("button",{name:"Next · Psychology"}).click();
 await focused.getByRole("button",{name:"+ Add run-in"}).click();
 await focused.getByRole("button",{name:"Choose run-in wrestler"}).click();
 await expect(page.getByRole("dialog",{name:"Choose wrestler"})).toBeVisible();
 await page.locator(".ppw-sheet .ppw-wrestler-card").first().click();
 const run=page.locator(".ppw-run-in");
 await expect(run.getByRole("group",{name:"Which side?"})).toBeVisible();
 await run.getByRole("button",{name:"Help Side B"}).click();
 await expect(run.getByRole("button",{name:"Run-in thwarted"}))
  .toHaveAttribute("aria-pressed","true");
 await run.getByRole("button",{name:"Help Side A"}).click();
 await run.getByRole("button",{name:"Run-in succeeds"}).click();
 await expect(run.getByRole("button",{name:"Run-in succeeds"}))
  .toHaveAttribute("aria-pressed","true");
 await focused.getByRole("button",{name:"← Creative"}).click();
 const finishTrigger=focused.getByRole("button",{name:"Finish · Foreign Object"});
 await expect(finishTrigger).toBeVisible();
 await page.evaluate(()=>{
  // The guided finish choice dispatches through the same native selector handler.
  const dispatch=HTMLSelectElement.prototype.dispatchEvent;
  HTMLSelectElement.prototype.dispatchEvent=function(event){
   const result=dispatch.call(this,event);
   if(event.type==="change"&&this.getAttribute("aria-label")==="Finish"){
    document.documentElement.dataset.finishAfterChange=this.value;
    delete (HTMLSelectElement.prototype as Partial<HTMLSelectElement>).dispatchEvent;
   }
   return result;
  };
 });
 await finishTrigger.click();
 await page.getByRole("dialog",{name:"Finish",exact:true}).getByRole("button",{name:"Clean Pin",exact:true}).click();
 const finishPrompt=page.getByRole("dialog",{name:"Change the finish?"});
 await expect(finishPrompt).toContainText("clear the scripted cheating, weapon and referee details");
 await finishPrompt.getByRole("button",{name:"Cancel",exact:true}).click();
 await expect(page.locator("html")).toHaveAttribute("data-finish-after-change","FOREIGN_OBJECT");
 await expect(focused.getByRole("button",{name:"Finish · Foreign Object"})).toBeVisible();
 await expect(focused.getByRole("button",{name:"Who uses the foreign object? · Alice"})).toBeVisible();
 await expect(focused.getByRole("button",{name:"Weapon used · Steel chair"})).toBeVisible();
 await expect(focused.getByRole("button",{name:"Referee spot · Referee knocked down"})).toBeVisible();
 await focused.getByRole("button",{name:"Next · Psychology"}).click();
 await expect(run.getByRole("button",{name:"Run-in succeeds"})).toHaveAttribute("aria-pressed","true");
 await page.screenshot({path:"test-results/presentation-screenshots/m6-finish-cancel-390.png",
  animations:"disabled"});
 await focused.getByRole("button",{name:"Close card editor"}).click();
 await expect(focused).toHaveCount(0);
 await page.getByRole("button",{name:/Save card|Save changes/}).click();
 await expect(page.getByText("Show card saved")).toBeVisible();
 expect((saved.interference as {contractId:string}).contractId).toBe("deal-outside");
 expect((saved.interference as {plannedOutcome:string}).plannedOutcome).toBe("SUCCESS");
 expect(saved).toMatchObject({plannedFinish:"FOREIGN_OBJECT",cheatingWrestlerId:"alice",
  finishProp:"STEEL_CHAIR",refereeSpot:"REF_BUMP",scriptedWinnerSide:"A",plannedLengthMinutes:18});
 await page.locator(".ppw-card-bar .ppw-expand").click();
 await focused.getByRole("button",{name:"Next · Creative"}).click();
 await expect(focused.getByRole("button",{name:"Finish · Foreign Object"})).toBeVisible();
 await focused.getByRole("button",{name:"Finish · Foreign Object"}).click();
 await page.getByRole("dialog",{name:"Finish",exact:true}).getByRole("button",{name:"Clean Pin",exact:true}).click();
 await finishPrompt.getByRole("button",{name:"Change finish",exact:true}).click();
 await expect(focused.getByRole("button",{name:"Finish · Clean Pin"})).toBeVisible();
 await expect(focused.getByRole("button",{name:/^Weapon used ·/})).toHaveCount(0);
 await focused.getByRole("button",{name:"Close card editor"}).click();
 await page.getByRole("button",{name:/Save card|Save changes/}).click();
 await expect(page.getByText("Show card saved")).toBeVisible();
 expect(saved).toMatchObject({plannedFinish:"CLEAN_PIN",scriptedWinnerSide:"A",
  plannedLengthMinutes:18,interference:{contractId:"deal-outside",plannedOutcome:"SUCCESS"}});
 for(const field of ["cheatingWrestlerId","finishProp","refereeSpot"])
  expect(saved).not.toHaveProperty(field);
 expect(methods.filter(x=>x==="talent")).toHaveLength(1);
 expect(methods.filter(x=>x==="save")).toHaveLength(2);
 expect(methods).not.toContain("wrestlerProfile");
});

test("Home reminders open the unfinished card and unread locker room directly",async({page})=>{
 const methods:string[]=[];
 const home={...overview,promotion:{...overview.promotion,attention:{
  plannedShows:1,unpreparedShow:true,pendingBackstage:true,
  expiringTalent:false,pendingContractOffers:false}}};
 const planner={
  worldName:"Genesis",promotionName:"AEW",year:1,week:5,
  worldRevision:4,canEdit:true,homeMarketId:"home",venues:[],
  weeks:[{year:1,week:5,offset:0,required:true,major:false,canEdit:true,
   scheduled:[],shows:[{draftId:"week5-card",year:1,week:5,status:"DRAFT",
    eventType:"REGULAR",day:5,marketId:"home",venueId:"arena",
    marketName:"Home",venueName:"Arena",ticketStrategy:"STANDARD",
    ready:false,slots:0,bookingClass:"REGULAR",showSeriesId:null,showName:"Dynamite"}]}]
 };
 const card={showId:"week5-card",year:1,week:5,worldRevision:4,
  canEdit:true,ready:false,day:5,venueId:"arena",showName:"Dynamite",
  promotionName:"AEW",venueName:"Arena",marketName:"Home",
  bookingClass:"REGULAR",ticketStrategy:"STANDARD",championships:[],
  programmes:[],programmeLinks:[],selectedPeople:[],slots:[]};
 const backstage={personId:null,persona:null,personName:"",roster:[
  {personId:"talent-1",name:"Charlie",isCurrent:true,morale:70,momentum:70,
   lastMessage:null,latestIncoming:{archived:false,read_week_index:null,
    status:"PENDING",kind:"ROLE_USAGE",created_week_index:4}},
  {personId:"talent-2",name:"Riley",isCurrent:true,morale:70,momentum:70,
   lastMessage:null,latestIncoming:{archived:false,read_week_index:4,
    status:"NOTED",kind:"GOOD_NEWS",created_week_index:4}}
 ],conversations:[]};
 await page.route("**/api/session",async route=>route.fulfill({json:current}));
 await page.route("**/api/card",async route=>{
  const method=String(route.request().postDataJSON().method);
  methods.push(method);
  await route.fulfill({json:method==="overview"?home:method==="planner"?planner:
   method==="load"?card:method==="backstage"?backstage:{}});
 });
 await page.goto("/#/home");
 await page.getByRole("button",{name:/Finish your booking card/}).click();
 // Planner can redirect immediately to the selected private card after loading.
 // Both the initial shortcut and the final exact-card route are intentional.
 await expect(page).toHaveURL(/#\/(?:planner\/card|card)$/);
 await expect(page.getByRole("heading",{name:"The Card"})).toBeVisible();
 expect(methods).toEqual(["overview","planner","load"]);
 // Card editing stays task-focused; the existing contextual Planner return
 // replaces the retired Management Tools accordion.
 await expect(page.locator("details.ppw-management-menu")).toHaveCount(0);
 await page.getByRole("button",{name:"← Back"}).click();
 await expect(page).toHaveURL(/#\/planner$/);
 await expect(page.getByRole("heading",{name:"Show Planner"})).toBeVisible();
 await expect.poll(()=>methods).toEqual(["overview","planner","load","planner"]);
 await page.goto("/#/home");
 await page.locator(".ppw-home-backstage-action").click();
 await expect(page).toHaveURL(/#\/backstage\/unread$/);
 await expect(page.getByRole("heading",{name:"Messages"})).toBeVisible();
 await expect(page.locator(".ppw-backstage-contact")).toHaveCount(1);
 await expect(page.getByRole("button",{name:/Charlie/})).toBeVisible();
 expect(methods).toEqual(["overview","planner","load","planner","overview","backstage"]);
 await expect(page.getByRole("dialog",{name:"More"})).toBeHidden();
});

test("PWA manifest, service worker and explicit offline shell",async({page,request})=>{
 const manifest=await request.get("/manifest.webmanifest");
 expect(manifest.ok()).toBeTruthy();
 const install=await manifest.json();
 expect(install).toMatchObject({display:"standalone",theme_color:"#101225",start_url:"/",scope:"/"});
 const icons=[["/apple-touch-icon.png",180,null],["/icon-192.png",192,"any"],
  ["/icon-512.png",512,"any"],["/icon-maskable.png",512,"maskable"]] as const;
 for(const [src,size,purpose] of icons){
  if(purpose)expect(install.icons).toContainEqual({src,sizes:`${size}x${size}`,type:"image/png",purpose});
  const response=await request.get(src);
  expect(response.ok()).toBeTruthy();
  const bytes=await response.body();
  expect(bytes.subarray(0,8).toString("hex")).toBe("89504e470d0a1a0a");
  expect([bytes.readUInt32BE(16),bytes.readUInt32BE(20)]).toEqual([size,size]);
 }
 const appIcon=await request.get("/icon.svg");
 expect(appIcon.ok()).toBeTruthy();
 expect(await appIcon.text()).toContain("data:image/webp;base64,");
 const worker=await request.get("/sw.js");
 expect(worker.ok()).toBeTruthy();
 expect(await worker.text()).toContain('url.pathname.startsWith("/api/")');
 // A refreshed shell must evict the old cache-first portrait entries; the
 // original 48 Legends retain their URL paths across this release.
 expect(await worker.text()).toContain('ppw-static-shell-v12');
 for(const [src] of icons)expect(await worker.text()).toContain('"'+src+'"');
 for(const path of ["ppw-showcase-hero.webp","ppw-showcase-header.webp",
  "ppw-showcase-badge.webp","news-official.webp","news-dirt.webp",
  "award-match.webp","award-angle.webp","arena-pulse/weekly-match.webp","arena-pulse/weekly-angle.webp",
  "ppw-intro-stage.webp","news-official-crisp.webp","news-dirt-crisp.webp"]){
  expect(await worker.text()).toContain('"/branding/'+path+'"');
  const image=await request.get("/branding/"+path);
  expect(image.ok()).toBeTruthy();
  const bytes=await image.body();
  expect(bytes.subarray(0,4).toString()).toBe("RIFF");
  expect(bytes.subarray(8,12).toString()).toBe("WEBP");
 }
 expect(await worker.text()).toContain('url.pathname.startsWith("/assets/legends/")');
 expect(await worker.text()).toContain('const updated=await fetch(req)');
 expect(await worker.text()).toContain('key!==CACHE');
 expect(await worker.text()).toContain('caches.delete(key)');
 const offline=await request.get("/offline.html");
 expect(offline.ok()).toBeTruthy();
 expect(await offline.text()).toContain("Bookings, results and contracts are not available offline");
 await page.goto("/");
 await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href","/manifest.webmanifest");
 await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute("href","/apple-touch-icon.png");
});

test("small iPhones have four direct links and More at the bottom",async({page})=>{
 await page.setViewportSize({width:320,height:700});
 await page.route("**/api/session",async route=>route.fulfill({json:current}));
 await page.route("**/api/card",async route=>{
  const method=route.request().postDataJSON().method;
  await route.fulfill({json:method==="overview"?overview:{}});
 });
 await page.goto("/#/home");
 const nav=page.getByRole("dialog",{name:"More"});
 const menu=page.getByRole("button",{name:"More",exact:true});
 await expect(page.locator(".ppw-home-phase-tag")).toBeVisible();
 await expect(page.locator(".ppw-shell-logo")).toHaveAttribute("alt","PPW");
 await expect(page.locator(".ppw-shell-logo")).toHaveAttribute("src","/branding/ppw-showcase-header.webp");
 await expect(page.locator(".ppw-shell-brand strong")).toHaveText("AEW");
 expect(await page.locator(".ppw-account-banner").evaluate(el=>
  getComputedStyle(el).paddingTop)).toMatch(/px$/);
 await expect(menu).toBeVisible();await expect(nav).toBeHidden();
 await expect(page.locator(".ppw-bottom-navigation .ppw-bottom-tab")).toHaveCount(5);
 let overflow=()=>page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
 expect(await overflow()).toBeLessThanOrEqual(1);
 expect(await menu.evaluate(el=>Math.round(el.getBoundingClientRect().height))).toBeGreaterThanOrEqual(44);
 await menu.click();
 await expect(nav).toBeVisible();
 await expect(nav.locator(".ppw-tab")).toHaveCount(0);
 await expect(page.locator(".ppw-bottom-navigation .ppw-bottom-tab span:last-child")).toHaveText(["Home","Book","Roster","World","More"]);
 const search=nav.getByRole("searchbox",{name:"Search management destinations"});
 for(const label of ["Finances","Ratings War","Staff Office","Deals & Markets"]){
  await search.fill(label);
  await expect(nav.getByRole("link",{name:new RegExp(label)})).toBeVisible();
 }
 await nav.getByRole("link",{name:"Deals & Markets"}).click();
 await expect(page).toHaveURL(/#\/commercials$/);
 await expect(page.getByRole("heading",{name:"Commercials",level:1})).toBeVisible();
 await page.getByRole("button",{name:"More",exact:true}).click();
 await nav.getByRole("button",{name:/^Business,/}).click();
 await nav.getByRole("link",{name:/Finances/}).click();
 await expect(page).toHaveURL(/#\/finances$/);
 await expect(page.getByRole("heading",{name:"Finances"})).toBeVisible();
 await page.getByRole("button",{name:"More",exact:true}).click();
 expect(await overflow()).toBeLessThanOrEqual(1);
 await nav.getByRole("button",{name:/^Talent & titles,/}).click();
 await nav.getByRole("link",{name:"Contract Desk"}).click();
 await expect(page).toHaveURL(/#\/contracts$/);
 await expect(nav).toBeHidden();
 await page.setViewportSize({width:390,height:844});
 await page.getByRole("button",{name:"More",exact:true}).click();
 await nav.getByRole("button",{name:/^The industry,/}).click();
 await page.getByRole("link",{name:"PPW Wire & Dirt Sheets"}).click();
 await expect(page).toHaveURL(/#\/news$/);
 await expect(nav).toBeHidden();
 expect(await overflow()).toBeLessThanOrEqual(1);
});
test("verified player can join, claim and reach World without bypassing session authority",async({page})=>{
 let stage=0;
 const mutated:string[]=[];
 await page.route("**/api/session",async route=>{
  const snapshot={...current,overview:{...overview,
   world:{...overview.world,revision:stage},
   membership:stage===0?"NONE":"ACTIVE",
   promotion:stage===2?overview.promotion:null},
   availablePromotions:stage===1?[{id:"aew",name:"AEW",tier:"GLOBAL",
    homeMarketName:"Chicago",rosterSize:43}]:[]};
  await route.fulfill({json:snapshot});
 });
 for(const path of ["/api/join","/api/claim"]){
  await page.route("**"+path,async route=>{
   const body=route.request().postDataJSON();
   expect(route.request().headers()["x-ppw-csrf"]).toBe(current.csrfToken);
   expect(body.expectedRevision).toBe(stage);
   expect(body.playerId).toBeUndefined();
   expect(body.requestId).toBeTruthy();
   if(path==="/api/claim")expect(body.promotionId).toBe("aew");
   mutated.push(path);
   stage++;
   await route.fulfill({json:{status:"APPLIED",result:path==="/api/claim"?
    {claimed:true}:{joined:true}}});
  });
 }
 await page.route("**/api/card",async route=>route.fulfill({json:overview}));
 await page.goto("/#/home");
 await expect(page.getByRole("heading",{name:"Join the World"})).toBeVisible();
 await expect(page.getByRole("dialog",{name:"More"})).toBeHidden();
 await page.getByRole("button",{name:"Join World"}).click();
 await expect(page.getByRole("heading",{name:"Choose your promotion"})).toBeVisible();
 await expect(page.getByText("Home territory · Chicago")).toBeVisible();
 await expect(page.getByText("43 signed wrestlers")).toBeVisible();
 await page.getByRole("button",{name:"Run this promotion"}).click();
 await expect(page.getByRole("heading",{name:"Name your promotion"})).toBeVisible();
 await page.getByRole("button",{name:"Keep AEW"}).click();
 await expect(page.locator(".ppw-home-phase-tag")).toBeVisible();
 await expect(page.getByRole("button",{name:"More",exact:true})).toBeVisible();
 await expect(page.getByRole("dialog",{name:"More"})).toBeHidden();
 await expect(page.getByRole("complementary",{name:"First show guide"})).toBeVisible();
 await page.reload();
 await page.getByRole("button",{name:"Dismiss first show guide"}).click();
 await page.reload();
 await expect(page.getByRole("complementary",{name:"First show guide"})).toHaveCount(0);
 expect(mutated).toEqual(["/api/join","/api/claim"]);
});

test("slow abandoned results cannot overwrite the next mobile workspace",async({page})=>{
 let releaseShow!:()=>void;
 const gate=new Promise<void>(resolve=>{releaseShow=resolve;});
 let showStarted!:()=>void;
 const requested=new Promise<void>(resolve=>{showStarted=resolve;});
 await page.route("**/api/session",async route=>route.fulfill({json:current}));
 await page.route("**/api/card",async route=>{
  const p=route.request().postDataJSON();
  if(p.method==="resultsArchive")return route.fulfill({json:{
   items:[{showId:"show-one",year:1,week:4,
    matchCount:2,angleCount:1,crowdResponse:72,showName:"Saturday Spectacle"}],
   nextCursor:null
  }});
  if(p.method==="results"){
   showStarted();
   await gate;
   return route.fulfill({json:{bad:"incomplete receipt"}});
  }
  return route.fulfill({json:p.method==="overview"?overview:{}});
 });
 await page.goto("/#/results");
 await expect(page.getByRole("button",{name:/Saturday Spectacle/})).toBeVisible();
 await page.getByRole("button",{name:/Saturday Spectacle/}).click();
 await requested;
 const nav=page.getByRole("dialog",{name:"More"});
 await page.getByRole("button",{name:"More",exact:true}).click();
 await nav.getByRole("button",{name:/^The industry,/}).click();
 await page.getByRole("link",{name:"PPW Wire & Dirt Sheets"}).click();
 await expect(page).toHaveURL(/#\/news$/);
 releaseShow();
 await page.waitForTimeout(250);
 await expect(page).toHaveURL(/#\/news$/);
 await expect(page.locator("#game > .ppw-workspace")).toHaveCount(1);
 await expect(page.locator("#game .ppw-archive-hero")).toHaveCount(0);
 expect(await page.evaluate(()=>
  document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
});

test("Backstage phone inbox stays visible without seeded personas; local filters do not query Neon",async({page})=>{
 const methods:string[]=[];
 await page.route("**/api/session",async route=>route.fulfill({json:current}));
 await page.route("**/api/card",async route=>{
  const request=route.request().postDataJSON();
  methods.push(request.method);
  if(request.method==="overview")return route.fulfill({json:overview});
  if(request.method==="backstage")return route.fulfill({json:{
   personId:null,persona:null,personName:"",roster:[{
    personId:"p-adams",name:"Ava Adams",isCurrent:true,morale:65,
    momentum:52,lastMessage:null,latestIncoming:{
     archived:false,read_week_index:null,status:"PENDING",
     kind:"ROLE_USAGE",created_week_index:0}
   },{
    personId:"p-stone",name:"Ben Stone",isCurrent:true,morale:75,
    momentum:66,lastMessage:null,latestIncoming:{
     archived:false,read_week_index:0,status:"NOTED",
     kind:"GOOD_NEWS",created_week_index:0}
   }],conversations:[]
  }});
  await route.fulfill({json:{}});
 });
 await page.goto("/#/backstage");
 await expect(page.getByRole("heading",{name:"Messages"})).toBeVisible();
 await expect(page.locator(".ppw-messenger.ppw-messenger-inbox")).toHaveCount(1);
 await expect(page.locator("#account")).toBeHidden();
 await expect(page.locator(".ppw-bottom-navigation")).toBeVisible();
 await expect(page.getByRole("button",{name:"Leave Backstage"})).toBeVisible();
 await expect(page.getByRole("navigation",{name:"Backstage inbox views"})).toBeVisible();
 await expect(page.getByRole("button",{name:"People",exact:true})).toBeVisible();
 // The approved dark inbox replaces the legacy masthead and panel palette.
 await expect(page.getByRole("heading",{name:"Messages"})).toHaveCSS("color","rgb(243, 247, 251)");
 const inboxContrast=await page.locator(".ppw-backstage-contact").first().evaluate(card=>{
  const luminance=(value:string)=>[...(value.match(/\d+/g)??[])].slice(0,3).map(Number).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i]!,0);
  const style=getComputedStyle(card);
  const backgrounds=style.backgroundImage.match(/rgb\([^)]+\)/g)??[style.backgroundColor];
  const labels=[...card.querySelectorAll(".ppw-backstage-contact-top strong,.ppw-backstage-contact-preview,.ppw-backstage-contact-stamp")];
  return {labels:labels.length,ratio:Math.min(...labels.flatMap(label=>backgrounds.map(bg=>{const a=luminance(getComputedStyle(label).color),b=luminance(bg);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);})))};
 });
 expect(inboxContrast.labels).toBeGreaterThanOrEqual(2);
 expect(inboxContrast.ratio).toBeGreaterThanOrEqual(4.5);
 await expect(page.getByRole("searchbox",{name:"Search Backstage conversations"})).toBeVisible();
 await expect(page.locator(".ppw-pulse-inbox-status")).toContainText("2 conversations");
 await expect(page.locator(".ppw-pulse-inbox-status")).toContainText("1 unread");
 await expect(page.locator(".ppw-messenger-awaiting")).toHaveCount(1);
 await expect(page.locator(".ppw-backstage-contact")).toHaveCount(2);
 await expect(page.locator(".ppw-backstage-avatar")).toHaveCount(2);
 const before=methods.length;
 await openDisclosure(page,".ppw-backstage-secondary");
 await page.getByRole("button",{name:"Unread"}).click();
 await expect(page.locator(".ppw-backstage-contact")).toHaveCount(1);
 await expect(page.getByRole("button",{name:/Ava Adams/})).toBeVisible();
 expect(methods.length,"Inbox filter is client-only").toBe(before);
 const search=page.getByRole("searchbox",{name:"Search Backstage conversations"});
 await search.fill("Nobody matches");
 await expect(page.getByText("No matching conversations.")).toBeVisible();
 expect(methods.length,"Inbox search is client-only").toBe(before);
});

test("Backstage messages read and archive in place without fetching the entire inbox again",async({page})=>{
 const methods:string[]=[];
 const contact={personId:"ada",name:"Ada Stone",isCurrent:true,morale:67,momentum:58,
  lastMessage:null,latestIncoming:{request_id:"c-1",kind:"CONTRACT",status:"PENDING",
   created_week_index:4,read_week_index:null,archived:false}};
 const common={personId:"ada",personName:"Ada Stone",
  roster:[contact],worldYear:1,worldWeek:5,worldRevision:4,canEdit:false,
  persona:{personaName:"Ada Stone",gimmickId:"AUTHENTIC",
   primaryStyle:"TECHNICAL",secondaryStyle:null,signatureMoves:[],finishingMoves:[]},
  recentRequests:[],documentedAlternates:[],history:[],archetypes:[],
  nextPitchWeek:0,
  conversations:[{conversationId:"c-1",kind:"CONTRACT",
   createdWeekIndex:4,respondedWeekIndex:null,relatedPersonId:null,
   status:"PENDING",decision:null,dueWeekIndex:null,promisedRole:null,
   observedMatchShows:null,observedFeaturedShows:null,
   assessmentReason:null,trustDelta:0,workingVerifiedShows:null,
   workingTrustDelta:null,averageCrowd:null,verifiedSinglesShows:null,
   professionalTrust:null,verifiedTagShows:null,averageExecution:null,
   followThroughWeekIndex:null,followThroughKind:null}]};
 await page.route("**/api/session",async route=>route.fulfill({json:current}));
 await page.route("**/api/card",async route=>{
  const req=route.request().postDataJSON();
  const method=String(req.method);methods.push(method);
  await route.fulfill({json:method==="backstage"?common:
   method==="markBackstageRead"?{readCount:1}:
   method==="backstageArchive"?{personId:"ada",
    archivedThroughWeekIndex:req.archived?4:-1}:{}});
 });
 await page.goto("/#/backstage");
 const list=page.locator(".ppw-backstage-contact");
 await expect(list).toHaveCount(1);
 await expect(list.first()).toContainText(/(?:deal is nearly up|contract.s coming up|deal runs out)/i);
 const initial=methods.filter(m=>m==="backstage").length;
 await list.first().click();
 await expect(page.getByLabel("Conversation with Ada Stone")).toBeVisible();
 expect(methods.filter(m=>m==="backstage").length).toBe(initial+1);
 await expect.poll(()=>methods.filter(m=>m==="markBackstageRead").length).toBe(1);
 await expect(page.locator(".ppw-persona-chat .ppw-backstage-date")).toContainText(["Y1 W5"]);
 await page.getByRole("button",{name:"Back to messages"}).click();
 await expect(page.locator(".ppw-pulse-inbox-status")).toContainText("1 conversation");
 await expect(page.locator(".ppw-backstage-unread-dot")).toHaveCount(0);
 expect(methods.filter(m=>m==="backstage").length).toBe(initial+1);
 await page.locator(".ppw-backstage-contact").first().click();
 await page.locator("summary").filter({hasText:"Conversation options"}).click();
 await page.getByRole("button",{name:"Archive conversation"}).click();
 await expect(page.getByRole("button",{name:"Archive",exact:true})).toHaveClass(/ppw-persona-selected/);
 await expect(page.locator(".ppw-backstage-contact")).toHaveCount(1);
 expect(methods.filter(m=>m==="backstage").length).toBe(initial+1);
 expect(methods.filter(m=>m==="backstageArchive")).toHaveLength(1);
});

test("Programme casting opens the universal wrestler dossier without erasing its creative selections",async({page})=>{
 const calls:string[]=[];
 const story={
  year:1,week:5,worldRevision:4,canEdit:true,
  people:[{kind:"PERSON",refId:"alice",name:"Alice"},{kind:"PERSON",refId:"bob",name:"Bob"}],
  teams:[],championships:[],
  programmes:[{
   programmeId:"feud-1",status:"ACTIVE",heat:61,repetition:3,
   activityCount:2,matchCount:1,segmentCount:1,sideAWins:1,sideBWins:0,draws:0,
   championshipId:null,startedWeekIndex:2,endedWeekIndex:null,recentActivity:[],
   sideA:[{kind:"PERSON",refId:"alice",name:"Alice"}],
   sideB:[{kind:"PERSON",refId:"bob",name:"Bob"}]
  }]
 };
 const dossier={
  personId:"alice",name:"Alice",division:"WOMEN",status:"ACTIVE",
  careerStage:"REGULAR",popularity:62,recognition:63,momentum:64,morale:70,
  inRingQuality:76,matchCraft:70,presentation:79,stamina:68,safety:85,
  fatigue:0,wear:0,alignment:"FACE",canEdit:false,onYourRoster:true,
  sharedHuman:false,currentWeekIndex:4,worldRevision:4,
  persona:{personaName:"Alice",gimmickId:"AUTHENTIC",primaryStyle:"TECHNICAL",
   secondaryStyle:null,signatureMoves:[],finishingMoves:[]},
  contracts:[],teams:[],stables:[],connections:[],history:[]
 };
 await page.route("**/api/session",async route=>route.fulfill({json:current}));
 await page.route("**/api/card",async route=>{
  const method=String(route.request().postDataJSON().method);
  calls.push(method);
  await route.fulfill({json:method==="programmes"?story:
   method==="wrestlerProfile"?dossier:
   method==="wrestlerCareer"?{personId:"alice",
    summary:{matches:0,wins:0,losses:0,singles:0,tag:0,ratedMatches:0,
     averageStars:null,bestStars:null,injuries:0},
    recent:[],singlesTitles:[]}:{}});
 });
 await page.goto("/#/programmes");
 await expect(page.getByRole("heading",{name:"Programmes"})).toBeVisible();
 await expect(page.getByRole("button",{name:"Open Alice's wrestler dossier"})).toBeVisible();
 expect(calls.filter(x=>x==="wrestlerProfile")).toHaveLength(0);
 await page.getByText("New programme",{exact:true}).click();
 const selectors=page.getByRole("button",{name:/^Side [AB] participant/});
 await selectors.nth(0).click();
 await page.getByRole("dialog",{name:"Side A participant 1"}).getByRole("button",{name:"Alice",exact:true}).click();
 await selectors.nth(1).click();
 await page.getByRole("dialog",{name:"Side B participant 1"}).getByRole("button",{name:"Bob",exact:true}).click();
 await page.getByRole("button",{name:"View Alice's dossier ↗"}).click();
 const dialog=page.getByRole("dialog",{name:"Wrestler dossier"});
 await expect(dialog).toBeVisible();
 await expect(dialog.getByRole("heading",{name:"Alice",level:1})).toBeVisible();
 await expect(dialog.getByText("Alice",{exact:true}).first()).toBeVisible();
 expect(calls.filter(x=>x==="programmes")).toHaveLength(1);
 expect(calls.filter(x=>x==="wrestlerProfile")).toHaveLength(1);
 expect(calls.filter(x=>x==="wrestlerCareer")).toHaveLength(0);
 await dialog.getByRole("button",{name:"‹ Back"}).click();
 await expect(dialog).toHaveCount(0);
 await expect(selectors.nth(0)).toContainText("Alice");
 await expect(selectors.nth(1)).toContainText("Bob");
 expect(calls.filter(x=>x==="programmes")).toHaveLength(1);
});

test("Post-show creative direction follows the latest completed rivalry match without booking a card",async({page})=>{
 const methods:string[]=[];
 let selected:"PURSUE_REMATCH"|"PLAN_RETALIATION"|"LET_STAND"|null=null;
 let revision=4;
 await page.route("**/api/session",async route=>route.fulfill({json:current}));
 await page.route("**/api/card",async route=>{
  const data=route.request().postDataJSON();
  methods.push(data.method);
  if(data.method==="chooseProgrammeDirection"){
   expect(data.programmeId).toBe("feud-test");
   expect(data.sourceShowId).toBe("show-last");
   expect(data.sourceSlotId).toBe("main");
   expect(data.expectedRevision).toBe(revision);
   selected=data.choice;revision++;
   await route.fulfill({json:{status:"APPLIED"}});return;
  }
  const direction=selected?{choice:selected,showId:"show-last",slotId:"main",weekIndex:3}:null;
  await route.fulfill({json:data.method==="programmes"?{
   year:1,week:5,canEdit:true,worldRevision:revision,
   people:[],teams:[],championships:[],
   programmes:[{programmeId:"feud-test",status:"ACTIVE",heat:74,
    repetition:15,activityCount:1,matchCount:1,segmentCount:0,
    sideAWins:1,sideBWins:0,draws:0,championshipId:null,
    startedWeekIndex:1,endedWeekIndex:null,
    sideA:[{kind:"PERSON",refId:"alex",name:"Alex"}],
    sideB:[{kind:"PERSON",refId:"jules",name:"Jules"}],
    latestFollowUp:direction,
    recentActivity:[{showId:"show-last",slotId:"main",kind:"MATCH",
     weekIndex:3,crowdResponse:86}]
   }]
  }:{}});
 });
 await page.goto("/#/programmes");
 await page.getByRole("button",{name:"Plan",exact:true}).click();
 await expect(page.locator(".ppw-programme-strategy")).toHaveCount(0);
 await page.getByRole("button",{name:"Raise the cost of another loss"}).click();
 await expect(page.locator(".ppw-programme-direction-record"))
  .toContainText("Pursue a rematch");
 await page.getByRole("button",{name:"Change course deliberately"}).click();
 await expect(page.locator(".ppw-programme-direction-record"))
  .toContainText("Let the result stand");
 await expect(page.locator('.ppw-programme-decision .ppw-programme-action[aria-pressed="true"]'))
  .toHaveCount(1);
 expect(methods.filter(m=>m==="chooseProgrammeDirection")).toHaveLength(2);
 expect(methods.filter(m=>m==="programmes")).toHaveLength(3);
 expect(methods).not.toContain("save");
 expect(methods).not.toContain("results");
 // Booking the next chapter is part of the Story overview, while
 // Creative decisions and previous follow-up live in the Plan tab.
 await page.getByRole("button",{name:"Story",exact:true}).click();
 await expect(page.getByRole("button",{name:"Book next chapter"})).toBeVisible();
});

test("Industry featured wrestlers load only on expansion, cache through local filters and open the universal dossier",async({page})=>{
 const requests:string[]=[];
 const hub={
  worldName:"Genesis",year:1,week:5,phase:"OPEN",nextLockEpoch:Date.now()/1000+3000,
  ownPromotionId:"aew",ownPromotionName:"AEW",
  promotions:[
   {promotionId:"aew",name:"AEW",tier:"GLOBAL",rank:1,mediaReach:80,
    managementMode:"HUMAN",latestCompletedWeekIndex:null,
    recentAverageCrowd:null,recentShowCount:0,isYours:true},
   {promotionId:"wwe",name:"WWE",tier:"GLOBAL",rank:2,mediaReach:70,
    managementMode:"AI",latestCompletedWeekIndex:null,
    recentAverageCrowd:null,recentShowCount:0,isYours:false}
  ],broadcasts:[]
 };
 const featured={promotionId:"wwe",promotionName:"WWE",moreThanEight:false,
  people:[{personId:"cody",name:"Cody Rhodes",division:"MEN",gimmickId:"HERO",primaryStyle:"TECHNICAL",
   alignment:"FACE",popularity:95,recognition:97,momentum:88,
   inRingQuality:86,matchCraft:87,presentation:92}]};
 await page.route("**/api/session",async route=>route.fulfill({json:current}));
 await page.route("**/api/card",async route=>{
  const method=String(route.request().postDataJSON().method);
  requests.push(method);
  await route.fulfill({json:method==="industry"?hub:
   method==="industryFeatured"?featured:{}});
 });
 await page.goto("/#/industry");
 await expect(page.getByRole("heading",{name:"Industry"})).toBeVisible();
 expect(requests).toEqual(["industry"]);
 const rival=page.locator("details.ppw-industry-company").filter({hasText:"WWE"});
 await rival.locator("summary").click();
 await expect(rival.getByRole("heading",{name:"Featured wrestlers"})).toBeVisible();
 await expect(rival.getByText("Cody Rhodes",{exact:true})).toBeVisible();
 expect(requests.filter(x=>x==="industryFeatured")).toHaveLength(1);
 await page.getByLabel("Search promotions").fill("AEW");
 await expect(rival).toHaveCount(0);
 await page.getByLabel("Search promotions").fill("");
 const restored=page.locator("details.ppw-industry-company").filter({hasText:"WWE"});
 await restored.locator("summary").click();
 await expect(restored.getByText("Cody Rhodes",{exact:true})).toBeVisible();
 await expect(restored.locator(".ppw-wrestler-badges")).toContainText("WWE");
 await expect(restored.locator(".ppw-wrestler-identity")).toHaveText("Hero · Technical");
 await expect(restored.locator(".ppw-wrestler-alignment")).toHaveText("FACE");
 await expect(restored.locator(".ppw-wrestler-stats")).toHaveCount(0);
 await expect(restored.locator(".ppw-wrestler-fans")).toBeVisible();
 expect(requests.filter(x=>x==="industryFeatured")).toHaveLength(1);
 expect(requests.filter(x=>x==="industryFeatured")).toHaveLength(1);
 await restored.locator(".ppw-wrestler-card").click();
 await expect(page.getByRole("dialog",{name:"Wrestler dossier"})).toBeVisible();
 expect(requests.filter(x=>x==="wrestlerProfile")).toHaveLength(1);
});

test("Business event pulse reuses loaded receipts and opens detailed accounts without another request",async({page})=>{
 await page.setViewportSize({width:320,height:700});
 const methods:string[]=[];
 const business={
  name:"AEW",tier:"GLOBAL",year:1,week:5,phase:"OPEN",
  cash:5000000,debt:0,lastWeeklyNet:700,runwayWeeks:null,financialDistress:"HEALTHY",
  weeklyMediaIncome:10000,weeklySponsorIncome:2000,weeklyFixedOverhead:5000,
  weeklyGuarantees:1000,recurringMargin:6000,
  shows:[{
   showId:"event-new",year:1,week:4,name:"Collision",
   bookingClass:"REGULAR",attendance:2500,expectedDemand:2700,
   gateRevenue:5000,venueCost:1000,productionCost:1400,travelCost:200,
   appearanceFees:400,totalCost:3000,netResult:2000,incrementalCash:1800
  },{
   showId:"event-old",year:1,week:3,name:"Rampage",
   bookingClass:"REGULAR",attendance:800,expectedDemand:950,
   gateRevenue:1000,venueCost:1000,productionCost:800,travelCost:100,
   appearanceFees:100,totalCost:2000,netResult:-1000,incrementalCash:-1200
  }],
  territories:[]
 };
 await page.route("**/api/session",async route=>route.fulfill({json:current}));
 await page.route("**/api/card",async route=>{
  const method=route.request().postDataJSON().method;
  methods.push(method);
  await route.fulfill({json:method==="business"?business:overview});
 });
 await page.goto("/#/business-events");
 await expect(page.getByRole("heading",{name:"Event Accounts",level:1})).toBeVisible();
 await expect(page.getByText("Event result",{exact:true}).first()).toBeVisible();
 await expect(page.locator(".ppw-business-metric").filter({hasText:"Event result"}).locator("strong")).toContainText("1,000");
 const group=page.getByRole("group",{name:"Event profit and loss"});
 await expect(group).toBeVisible();
 await expect(group.getByRole("button")).toHaveCount(2);
 await group.getByRole("button",{name:/Collision/}).click();
 await page.getByRole("button",{name:"Open event account ↓"}).click();
 const expanded=page.locator('details.ppw-business-show[data-show-id="event-new"]');
 await expect(expanded).toHaveAttribute("open","");
 await expect(expanded.getByText("Gate revenue")).toBeVisible();
 await expect(page.getByRole("dialog",{name:"More"})).toBeHidden();
 expect(methods).toEqual(["business"]);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
});

test("Annual show editor previews real weeks, catches clashing PPVs and never polls",async({page})=>{
 const flagship={seriesId:"weekly",name:"Dynamite",role:"FLAGSHIP",
  eventType:"REGULAR",cadenceWeeks:1,anchorWeek:0,importance:70,active:true};
 const ppv={seriesId:"premium",name:"All In",role:"PREMIUM",
  eventType:"MAJOR",cadenceWeeks:52,anchorWeek:5,importance:95,active:true};
 const view={promotionName:"AEW",year:1,week:5,worldRevision:4,canEdit:true,
  series:[flagship,ppv],weeks:[],worldWeeks:[]};
 const calls:{method:string;payload:Record<string,unknown>}[]=[];
 await page.setViewportSize({width:360,height:780});
 await page.route("**/api/session",async route=>route.fulfill({json:current}));
 await page.route("**/api/card",async route=>{
  const payload=route.request().postDataJSON() as Record<string,unknown>;
  const method=String(payload.method);calls.push({method,payload});
  await route.fulfill({json:method==="calendar"?view:{status:"APPLIED"}});
 });
 await page.goto("/#/calendar");
 await page.getByText("Manage recurring events",{exact:true}).click();
 await page.getByRole("button",{name:"+ Add event"}).click();
 await page.getByRole("textbox",{name:"Event name"}).fill("Summer Clash");
 const frequency=page.getByRole("combobox",{name:"Repeat frequency"});
 await frequency.selectOption("13");
 await expect(page.locator(".ppw-calendar-forecast-dates")).toContainText("YEAR 1 · WEEK 5");
 await frequency.selectOption("52");
 await page.getByRole("spinbutton",{name:"First week in repeat cycle"}).fill("6");
 await expect(page.locator(".ppw-calendar-forecast-warning")).toContainText(/Only one additional PPV/i);
 await expect(page.getByRole("button",{name:"Save event"})).toBeDisabled();
 expect(calls.map(x=>x.method)).toEqual(["calendar"]);
 await page.getByRole("spinbutton",{name:"First week in repeat cycle"}).fill("7");
 await expect(page.locator(".ppw-calendar-forecast-dates")).toContainText("YEAR 1 · WEEK 7");
 await expect(page.locator(".ppw-calendar-forecast-dates")).toContainText("YEAR 2 · WEEK 7");
 await expect(page.getByRole("button",{name:"Save event"})).toBeEnabled();
 await page.getByRole("button",{name:"Save event"}).click();
 await expect(page.getByRole("heading",{name:"Create recurring event"})).toHaveCount(0);
 const saved=calls.find(x=>x.method==="saveCalendar")?.payload;
 expect(saved?.series).toMatchObject({name:"Summer Clash",cadenceWeeks:52,anchorWeek:6,
  role:"SPECIAL",eventType:"MAJOR"});
 await expect.poll(()=>calls.filter(x=>x.method==="calendar").length).toBe(2);
 expect(calls.map(x=>x.method)).toEqual(["calendar","saveCalendar","calendar"]);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
});

test("Venue briefing uses original dollar pricing and live local-rival facts with no extra reads",async({page})=>{
 const methods:string[]=[];
 const calendar={seriesId:"weekly",name:"Saturday Showcase",role:"FLAGSHIP",
  eventType:"REGULAR",cadenceWeeks:1,anchorWeek:0,importance:70,active:true};
 const planner={worldName:"Genesis",promotionName:"AEW",year:1,week:5,
  worldRevision:4,canEdit:true,homeMarketId:"home",
  venues:[{venueId:"arena",marketId:"home",marketName:"Home Territory",
   name:"Main Arena",capacity:4000,weeklyHireCost:12000,
   awareness:68,liveStrength:59,loyalty:65,
   audiencePotential:75,wrestlingInterest:80,spendingIndex:95,
   prestige:77,productionSuitability:82,home:true,
   strongestRival:{name:"WWE",tier:"GLOBAL",liveStrength:84,basedHere:false}}],
  weeks:[{year:1,week:5,offset:0,required:true,major:false,canEdit:true,
   shows:[],scheduled:[calendar]}]};
 await page.route("**/api/session",async route=>route.fulfill({json:current}));
 await page.route("**/api/card",async route=>{
  const method=String(route.request().postDataJSON().method);
  methods.push(method);await route.fulfill({json:method==="planner"?planner:{}});
 });
 await page.goto("/#/planner");
 await expect(page.getByRole("heading",{name:"Show Planner"})).toBeVisible();
 await expect(page.getByText(/HOME MARKET\s*\/\s*Home Territory/)).toBeVisible();
 await page.getByRole("button",{name:/Plan Saturday Showcase/}).click();
 await expect(page.getByText(/LOCAL COMPETITION/)).toBeVisible();
 await expect(page.getByText(/WWE/)).toBeVisible();
 await expect(page.getByText(/Prestige/)).toBeVisible();
 const venue=page.getByRole("combobox",{name:"Show venue"});
 const option=await venue.locator("option:checked").innerText();
 expect(option).toContain("$");expect(option).not.toContain("£");
 await expect(page.getByText(/Hire cost:/)).toContainText(/12,000/);
 expect(methods).toEqual(["planner"]);
});
test("Calendar highlights flagship and premium broadcasts without additional reads",async({page})=>{
 await page.setViewportSize({width:360,height:780});
 const flagship={seriesId:"weekly",name:"Dynamite",role:"FLAGSHIP",
  eventType:"REGULAR",cadenceWeeks:1,anchorWeek:0,importance:70,active:true};
 const ppv={seriesId:"premium",name:"All In",role:"PREMIUM",
  eventType:"MAJOR",cadenceWeeks:52,anchorWeek:5,importance:95,active:true};
 const calendar={promotionName:"AEW",year:1,week:5,worldRevision:4,canEdit:true,
  series:[flagship,ppv],weeks:[
   {year:1,week:5,offset:0,shows:[flagship]},
   {year:1,week:6,offset:1,shows:[ppv]}
  ],
  worldWeeks:[{year:1,week:6,offset:1,events:[{
   promotionId:"wwe",promotionName:"WWE",seriesId:"mania",name:"WrestleMania",
   role:"PREMIUM",eventType:"MAJOR",importance:99
  }]}]
 };
 const methods:string[]=[];
 await page.route("**/api/session",async route=>route.fulfill({json:current}));
 await page.route("**/api/card",async route=>{
  const method=route.request().postDataJSON().method;
  methods.push(method);
  await route.fulfill({json:method==="calendar"?calendar:overview});
 });
 await page.goto("/#/calendar");
 await expect(page.getByRole("heading",{name:"Show Calendar"})).toBeVisible();
 await expect(page.locator(".ppw-calendar-event-weekly").getByText("Dynamite")).toBeVisible();
 await expect(page.locator(".ppw-calendar-event-major").getByText("All In")).toBeVisible();
 await page.getByRole("button",{name:"PPVs & specials"}).click();
 await expect(page.locator(".ppw-calendar-occurrence")).toHaveCount(1);
 await expect(page.locator(".ppw-calendar-occurrence").getByText("All In")).toBeVisible();
 await page.getByRole("button",{name:"Across the World"}).click();
 await expect(page.locator(".ppw-calendar-event-major").getByText("WrestleMania")).toBeVisible();
 await expect(page.locator(".ppw-calendar-event-strap")).toContainText(["WWE"]);
 expect(methods).toEqual(["calendar"]);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
});

test("Calendar shows only owned booked venues and opens the correct six-week PPV planning form",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const flagship={seriesId:"weekly",name:"Dynamite",role:"FLAGSHIP",
  eventType:"REGULAR",cadenceWeeks:1,anchorWeek:0,importance:70,active:true};
 const ppv={seriesId:"premium",name:"All In",role:"PREMIUM",
  eventType:"MAJOR",cadenceWeeks:52,anchorWeek:5,importance:95,active:true};
 const calendar={promotionId:"aew",promotionName:"AEW",year:1,week:5,
  worldRevision:4,canEdit:true,series:[flagship,ppv],
  bookings:[{draftId:"own",year:1,week:5,bookingClass:"REGULAR",showSeriesId:"weekly",
   showName:"Dynamite",status:"DRAFT",day:5,venueName:"AEW Arena",
   marketName:"New York",ready:false}],
  weeks:[{year:1,week:5,offset:0,shows:[flagship]},
   {year:1,week:6,offset:1,shows:[flagship,ppv]}],
  worldWeeks:[{year:1,week:5,offset:0,events:[{
   promotionId:"wwe",promotionName:"WWE",seriesId:"wwe-weekly",
   name:"Raw",role:"FLAGSHIP",eventType:"REGULAR",importance:85
  }]},{year:1,week:6,offset:1,events:[{
   promotionId:"wwe",promotionName:"WWE",seriesId:"wwe-ppv",
   name:"WrestleMania",role:"PREMIUM",eventType:"MAJOR",importance:99
  }]}]};
 const venue={venueId:"arena",marketId:"home",marketName:"Home Market",
  name:"AEW Arena",capacity:3000,weeklyHireCost:6000,
  awareness:70,liveStrength:68,loyalty:72,
  audiencePotential:75,wrestlingInterest:80,spendingIndex:95,
  prestige:80,productionSuitability:84,home:true,strongestRival:null};
 const planner={worldName:"Genesis",promotionName:"AEW",year:1,week:5,
  worldRevision:4,canEdit:true,homeMarketId:"home",venues:[venue],
  venuePressure:[],weeks:[{year:1,week:5,offset:0,
   required:true,major:false,canEdit:true,shows:[],scheduled:[flagship]},
   {year:1,week:6,offset:1,required:true,major:true,canEdit:true,
    shows:[],scheduled:[flagship,ppv]}]};
 const calls:{method:string;payload:Record<string,unknown>}[]=[];
 await page.route("**/api/session",async route=>route.fulfill({json:current}));
 await page.route("**/api/card",async route=>{
  const payload=route.request().postDataJSON() as Record<string,unknown>;
  const method=String(payload.method);calls.push({method,payload});
  await route.fulfill({json:method==="calendar"?calendar:
   method==="planner"?planner:
   method==="planShow"?{status:"APPLIED",result:{draftId:"new-premium"}}:{}});
 });
 await page.goto("/#/calendar");
 await expect(page.getByText("Card in progress")).toBeVisible();
 await expect(page.getByText("Day 5 · AEW Arena · New York")).toBeVisible();
 await expect(page.getByRole("button",{name:"Open this card"})).toBeVisible();
 await expect(page.getByRole("button",{name:"Plan this show"})).toHaveCount(2);
 await page.getByRole("button",{name:"Across the World"}).click();
 await expect(page.locator(".ppw-dynamic-event-heading").filter({
  hasText:"WrestleMania"
 })).toBeVisible();
 await expect(page.locator(".ppw-dynamic-event-heading").filter({
  hasText:"Raw"
 })).toBeVisible();
 await expect(page.getByText("AEW Arena")).toHaveCount(0);
 await page.getByRole("button",{name:"PPVs & specials"}).click();
 await expect(page.getByText("Raw")).toHaveCount(0);
 await expect(page.locator(".ppw-dynamic-event-heading").filter({
  hasText:"WrestleMania"
 })).toBeVisible();
 await page.getByRole("button",{name:"My shows"}).click();
 await page.getByRole("button",{name:"All events"}).click();
 const premium=page.locator(".ppw-calendar-event-major");
 await premium.getByRole("button",{name:"Plan this show"}).click();
 await expect(page.getByRole("heading",{name:"Show Planner"})).toBeVisible();
 await expect(page.getByText("Booking: All In")).toBeVisible();
 await expect(page.getByRole("button",{name:"Save show"})).toBeVisible();
 await page.getByRole("button",{name:"Save show"}).click();
 await expect.poll(()=>calls.filter(x=>x.method==="planShow").length).toBe(1);
 const saved=calls.find(x=>x.method==="planShow")!.payload;
 expect(saved).toMatchObject({year:1,week:6,showSeriesId:"premium",eventType:"MAJOR"});
 await expect.poll(()=>calls.map(x=>x.method)).toEqual(["calendar","planner","planShow","planner"]);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
});

test("iPhone venue choices show rival interest and save without repeated Planner reads",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const methods:string[]=[];
 const venue=(venueId:string,name:string)=>({
  venueId,marketId:"home",marketName:"Home territory",name,capacity:1500,
  weeklyHireCost:25000,prestige:60,productionSuitability:75,
  awareness:55,liveStrength:55,loyalty:50,audiencePotential:70,
  wrestlingInterest:73,spendingIndex:82,strongestRival:null,home:true
 });
 const planner={
  worldName:"Genesis",promotionName:"AEW",year:1,week:5,
  worldRevision:4,canEdit:true,homeMarketId:"home",
  venues:[venue("arena","Main Arena"),venue("hall","Town Hall")],
  venuePressure:[{year:1,week:5,day:5,venueId:"arena",otherPromotions:2}],
  weeks:[{year:1,week:5,offset:0,required:true,major:false,canEdit:true,
   shows:[],scheduled:[{seriesId:"tv",name:"weekly show",role:"FLAGSHIP",
    eventType:"REGULAR",cadenceWeeks:1,anchorWeek:0,importance:70,active:true}]}]
 };
 await page.route("**/api/session",async route=>route.fulfill({json:current}));
 await page.route("**/api/card",async route=>{
  const input=route.request().postDataJSON();
  methods.push(String(input.method));
  if(input.method==="planShow"){
   expect(input.day).toBe(5);
   expect(input.venueId).toBe("hall");
   await route.fulfill({json:{status:"APPLIED",result:{draftId:"first"}}});
  }else await route.fulfill({json:input.method==="planner"?planner:{}});
 });
 await page.goto("/#/planner");
 await page.getByRole("button",{name:"Plan weekly show"}).click();
 await expect(page.getByText("Other promotions are eyeing this venue")).toBeVisible();
 await expect(page.getByText(/2 other promotions have planned a show/)).toBeVisible();
 await page.getByRole("button",{name:"Choose Town Hall instead"}).click();
 await expect(page.getByText(/No other promotion currently has a show planned/)).toBeVisible();
 await page.getByRole("button",{name:"Save show"}).click();
 // The authoritative response is asynchronous: wait for the subsequent
 // single workspace refresh, rather than sampling the request log mid-flight.
 await expect.poll(()=>methods.length).toBe(3);
 await expect(page.getByRole("button",{name:"Plan weekly show"})).toBeVisible();
 expect(methods).toEqual(["planner","planShow","planner"]);
});

test("iPhone reorders a match together with its attached post-match angle",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const a={personId:"alice",contractId:"da"};
 const b={personId:"bob",contractId:"db"};
 const c={personId:"charlie",contractId:"dc"};
 const d={personId:"dana",contractId:"dd"};
 const bout=(people:[typeof a,typeof b])=>({
  matchType:"SINGLES",family:"INDIVIDUAL",participants:people,
  sides:[{sideId:"A",participants:[people[0]]},{sideId:"B",participants:[people[1]]}],
  scriptedWinnerSide:"A",plannedFinish:"CLEAN_PIN",intent:"COMPETITIVE",
  plannedLengthMinutes:12
 });
 const slots=[
  {slotId:"opener",kind:"MATCH",position:0,payload:bout([c,d])},
  {slotId:"main",kind:"MATCH",position:1,payload:bout([a,b])},
  {slotId:"interview",kind:"SEGMENT",position:2,payload:{
   kind:"INTERVIEW",actorIds:["charlie"],targetIds:[],outcome:"HAPPENS",
   participants:[c]}},
  {slotId:"assault",kind:"SEGMENT",position:3,payload:{
   kind:"POST_MATCH_ASSAULT",
   actorIds:["alice"],targetIds:["bob"],outcome:"HAPPENS",
   creativeBeat:{kind:"POST_MATCH_ASSAULT",ending:"ATTACKER_STANDS_TALL"},
   participants:[a,b]}}
 ];
 let order=["opener","assault","interview","main"],revision=4;
 const methods:string[]=[];
 const planner={worldName:"Genesis",promotionName:"AEW",year:1,week:5,
  worldRevision:4,canEdit:true,homeMarketId:"home",venues:[],
  weeks:[{year:1,week:5,offset:0,required:true,major:false,canEdit:true,
   scheduled:[],shows:[{draftId:"weekly",year:1,week:5,status:"DRAFT",
    eventType:"REGULAR",day:5,marketId:"home",venueId:"arena",
    marketName:"Home",venueName:"Arena",ticketStrategy:"STANDARD",
    ready:false,slots:4,bookingClass:"REGULAR",showSeriesId:null,showName:"Dynamite"}]}]};
 const view=()=>({
  showId:"weekly",year:1,week:5,canEdit:true,ready:false,
  worldRevision:revision,day:5,venueId:"arena",showName:"Dynamite",
  promotionName:"AEW",venueName:"Arena",marketName:"Home",
  bookingClass:"REGULAR",ticketStrategy:"STANDARD",
  championships:[],programmes:[],programmeLinks:[],
  selectedPeople:[{personId:"alice",name:"Alice",division:"MEN",alignment:"FACE"},
   {personId:"bob",name:"Bob",division:"MEN",alignment:"HEEL"},
   {personId:"charlie",name:"Charlie",division:"MEN"},
   {personId:"dana",name:"Dana",division:"WOMEN"}],
  slots:order.map((id,i)=>({...slots.find(slot=>slot.slotId===id)!,position:i}))
 });
 await page.route("**/api/session",route=>route.fulfill({json:current}));
 await page.route("**/api/card",async route=>{
  const input=route.request().postDataJSON() as Record<string,unknown>;
  methods.push(String(input.method));
  if(input.method==="save"){
   order=input.runningOrder as string[];revision++;
   expect(order).toEqual(["main","assault","opener","interview"]);
   expect((input.segments as {slotId:string;payload:Record<string,unknown>}[])
    .find(s=>s.slotId==="assault")?.payload.sourceMatchSlotId).toBe("main");
  }
  await route.fulfill({json:input.method==="planner"?planner:
   input.method==="load"?view():
   input.method==="save"?{status:"APPLIED",result:{performers:4}}:{}});
 });
 await page.goto("/#/planner");
 await page.getByRole("button",{name:"Edit card"}).click();
 await expect(page.locator(".ppw-card-bar")).toHaveCount(4);
 await page.locator(".ppw-card-bar .ppw-expand").nth(1).click();
 await page.getByRole("dialog",{name:"Edit angle"}).getByLabel("After which match?")
  .selectOption("main");
 await page.getByRole("dialog",{name:"Edit angle"}).getByRole("button",
  {name:"Close card editor"}).click();
 await expect(page.locator(".ppw-card-bar").nth(3)).toContainText("Follows its match");
 const grip=page.getByRole("button",{name:"Reorder match in slot 3 with Up and Down arrow keys"});
 await grip.evaluate(node=>node.scrollIntoView({block:"center"}));
 const start=(await grip.boundingBox())!;
 const target=(await page.locator('[data-booking-slot-id="opener"] .ppw-card-bar').boundingBox())!;
 expect(start.height).toBeGreaterThanOrEqual(44);
 expect(start.width).toBeGreaterThanOrEqual(44);
 const touch=await page.context().newCDPSession(page);
 const finger={x:start.x+start.width/2,y:start.y+start.height/2};
 const destination=target.y+target.height/2;
 await touch.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[finger]});
 for(const step of [.25,.5,.75,1])
  await touch.send("Input.dispatchTouchEvent",{type:"touchMove",
   touchPoints:[{x:finger.x,y:finger.y+(destination-finger.y)*step}]});
 await touch.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
 await touch.detach();
 await expect(page.locator(".ppw-card-matchup").first()).toContainText("Alice");
 await expect(page.locator(".ppw-card-bar").nth(1)).toContainText("Follows its match");
 const moveLater=page.locator('[data-booking-slot-id="main"]').getByRole("button",{name:/^Move match in slot \d+ later$/});
 await moveLater.click();
 await expect(page.locator(".ppw-card-matchup").first()).toContainText("Charlie");
 await moveLater.click();
 await page.getByRole("button",{name:"Reorder match in slot 3 with Up and Down arrow keys"}).focus();
 await page.keyboard.press("ArrowUp");
 await page.getByRole("button",{name:"Reorder match in slot 2 with Up and Down arrow keys"}).focus();
 await page.keyboard.press("ArrowUp");
 await expect(page.locator(".ppw-card-matchup").first()).toContainText("Alice");
 await expect(page.locator(".ppw-card-bar").nth(1)).toContainText("Follows its match");
 await expect(page.getByRole("button",{name:"Move angle in slot 2 earlier"})).toBeAttached();
 await page.getByRole("button",{name:/Save card|Save changes/}).click();
 await expect(page.getByText("Show card saved")).toBeVisible();
 await expect(page.locator(".ppw-card-matchup").first()).toContainText("Alice");
 expect(methods.filter(m=>m!=="kpWorkspace")).toEqual(["planner","load","save","load"]);
 await page.locator(".ppw-card-bar .ppw-expand").first().click();
 const matchup=page.getByRole("dialog",{name:"Edit match"});
 await expect(matchup.getByText(/Crowd roles|clear favourite and antagonist/)).toHaveCount(0);
 await page.getByRole("dialog",{name:"Edit match"}).getByRole("button",
  {name:"Remove match"}).click();
 await expect(page.locator(".ppw-card-bar")).toHaveCount(3);
 await page.locator(".ppw-card-bar .ppw-expand").first().click();
 const orphan=page.getByRole("dialog",{name:"Edit angle"});
 await expect(orphan.getByLabel("After which match?")).toHaveValue("");
 await expect(orphan.getByText(/Choose the preceding match, then cast/)).toBeVisible();
 await orphan.getByLabel("After which match?").selectOption("opener");
 await expect(orphan.getByText("Choose a wrestler who appeared in the selected match."))
  .toBeVisible();
 await orphan.getByRole("button",{name:"Close card editor"}).click();
 await expect(page.locator(".ppw-card-bar").nth(1)).toContainText("Follows its match");
 expect(methods.filter(m=>m!=="kpWorkspace")).toEqual(["planner","load","save","load"]);
});

test("iPhone scripts and reopens a specialist attack with one card save",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const methods:string[]=[];
 const alice={personId:"alice",contractId:"deal-alice"};
 const bob={personId:"bob",contractId:"deal-bob"};
 const match={
  matchType:"SINGLES",family:"INDIVIDUAL",participants:[alice,bob],
  sides:[{sideId:"A",participants:[alice]},{sideId:"B",participants:[bob]}],
  scriptedWinnerSide:"A",plannedFinish:"CLEAN_PIN",intent:"COMPETITIVE",
  plannedLengthMinutes:18
 };
 let angle:Record<string,unknown>={
  slotId:"ambush",position:1,kind:"ATTACK",actorIds:["alice"],
  targetIds:["bob"],outcome:"HAPPENS",participants:[alice,bob]
 };
 const planner={
  worldName:"Genesis",promotionName:"AEW",year:1,week:5,canEdit:true,
  worldRevision:4,homeMarketId:"home",venues:[],
  weeks:[{year:1,week:5,offset:0,required:true,major:false,canEdit:true,
   scheduled:[],shows:[{draftId:"weekly",year:1,week:5,status:"DRAFT",
    eventType:"REGULAR",day:5,marketId:"home",venueId:"arena",
    marketName:"Home",venueName:"Arena",ticketStrategy:"STANDARD",
    ready:false,slots:2,bookingClass:"REGULAR",showSeriesId:null,showName:"Dynamite"}]}]
 };
 let revision=4;
 const view=()=>({
  showId:"weekly",year:1,week:5,canEdit:true,ready:false,
  worldRevision:revision,day:5,venueId:"arena",showName:"Dynamite",
  promotionName:"AEW",venueName:"Arena",marketName:"Home",bookingClass:"REGULAR",
  ticketStrategy:"STANDARD",championships:[],programmes:[],programmeLinks:[],
  selectedPeople:[{personId:"alice",name:"Alice",division:"MEN"},
   {personId:"bob",name:"Bob",division:"MEN"}],
  slots:[{slotId:"bout",kind:"MATCH",position:0,payload:match},
   {slotId:"ambush",kind:"SEGMENT",position:1,payload:angle}]
 });
 await page.route("**/api/session",async route=>route.fulfill({json:current}));
 await page.route("**/api/card",async route=>{
  const input=route.request().postDataJSON();
  methods.push(String(input.method));
  if(input.method==="save"){
   const segments=input.segments as {slotId:string;payload:Record<string,unknown>}[];
   expect(segments).toHaveLength(1);
   angle=segments[0]!.payload;
   revision++;
  }
  await route.fulfill({json:input.method==="planner"?planner:
   input.method==="load"?view():
   input.method==="save"?{status:"APPLIED",result:{performers:2}}:{}});
 });
 await page.goto("/#/planner");
 await page.getByRole("button",{name:"Edit card"}).click();
 await page.locator(".ppw-card-bar .ppw-expand").nth(1).click();
 const dialog=page.getByRole("dialog",{name:"Edit angle"});
 await expect(dialog).toBeVisible();
 await dialog.locator('.ppw-guide-script-choice[data-field="Attack style"] .ppw-guide-script-tile[data-value="PULL_APART_BRAWL"]').click();
 await dialog.locator('.ppw-guide-script-choice[data-field="Storytelling purpose"] .ppw-guide-script-tile[data-value="BUILD_RIVALRY"]').click();
 await expect(dialog.locator('.ppw-guide-script-choice[data-field="Attack style"] .ppw-guide-script-tile[data-value="PULL_APART_BRAWL"]')).toHaveAttribute("aria-pressed","true");
 await expect(dialog.locator('.ppw-guide-script-choice[data-field="Storytelling purpose"] .ppw-guide-script-tile[data-value="BUILD_RIVALRY"]')).toHaveAttribute("aria-pressed","true");
 await dialog.getByRole("button",{name:"Close card editor"}).click();
 await expect(page.locator(".ppw-card-lineup").last()).toContainText("Pull-apart brawl");
 await page.getByRole("button",{name:/Save card|Save changes/}).click();
 await expect(page.getByText("Show card saved")).toBeVisible();
 expect(angle.creativeBeat).toEqual({kind:"ATTACK",
  presentation:"PULL_APART_BRAWL",objective:"ESCALATE_RIVALRY"});
 expect(angle.outcome).toBe("HAPPENS");
 await page.locator(".ppw-card-bar .ppw-expand").nth(1).click();
 await expect(dialog.locator('.ppw-guide-script-choice[data-field="Attack style"] .ppw-guide-script-tile[data-value="PULL_APART_BRAWL"]'))
  .toHaveAttribute("aria-pressed","true");
 expect(methods.filter(x=>x==="save")).toHaveLength(1);
 expect(methods.filter(x=>x==="talent")).toHaveLength(0);
 expect(methods.filter(x=>x==="wrestlerProfile")).toHaveLength(0);
});

test("Home contract news opens the exact wrestler dossier without losing the desk",async({page})=>{
 const methods:string[]=[];
 const home={...overview,promotion:{...overview.promotion,attention:{
  plannedShows:0,unpreparedShow:false,pendingBackstage:false,
  expiringTalent:false,pendingContractOffers:false,
  offerResults:[{id:"offer-result:new-contract",personId:"alice",
   name:"Alice",status:"ACCEPTED"}]}}};
 const dossier={personId:"alice",name:"Alice",division:"WOMEN",status:"ACTIVE",
  careerStage:"REGULAR",popularity:70,recognition:72,momentum:80,morale:75,
  inRingQuality:89,matchCraft:83,presentation:88,stamina:70,safety:85,
  fatigue:0,wear:0,alignment:"FACE",canEdit:false,onYourRoster:true,
  sharedHuman:false,currentWeekIndex:4,worldRevision:4,
  persona:{personaName:"Alice",gimmickId:"AUTHENTIC",primaryStyle:"TECHNICAL",
   secondaryStyle:null,signatureMoves:[],finishingMoves:[]},
  contracts:[],teams:[],stables:[],connections:[],history:[]};
 await page.route("**/api/session",async route=>route.fulfill({json:current}));
 await page.route("**/api/card",async route=>{
  const input=route.request().postDataJSON();
  methods.push(String(input.method));
  if(input.method==="wrestlerProfile")expect(input.personId).toBe("alice");
  await route.fulfill({json:input.method==="overview"?home:
   input.method==="wrestlerProfile"?dossier:{}});
 });
 await page.goto("/#/home");
 await page.getByText("Read notifications",{exact:true}).click();
 await expect(page.getByText("Alice has signed")).toBeVisible();
 await page.getByRole("button",{name:"View Alice's wrestler dossier"}).click();
 const dialog=page.getByRole("dialog",{name:"Wrestler dossier"});
 await expect(dialog).toBeVisible();
 await dialog.getByRole("button",{name:"‹ Back"}).click();
 await expect(dialog).toHaveCount(0);
 await expect(page.getByText("Alice has signed")).toBeVisible();
 await expect(page.getByRole("button",{name:/Next [Ss]how/})).toBeVisible();
 expect(methods).toEqual(["overview","wrestlerProfile"]);
});

test("iPhone restores the exact premium card instead of reopening the weekly show",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const a={personId:"alice",contractId:"deal-alice"};
 const b={personId:"bob",contractId:"deal-bob"};
 const booking={matchType:"SINGLES",family:"INDIVIDUAL",
  participants:[a,b],sides:[{sideId:"A",participants:[a]},{sideId:"B",participants:[b]}],
  scriptedWinnerSide:"A",plannedFinish:"CLEAN_PIN",
  intent:"COMPETITIVE",plannedLengthMinutes:18};
 const shows=[
  {draftId:"weekly",showName:"Wednesday Show",eventType:"REGULAR",bookingClass:"REGULAR"},
  {draftId:"premium",showName:"The Big Event",eventType:"MAJOR",bookingClass:"PREMIUM"}
 ].map(show=>({...show,year:1,week:5,status:"DRAFT",day:5,
  marketId:"home",venueId:"arena",marketName:"Home",venueName:"Arena",
  ticketStrategy:"STANDARD",ready:false,slots:1,showSeriesId:null}));
 const planner={worldName:"Genesis",promotionName:"AEW",year:1,week:5,
  canEdit:true,worldRevision:4,homeMarketId:"home",venues:[],
  weeks:[{year:1,week:5,offset:0,required:true,major:true,
   canEdit:true,scheduled:[],shows}]};
 const selected:string[]=[];
 await page.route("**/api/session",route=>route.fulfill({json:current}));
 await page.route("**/api/card",async route=>{
  const request=route.request().postDataJSON();
  const method=String(request.method);
  if(method==="load")selected.push(String(request.showId));
  const show=shows.find(x=>x.draftId===request.showId)??shows[0]!;
  const body=method==="planner"?planner:method==="load"?{
   showId:show.draftId,year:1,week:5,canEdit:true,ready:false,worldRevision:4,
   day:5,venueId:"arena",showName:show.showName,promotionName:"AEW",
   venueName:"Arena",marketName:"Home",bookingClass:show.bookingClass,
   ticketStrategy:"STANDARD",championships:[],programmes:[],programmeLinks:[],
   selectedPeople:[{personId:"alice",name:"Alice",division:"MEN"},
    {personId:"bob",name:"Bob",division:"MEN"}],
   slots:[{slotId:"bout",kind:"MATCH",position:0,payload:booking}]
  }:{};
  await route.fulfill({json:body});
 });
 await page.goto("/#/planner");
 await page.getByRole("button",{name:"Edit card"}).nth(1).click();
 await expect(page).toHaveURL(/#\/card$/);
 await expect(page.getByRole("heading",{name:"The Card"})).toBeVisible();
 await expect(page.locator(".ppw-card-show-copy").getByText("The Big Event")).toBeVisible();
 await page.reload();
 await expect(page.locator(".ppw-card-show-copy").getByText("The Big Event")).toBeVisible();
 expect(selected).toEqual(["premium","premium"]);
 expect(page.url()).not.toContain("premium");
 await page.getByRole("button",{name:"← Back"}).click();
 await expect(page).toHaveURL(/#\/planner$/);
 await expect(page.getByRole("heading",{name:"Show Planner"})).toBeVisible();
});

test("two-manager claim race keeps the losing iPhone out of private desks",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 let claimed=false,attempts=0,sessionReads=0;
 await page.route("**/api/session",async route=>{
  sessionReads++;
  await route.fulfill({json:{...current,
   overview:{...overview,membership:"ACTIVE",
    promotion:claimed?overview.promotion:null},
   availablePromotions:claimed?[]:[{id:"aew",name:"Takeover Company",
    tier:"INDEPENDENT",homeMarketName:"Leeds",rosterSize:16}]
  }});
 });
 await page.route("**/api/claim",async route=>{
  const body=route.request().postDataJSON();
  expect(body.promotionId).toBe("aew");
  expect(body.playerId).toBeUndefined();
  attempts++;
  if(attempts===2)claimed=true;
  await route.fulfill({json:{status:"APPLIED",result:attempts===1?
   {claimed:false,reason:"PROMOTION_TAKEN"}:{claimed:true}}});
 });
 await page.route("**/api/card",route=>route.fulfill({json:overview}));
 await page.goto("/#/home");
 await expect(page.getByRole("heading",{name:"Choose your promotion"})).toBeVisible();
 await expect(page.getByText("Home territory · Leeds")).toBeVisible();
 await page.getByRole("button",{name:"Run this promotion"}).click();
 await expect(page.getByText(/Another manager may have taken this company/)).toBeVisible();
 await expect(page.getByRole("heading",{name:"Choose your promotion"})).toBeVisible();
 expect(sessionReads,"Rejected claims must not enter or reload a private desk").toBe(1);
 await page.getByRole("button",{name:"Refresh available promotions"}).click();
 await expect(page.getByRole("heading",{name:"Choose your promotion"})).toBeVisible();
 await page.getByRole("button",{name:"Run this promotion"}).click();
 await expect(page.getByRole("heading",{name:"Name your promotion"})).toBeVisible();
 await page.getByRole("button",{name:"Keep Takeover Company"}).click();
 await expect(page.locator(".ppw-home-phase-tag")).toBeVisible();
 expect(attempts).toBe(2);
});

test("iPhone completes the World Lock to next-week broadcast handoff on explicit refresh",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 let reads=0,archives=0;
 const locked={...overview,world:{...overview.world,phase:"LOCKED",
  year:1,week:5,revision:9}};
 const next={...overview,world:{...overview.world,phase:"OPEN",
  year:1,week:6,revision:10}};
 await page.route("**/api/session",route=>route.fulfill({json:current}));
 await page.route("**/api/card",async route=>{
  const method=String(route.request().postDataJSON().method);
  if(method==="overview"){reads++;return route.fulfill({json:reads===1?locked:next});}
  if(method==="resultsArchive"){
   archives++;return route.fulfill({json:{items:[{showId:"last-week",
    year:1,week:5,crowdResponse:81,matchCount:3,angleCount:2,
    showName:"Wednesday Wrestling"}],nextCursor:null}});
  }
  return route.fulfill({json:{}});
 });
 await page.goto("/#/home");
 await expect(page.locator(".ppw-home-phase-tag")).toBeVisible();
 await expect(page.getByText(/CARDS LOCKED/)).toBeVisible();
 await expect(page.getByRole("button",{name:"Check World status"})).toBeVisible();
 expect(reads).toBe(1);
 await page.getByRole("button",{name:"Check World status"}).click();
 await expect(page.getByText(/Year 1 · Week 5 is complete/)).toBeVisible();
 await expect(page.getByRole("button",{name:/Last show/i})).toBeVisible();
 expect(reads).toBe(2);
 await page.getByRole("button",{name:/Last show/i}).click();
 await expect(page).toHaveURL(/#\/results$/);
 await expect(page.getByRole("heading",{name:"THE TAPE LIBRARY"})).toBeVisible();
 await expect(page.getByText("Wednesday Wrestling")).toBeVisible();
 expect(archives).toBe(1);
});

test("reaching a World deadline on iPhone offers a refresh without silently resolving it",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 let reads=0;
 const due={...overview,world:{...overview.world,phase:"OPEN",
  nextLockEpoch:Date.now()/1000-20,serverEpoch:Date.now()/1000}};
 const locked={...overview,world:{...due.world,phase:"LOCKED"}};
 await page.route("**/api/session",route=>route.fulfill({json:current}));
 await page.route("**/api/card",async route=>{
  const method=String(route.request().postDataJSON().method);
  if(method==="overview"){reads++;return route.fulfill({json:reads===1?due:locked});}
  return route.fulfill({json:{}});
 });
 await page.goto("/#/home");
 await expect(page.getByText(/Booking deadline reached/)).toBeVisible();
 await expect(page.getByText(/DEADLINE REACHED/)).toBeVisible();
 await expect(page.getByText(/BOOKING OPEN/)).toHaveCount(0);
 await expect(page.getByRole("button",{name:"Check World status"})).toBeVisible();
 expect(reads).toBe(1);
 await page.getByRole("button",{name:"Check World status"}).click();
 await expect(page.getByText(/CARDS LOCKED/)).toBeVisible();
 expect(reads).toBe(2);
});

test("iPhone unsaved show authorship survives browser back and can be deliberately discarded",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const a={personId:"alice",contractId:"deal-a"};
 const b={personId:"bob",contractId:"deal-b"};
 const booking={matchType:"SINGLES",family:"INDIVIDUAL",participants:[a,b],
  sides:[{sideId:"A",participants:[a]},{sideId:"B",participants:[b]}],
  scriptedWinnerSide:"A",plannedFinish:"CLEAN_PIN",intent:"COMPETITIVE",
  plannedLengthMinutes:18};
 const planner={worldName:"Genesis",promotionName:"AEW",year:1,week:5,
  canEdit:true,worldRevision:4,homeMarketId:"home",venues:[],
  weeks:[{year:1,week:5,offset:0,canEdit:true,required:true,major:false,
   scheduled:[],shows:[{draftId:"weekly",showName:"Showtime",
    year:1,week:5,eventType:"REGULAR",bookingClass:"REGULAR",status:"DRAFT",
    day:5,venueId:"arena",marketId:"home",venueName:"Arena",marketName:"Home",
    ticketStrategy:"STANDARD",ready:false,slots:1,showSeriesId:null}]}]};
 const card={showId:"weekly",year:1,week:5,canEdit:true,ready:false,
  worldRevision:4,day:5,venueId:"arena",showName:"Showtime",
  venueName:"Arena",marketName:"Home",promotionName:"AEW",
  bookingClass:"REGULAR",ticketStrategy:"STANDARD",
  championships:[],programmes:[],programmeLinks:[],
  selectedPeople:[{personId:"alice",name:"Alice",division:"MEN"},
   {personId:"bob",name:"Bob",division:"MEN"}],
  slots:[{slotId:"main",kind:"MATCH",position:0,payload:booking}]};
 const calls:string[]=[];
 await page.route("**/api/session",route=>route.fulfill({json:current}));
 await page.route("**/api/card",async route=>{
  const method=String(route.request().postDataJSON().method);calls.push(method);
  await route.fulfill({json:method==="planner"?planner:method==="load"?card:{}});
 });
 await page.goto("/#/planner");
 await page.getByRole("button",{name:"Edit card"}).click();
 await expect(page).toHaveURL(/#\/card$/);
 await page.locator(".ppw-card-bar .ppw-expand").click();
 const editor=page.getByRole("dialog",{name:"Edit match"});
 await editor.getByRole("button",{name:"Next · Creative"}).click();
 await editor.getByLabel("Duration (minutes)").fill("26");
 await editor.getByLabel("Duration (minutes)").press("Tab");
 await editor.getByRole("button",{name:"Close card editor"}).click();
 await expect(page.getByText("Unsaved changes")).toBeVisible();
 await openDisclosure(page,".ppw-card-edit-actions");
 await expect(page.getByRole("button",{name:"Discard unsaved edits"})).toBeVisible();
 await page.goBack();
 await expect(page).toHaveURL(/#\/planner$/);
 await page.goForward();
 await expect(page).toHaveURL(/#\/card$/);
 await expect(page.getByText("Unsaved changes")).toBeVisible();
 await expect(page.getByText("26 / 120 min")).toBeVisible();
 expect(calls.filter(method=>method==="load")).toHaveLength(1);
 expect(calls).not.toContain("save");
 await openDisclosure(page,".ppw-card-edit-actions");
 await page.getByRole("button",{name:"Discard unsaved edits"}).click();
 const discard=page.getByRole("dialog",{name:"Discard unsaved edits?"});
 await expect(discard.getByRole("button",{name:"Cancel",exact:true})).toBeFocused();
 await discard.getByRole("button",{name:"Discard edits",exact:true}).click();
 await expect(page.getByText("Unsaved changes")).toHaveCount(0);
 await expect(page.getByText("18 / 120 min")).toBeVisible();
 await page.getByRole("button",{name:"← Back"}).click();
 await expect(page).toHaveURL(/#\/planner$/);
 expect(calls).not.toContain("save");
});

// Failed-card guidance must reach the booker at the bottom action rail without
// losing the authored running order, even when the server rejects one contract.
test("failed card save explains the roster problem beside Save and retries the same authored card",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const players=[{personId:"alice",contractId:"deal-alice"},
  {personId:"bob",contractId:"deal-bob"}];
 const match={matchType:"SINGLES",family:"INDIVIDUAL",participants:players,
  sides:[{sideId:"A",participants:[players[0]]},{sideId:"B",participants:[players[1]]}],
  scriptedWinnerSide:"A",plannedFinish:"CLEAN_PIN",
  intent:"COMPETITIVE",plannedLengthMinutes:18};
 const planner={worldName:"Genesis",promotionName:"AEW",year:1,week:5,
  worldRevision:4,canEdit:true,homeMarketId:"home",venues:[],
  weeks:[{year:1,week:5,offset:0,required:true,major:false,canEdit:true,scheduled:[],
   shows:[{draftId:"weekly",year:1,week:5,status:"DRAFT",eventType:"REGULAR",
    day:5,marketId:"home",venueId:"arena",marketName:"Home",venueName:"Arena",
    ticketStrategy:"STANDARD",ready:false,slots:1,bookingClass:"REGULAR",
    showSeriesId:null,showName:"Dynamite"}]}]};
 let attempts=0;
 const submissions:Array<{runningOrder:string[];requestId:string}>=[];
 await page.route("**/api/session",route=>route.fulfill({json:current}));
 await page.route("**/api/card",route=>{
  const body=route.request().postDataJSON();
  if(body.method==="planner")return route.fulfill({json:planner});
  if(body.method==="load")return route.fulfill({json:{
   showId:"weekly",year:1,week:5,canEdit:true,ready:false,worldRevision:4,
   day:5,venueId:"arena",showName:"Dynamite",promotionName:"AEW",
   venueName:"Arena",marketName:"Home",bookingClass:"REGULAR",
   ticketStrategy:"STANDARD",championships:[],programmes:[],programmeLinks:[],
   selectedPeople:[{personId:"alice",name:"Alice",division:"MEN",alignment:"FACE"},
    {personId:"bob",name:"Bob",division:"MEN",alignment:"HEEL"}],
   slots:[{slotId:"bout",kind:"MATCH",position:0,payload:match}]
  }});
  if(body.method==="save"){
   attempts++;
   submissions.push({runningOrder:body.runningOrder,requestId:body.requestId});
   return attempts===1?route.fulfill({status:400,json:{
    error:"Booking request rejected",code:"TALENT"}}):
    route.fulfill({json:{status:"APPLIED",result:{performers:2}}});
  }
  return route.fulfill({json:{}});
 });
 await page.goto("/#/planner");
 await page.getByRole("button",{name:"Edit card"}).click();
 await expect(page.locator(".ppw-card-bar")).toHaveCount(1);
 await page.getByRole("button",{name:/Save card|Save changes/}).click();
 const nearSave=page.locator(".ppw-save .ppw-save-error");
 await expect(nearSave).toContainText("selected wrestlers");
 await expect(nearSave).toBeVisible();
 await expect(page.locator(".ppw-card-bar")).toHaveCount(1);
 await page.getByRole("button",{name:/Save card|Save changes/}).click();
 await expect(page.getByText("Show card saved")).toBeVisible();
 expect(submissions.map(x=>x.runningOrder)).toEqual([["bout"],["bout"]]);
 expect(submissions[1]!.requestId).toBe(submissions[0]!.requestId);
});

test("iPhone roster uses familiar wrestling terminology without redundant alignment lectures",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const methods:string[]=[];
 await page.route("**/api/session",route=>route.fulfill({json:current}));
 await page.route("**/api/card",route=>{
  const method=String(route.request().postDataJSON().method);methods.push(method);
  return route.fulfill({json:method==="wrestlerDirectory"?{
   view:"ROSTER",year:1,week:5,worldRevision:4,canEdit:true,currentWeekIndex:4,
   people:[],total:0,hasMore:false
  }:method==="overview"?overview:{}});
 });
 await page.goto("/#/roster");
 await expect(page.getByRole("heading",{name:"My Roster"})).toBeVisible();
 await expect(page.locator(".ppw-alignment-guide")).toHaveCount(0);
 expect(methods).toEqual(["wrestlerDirectory"]);
});

test("dragging booking tickets on iPhone changes only local order until Save",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const a={personId:"alice",contractId:"da"},b={personId:"bob",contractId:"db"};
 const booking={matchType:"SINGLES",family:"INDIVIDUAL",
  participants:[a,b],sides:[{sideId:"A",participants:[a]},{sideId:"B",participants:[b]}],
  scriptedWinnerSide:"A",plannedFinish:"CLEAN_PIN",intent:"COMPETITIVE",
  plannedLengthMinutes:12};
 const planner={worldName:"Genesis",promotionName:"AEW",year:1,week:5,
  worldRevision:4,canEdit:true,homeMarketId:"home",venues:[],
  weeks:[{year:1,week:5,offset:0,required:true,major:false,canEdit:true,
   scheduled:[],shows:[{draftId:"weekly",year:1,week:5,status:"DRAFT",
    eventType:"REGULAR",day:5,marketId:"home",venueId:"arena",
    marketName:"Home",venueName:"Arena",ticketStrategy:"STANDARD",
    ready:false,slots:2,bookingClass:"REGULAR",showSeriesId:null,showName:"Dynamite"}]}]};
 const card={showId:"weekly",year:1,week:5,canEdit:true,ready:false,
  worldRevision:4,day:5,venueId:"arena",showName:"Dynamite",
  promotionName:"AEW",venueName:"Arena",marketName:"Home",bookingClass:"REGULAR",
  ticketStrategy:"STANDARD",championships:[],programmes:[],programmeLinks:[],
  selectedPeople:[{personId:"alice",name:"Alice",division:"MEN",alignment:"FACE"},
   {personId:"bob",name:"Bob",division:"MEN",alignment:"HEEL"}],
  slots:[{slotId:"first",kind:"MATCH",position:0,payload:booking},
   {slotId:"second",kind:"MATCH",position:1,payload:booking}]};
 const calls:string[]=[];
 await page.route("**/api/session",route=>route.fulfill({json:current}));
 await page.route("**/api/card",route=>{
  const method=String(route.request().postDataJSON().method);
  calls.push(method);
  return route.fulfill({json:method==="planner"?planner:method==="load"?card:{}});
 });
 await page.goto("/#/planner");
 await page.getByRole("button",{name:"Edit card"}).click();
 const tickets=page.locator(".ppw-card[data-booking-slot-id]");
 await expect(tickets).toHaveCount(2);
 const grip=tickets.first().locator(".ppw-card-grip");
 // Poster-rich tickets can exceed the iPhone viewport: drag with edge scroll.
 await grip.evaluate(el=>el.scrollIntoView({block:"center",behavior:"instant"}));
 const first=await grip.boundingBox();expect(first).toBeTruthy();
 expect(first!.y).toBeGreaterThanOrEqual(0);
 await page.mouse.move(first!.x+first!.width/2,first!.y+first!.height/2);
 await page.mouse.down();
 await page.mouse.move(first!.x+first!.width/2,744,{steps:15});
 await expect(tickets.nth(1)).toHaveClass(/ppw-card-drop-target/,{timeout:10000});
 await page.mouse.up();
 await expect(tickets.first()).toHaveAttribute("data-booking-slot-id","second");
 await expect(page.locator(".ppw-card-status-line").getByText("Unsaved changes")).toBeVisible();
 expect(calls).toEqual(["planner","load"]);
});


test("both narrow iPhone widths keep genuine-photo failures and unknown talent inside consistent initials wells",async({page})=>{
 const wrestlers=[
  {personId:"roman",name:"Roman Reigns",division:"MEN",alignment:"FACE",
   championships:["PPW World Championship"],availability:"YOUR_ROSTER",
   remainingDates:null,popularity:94,recognition:96,momentum:81,
   matchCraft:87,presentation:94,morale:86,weeklyGuarantee:1000,appearanceFee:0},
  {personId:"unknown",name:"Completely Fictional Wrestler",division:"WOMEN",alignment:"HEEL",
   availability:"YOUR_ROSTER",remainingDates:null,popularity:30,recognition:20,
   momentum:40,matchCraft:35,presentation:42,morale:70,weeklyGuarantee:1000,appearanceFee:0}
 ];
 await page.route("**/api/session",route=>route.fulfill({json:current}));
 await page.route("**/api/card",route=>{
  const method=String(route.request().postDataJSON().method);
  return route.fulfill({json:method==="wrestlerDirectory"?{
   view:"ROSTER",year:1,week:5,worldRevision:4,canEdit:true,
   currentWeekIndex:4,people:wrestlers,total:2,hasMore:false
  }:method==="overview"?overview:{}});
 });
 // Force real photo delivery to fail. This must never leave a broken image,
 // collapse the card or remove wrestler identity information.
 await page.route("**/wiki/Special:FilePath/**",route=>route.abort("failed"));
 for(const width of [320,390]){
  await page.setViewportSize({width,height:780});
  await page.goto("/#/roster");
  const cards=page.locator(".ppw-wrestler-card");
  await expect(cards).toHaveCount(2);
  const roman=cards.filter({hasText:"Roman Reigns"});
  const unknown=cards.filter({hasText:"Completely Fictional Wrestler"});
  await expect(roman.locator(".ppw-wrestler-media-mark")).toHaveText("RR");
  await expect(unknown.locator(".ppw-wrestler-media-mark")).toHaveText("CF");
  await expect(unknown).toHaveAttribute("data-portrait","unavailable");
  await roman.scrollIntoViewIfNeeded();
  await expect(roman).toHaveAttribute("data-portrait","unavailable",{timeout:12000});
  await expect(roman.locator(".ppw-real-wrestler-photo")).toHaveCount(0);
  await expect(roman).toHaveAttribute("data-champion","true");
  await expect(roman.locator(".ppw-wrestler-alignment")).toHaveText("FACE");
  await expect(unknown.locator(".ppw-wrestler-alignment")).toHaveText("HEEL");
  const widthExcess=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  expect(widthExcess).toBeLessThanOrEqual(1);
  await expect(page.locator(".ppw-bottom-navigation .ppw-bottom-tab")).toHaveCount(5);
 }
});

for(const width of [320,390]){
 test(`Wrestler's certified career form is opt-in, legible and read-once at ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:844});
  let profileReads=0,careerReads=0;
  const story={
   year:1,week:12,worldRevision:4,canEdit:true,
   people:[{kind:"PERSON",refId:"alice",name:"Alice"},
    {kind:"PERSON",refId:"bob",name:"Bob"}],
   teams:[],championships:[],
   programmes:[{
    programmeId:"feud-form",status:"ACTIVE",heat:61,repetition:0,
    activityCount:1,matchCount:1,segmentCount:0,
    sideAWins:1,sideBWins:0,draws:0,championshipId:null,
    startedWeekIndex:2,endedWeekIndex:null,recentActivity:[],
    sideA:[{kind:"PERSON",refId:"alice",name:"Alice"}],
    sideB:[{kind:"PERSON",refId:"bob",name:"Bob"}]
   }]
  };
  const dossier={
   personId:"alice",name:"Alice",division:"WOMEN",status:"ACTIVE",
   careerStage:"REGULAR",popularity:70,recognition:68,momentum:72,
   morale:75,inRingQuality:80,matchCraft:82,presentation:70,
   stamina:78,safety:80,fatigue:10,wear:12,alignment:"FACE",
   canEdit:false,onYourRoster:true,sharedHuman:false,
   currentWeekIndex:11,worldRevision:4,
   persona:{personaName:"Alice",gimmickId:"AUTHENTIC",primaryStyle:"TECHNICAL",
    secondaryStyle:null,signatureMoves:[],finishingMoves:[]},
   contracts:[],teams:[],stables:[],connections:[],history:[]
  };
  const scores=[4.5,4.3,4.0,3.8,4.2,3.2,3.0,3.4];
  const results=[true,true,false,true,false,false,true,false];
  const career={
   personId:"alice",summary:{matches:8,wins:4,losses:4,
    singles:8,tag:0,ratedMatches:8,averageStars:3.8,
    bestStars:4.5,injuries:0},
   recent:scores.map((stars,i)=>({
    showId:"s"+i,matchId:"m"+i,showName:"Season Event "+(10-i),
    promotion:"Crown Wrestling",year:1,week:10-i,
    format:"SINGLES",won:results[i],stars,minutes:15,
    finish:"CLEAN_PIN",injury:null,weeksOut:null,
    partners:[],opponents:["Bob"]
   })),
   liveAppearances:[],singlesTitles:[],currentChampionships:[],
   injuryHistory:[],reputations:[]
  };
  await page.route("**/api/session",route=>route.fulfill({json:current}));
  await page.route("**/api/card",route=>{
   const method=String(route.request().postDataJSON().method);
   if(method==="wrestlerProfile")profileReads++;
   if(method==="wrestlerCareer")careerReads++;
   return route.fulfill({json:method==="programmes"?story:
    method==="wrestlerProfile"?dossier:
    method==="wrestlerCareer"?career:{}});
  });
  await page.goto("/#/programmes");
  await page.getByText("New programme",{exact:true}).click();
 const selectors=page.getByRole("button",{name:/^Side [AB] participant/});
  await selectors.nth(0).click();
  await page.getByRole("dialog",{name:"Side A participant 1"}).getByRole("button",{name:"Alice",exact:true}).click();
  await selectors.nth(1).click();
  await page.getByRole("dialog",{name:"Side B participant 1"}).getByRole("button",{name:"Bob",exact:true}).click();
  await page.getByRole("button",{name:"View Alice's dossier ↗"}).click();
  const modal=page.getByRole("dialog",{name:"Wrestler dossier"});
  await expect(modal).toBeVisible();
  expect(profileReads).toBe(1);
  expect(careerReads).toBe(0);
  await modal.getByRole("button",{name:"Career",exact:true}).click();
  await modal.locator("summary.ppw-profile-career-trigger").click();
  await expect(modal.getByRole("heading",{name:"The last five matches"})).toBeVisible();
  await expect(modal.locator(".ppw-career-form-chip")).toHaveText(["W","W","L","W","L"]);
  await expect(modal.getByText("3 wins · 2 losses in the last 5 completed matches")).toBeVisible();
  await expect(modal.getByText("Won 2 consecutive verified matches")).toBeVisible();
  await expect(modal.getByText("Higher match ratings")).toBeVisible();
  await expect(modal.getByText(/latest four matches averaged 4.15★ against 3.45★/)).toBeVisible();
  await expect(modal.getByText(/Ratings describe bouts, not skill changes/)).toBeVisible();
  expect(careerReads).toBe(1);
  await modal.locator("summary.ppw-profile-career-trigger").click();
  await modal.locator("summary.ppw-profile-career-trigger").click();
  await expect(modal.getByRole("heading",{name:"The last five matches"})).toBeVisible();
  expect(careerReads).toBe(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
   .toBeLessThanOrEqual(1);
 });
}

test("320/390 Home gives certified broadcast and unanswered Backstage decisions priority over duplicate finances",async({page})=>{
 const rich={...overview, promotion:{...overview.promotion,
  nextShow:{year:1,week:5,showName:"Ascension",ready:false,status:"DRAFT"},
  latestShow:{year:1,week:3,showName:"Ascension",crowdResponse:78},
  standing:{position:12,total:32},
  attention:{unpreparedShow:true,pendingBackstage:true,expiringTalent:false,
   backstageUnreadCount:2,backstageRequests:[{personId:"star",name:"Star",kind:"CREATIVE"}],
   pendingContractOffers:false,plannedShows:1}
 }};
 await page.route("**/api/session",r=>r.fulfill({json:{...current,overview:rich}}));
 await page.route("**/api/card",r=>r.fulfill({json:
  r.request().postDataJSON().method==="overview"?rich:{}}));
 for(const width of [320,390]){
  await page.setViewportSize({width,height:844});
  await page.goto("/#/home");
  await expect(page.getByRole("button",{name:/LATEST CERTIFIED SHOW · Ascension/})).toBeVisible();
  await expect(page.locator(".ppw-home-certified-score")).toHaveCount(0);
  await expect(page.locator(".ppw-home-backstage-action"))
   .toContainText("needs your decision");
  await expect(page.locator(".ppw-home-brief")).not.toContainText("Star");
  await expect(page.locator(".ppw-home-finances")).toHaveCount(0);
  await expect(page.getByRole("button",{name:/WORLD RANK/})).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
   .toBeLessThanOrEqual(1);
 }
});

for(const width of [320,390]){
 test(`keyboard navigation moves focus into the selected workspace at ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:844});
  await mockSignedSession(page,current);
  let releaseNews!:()=>void;
  const newsReady=new Promise<void>(resolve=>{releaseNews=resolve;});
  await page.route("**/api/card",async route=>{
   const method=route.request().postDataJSON().method;
   if(method==="industryNews")await newsReady;
   return route.fulfill({json:method==="overview"?overview:method==="industry"?{
    worldName:"Genesis",year:1,week:5,worldRevision:4,ownPromotionId:"aew",ownPromotionName:"AEW",
    promotions:[],headlines:[],broadcasts:[]
   }:method==="industryNews"?{stories:[],voices:[],awards:[],annualAwards:[]}:{}});
  });
  await page.goto("/#/home");
  const nav=page.getByRole("dialog",{name:"More"});
  await page.getByRole("button",{name:"More",exact:true}).focus();
  await page.keyboard.press("Enter");
  await expect(nav.getByRole("button",{name:"Close menu"})).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(nav.getByRole("searchbox",{name:"Search management destinations"})).toBeFocused();
  await page.keyboard.type("Backstage");
  await nav.getByRole("link",{name:"Backstage",exact:true}).focus();
  await expect(nav.getByRole("link",{name:"Backstage",exact:true})).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button",{name:"More",exact:true})).toBeFocused();
  await page.getByRole("link",{name:"World",exact:true}).focus();
  await page.keyboard.press("Enter");
  const workspace=page.locator("#game > .ppw-workspace");
  await expect(workspace).toHaveAttribute("aria-label","Wrestling World");
  await expect(workspace).toBeFocused();
  await page.getByRole("button",{name:"More",exact:true}).click();
  await nav.getByRole("searchbox",{name:"Search management destinations"}).fill("Dirt Sheets");
  await nav.getByRole("link",{name:"PPW Wire & Dirt Sheets"}).focus();
  await page.keyboard.press("Enter");
  await expect(workspace).toHaveAttribute("aria-label","News");
  await expect(workspace).toBeFocused();
  await expect(workspace.getByRole("button",{name:"Official News"})).toBeVisible();
  await page.keyboard.press("Tab");
  const firstNewsLink=workspace.getByRole("navigation",{name:"World workspaces"}).getByRole("link",{name:"Industry",exact:true});
  await expect(firstNewsLink).toBeFocused();
  releaseNews();
  const editions=workspace.getByLabel("Browse published editions");
  await expect(editions).toBeVisible();
  await expect(firstNewsLink).toBeFocused();
  await editions.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(workspace.getByRole("spinbutton",{name:"Year"})).toBeFocused();
  await page.goBack();
  await expect(workspace).toHaveAttribute("aria-label","Wrestling World");
  await expect(workspace).toBeFocused();
 });
}
