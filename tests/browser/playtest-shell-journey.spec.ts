import {test,expect} from "@playwright/test";

const world={revision:4,name:"Genesis",year:1,week:5,phase:"OPEN",
 nextLockEpoch:Date.now()/1000+5000,serverEpoch:Date.now()/1000};
const promotion={id:"independent",name:"Independent",tier:"LOCAL",
 cash:1000000,debt:0,lastWeeklyNet:null,financialDistress:"HEALTHY"};
const session={worldId:"genesis",playerId:"owner",csrfToken:"csrf",
 overview:{world,membership:"ACTIVE",promotion},availablePromotions:[]};

test("World status confirmation updates the promotion banner without a duplicate session read",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 let reads=0,sessionReads=0,vaultChecks=0;
 await page.route("**/api/session",route=>{
  sessionReads++;
  return route.fulfill({json:session});
 });
 await page.route("**/api/card",route=>{
  const method=route.request().postDataJSON().method;
  if(method==="legendsVault"){
   vaultChecks++;
   return route.fulfill({json:{
    worldYear:1,worldWeek:6,curated:0,entries:[],balance:0
   }});
  }
  if(method!=="overview")throw new Error("Unexpected Home request "+method);
  reads++;
  const changed=reads===1?{...world,revision:5,phase:"LOCKED"}:
   {...world,revision:6,phase:"OPEN",week:6};
  return route.fulfill({json:{...session.overview,world:changed}});
 });
 await page.goto("/#/home");
 await expect(page.locator(".ppw-home-phase-tag")).toHaveText("CARDS LOCKED");
 await expect(page.locator(".ppw-shell-brand small")).toContainText("Y1 W5");
 await page.getByRole("button",{name:"Check World status"}).click();
 // MPR11.8: the advance is announced at the top of the Home hero card.
 await expect(page.locator(".ppw-home-world-advanced, .ppw-home-week-notice").first())
  .toContainText("The World has advanced to Year 1 · Week 6");
 await expect(page.locator(".ppw-shell-brand small")).toContainText("Y1 W6");
 expect(reads).toBe(2);
 await expect.poll(()=>vaultChecks).toBe(1);
 expect(sessionReads).toBe(1);
 // Detect a genuine shared-week change with one bounded reveal check;
 // no duplicate session read, background polling, or forced empty ceremony.
});

test("bottom Business navigation enters the correct desk and Back restores the premium show",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const shows=[{draftId:"weekly",showName:"Weekly Show",bookingClass:"REGULAR"},
  {draftId:"premium",showName:"The Big Event",bookingClass:"PREMIUM"}]
  .map(s=>({...s,year:1,week:5,status:"DRAFT",
   eventType:s.bookingClass==="PREMIUM"?"MAJOR":"REGULAR",
   day:5,marketId:"home",venueId:"arena",marketName:"Home",venueName:"Arena",
   ticketStrategy:"STANDARD",ready:false,slots:0,showSeriesId:null}));
 const planner={worldName:"Genesis",promotionName:"Independent",year:1,week:5,
  canEdit:true,worldRevision:4,homeMarketId:"home",venues:[],
  weeks:[{year:1,week:5,offset:0,required:true,major:true,canEdit:true,
   scheduled:[],shows}]};
 const loaded:string[]=[];
 await page.route("**/api/session",route=>route.fulfill({json:session}));
 await page.route("**/api/card",route=>{
  const b=route.request().postDataJSON();
  if(b.method==="planner")return route.fulfill({json:planner});
  if(b.method==="load"){
   loaded.push(b.showId);
   return route.fulfill({json:{
    showId:b.showId,year:1,week:5,canEdit:true,ready:false,worldRevision:4,
    day:5,venueId:"arena",showName:b.showId==="premium"?"The Big Event":"Weekly Show",
    promotionName:"Independent",venueName:"Arena",marketName:"Home",
    bookingClass:b.showId==="premium"?"PREMIUM":"REGULAR",ticketStrategy:"STANDARD",
    championships:[],programmes:[],programmeLinks:[],selectedPeople:[],slots:[]
   }});
  }
  if(b.method==="business")return route.fulfill({json:{}});
  throw new Error("Unexpected request "+b.method);
 });
 await page.goto("/#/planner");
 await page.getByRole("button",{name:"Edit card"}).nth(1).click();
 await expect(page).toHaveURL(/#\/card$/);
 await expect(page.getByText("The Big Event")).toBeVisible();
 await expect(page.locator(".ppw-management-menu")).toHaveCount(0);
 await page.getByRole("button",{name:"More",exact:true}).click();
 await page.getByRole("dialog",{name:"More"}).getByRole("button",{name:/^Business,/}).click();
 await page.getByRole("dialog",{name:"More"})
  .getByRole("link",{name:/Finances/}).click();
 await expect(page).toHaveURL(/#\/finances$/);
 await expect(page.locator("html")).toHaveAttribute("data-ppw-screen","finances");
 await page.goBack();
 await expect(page).toHaveURL(/#\/card$/);
 await expect(page.getByText("The Big Event")).toBeVisible();
 expect(loaded).toEqual(["premium","premium"]);
 expect(page.url()).not.toContain("premium");
});

test("old session replies cannot restore a previous manager over the new player's mobile shell",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 let started!:()=>void,release!:()=>void;
 const firstStarted=new Promise<void>(resolve=>{started=resolve;});
 const hold=new Promise<void>(resolve=>{release=resolve;});
 let reads=0;
 await page.route("**/api/session",async route=>{
  reads++;
  if(reads===1){
   started();
   await hold;
   return route.fulfill({json:{...session,playerId:"previous",
    overview:{...session.overview,promotion:{...promotion,name:"Previous Owner"}}}});
  }
  return route.fulfill({json:{...session,playerId:"current",
   overview:{...session.overview,promotion:{...promotion,name:"Current Owner"}}}});
 });
 await page.route("**/api/card",route=>route.fulfill({json:{
  ...session.overview,promotion:{...promotion,name:"Current Owner"}
 }}));
 await page.goto("/#/home");
 await firstStarted;
 await page.evaluate(()=>window.dispatchEvent(new Event("ppw:session-lost")));
 await expect(page.locator(".ppw-shell-brand strong")).toHaveText("Current Owner");
 release();
 await expect(page.locator(".ppw-shell-brand strong")).toHaveText("Current Owner");
 await expect(page.locator(".ppw-home-phase-tag")).toBeVisible();
 expect(reads).toBe(2);
});

test("unfinished show shortcut chooses the required weekly card ahead of a drafted premium",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const shows=[["premium","PREMIUM"],["weekly","REGULAR"]].map(([draftId,bookingClass])=>({
  draftId,bookingClass,year:1,week:5,status:"DRAFT",ready:false,
  eventType:bookingClass==="PREMIUM"?"MAJOR":"REGULAR",
  day:5,marketId:"home",venueId:"arena",marketName:"Home",venueName:"Arena",
  showName:bookingClass==="PREMIUM"?"Premium Event":"Weekly Show",
  ticketStrategy:"STANDARD",slots:0,showSeriesId:null
 }));
 const requested:string[]=[];
 await page.route("**/api/session",route=>route.fulfill({json:session}));
 await page.route("**/api/card",route=>{
  const b=route.request().postDataJSON();
  if(b.method==="planner")return route.fulfill({json:{
   worldName:"Genesis",promotionName:"Independent",year:1,week:5,
   canEdit:true,worldRevision:4,homeMarketId:"home",venues:[],
   weeks:[{year:1,week:5,offset:0,required:true,major:true,
    canEdit:true,scheduled:[],shows}]
  }});
  if(b.method==="load"){
   requested.push(b.showId);
   return route.fulfill({json:{
    showId:b.showId,year:1,week:5,worldRevision:4,canEdit:true,ready:false,
    day:5,venueId:"arena",showName:b.showId==="weekly"?"Weekly Show":"Premium Event",
    promotionName:"Independent",venueName:"Arena",marketName:"Home",
    bookingClass:b.showId==="weekly"?"REGULAR":"PREMIUM",ticketStrategy:"STANDARD",
    championships:[],programmes:[],programmeLinks:[],selectedPeople:[],slots:[]
   }});
  }
  throw new Error("Unexpected request "+b.method);
 });
 await page.goto("/#/planner/card");
 await expect(page).toHaveURL(/#\/card$/);
 await expect(page.getByText("Weekly Show")).toBeVisible();
 expect(requested).toEqual(["weekly"]);
});

// On an installed Home Screen app there are no Safari toolbar controls.
// The one-handed menu and its drawer must remain inside the app viewport.
test("iPhone standalone keeps the five-tab dock and More reachable",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.route("**/api/session",route=>route.fulfill({json:session}));
 await page.route("**/api/card",route=>route.fulfill({json:session.overview}));
 await page.goto("/#/home");
 const menu=page.getByRole("button",{name:"More",exact:true});
 await expect(menu).toBeVisible();
 await expect(page.locator(".ppw-bottom-navigation .ppw-bottom-tab")).toHaveCount(5);
 const buttonBox=await menu.boundingBox();
 expect(buttonBox).not.toBeNull();
 expect(buttonBox!.y+buttonBox!.height).toBeLessThanOrEqual(844);
 expect(buttonBox!.y).toBeGreaterThan(700);
 expect(buttonBox!.width).toBeGreaterThanOrEqual(44);
 await menu.click();
 const drawer=page.getByRole("dialog",{name:"More"});
 await expect(drawer).toBeVisible();
 const drawerBox=await page.locator("#navigation").boundingBox();
 expect(drawerBox).not.toBeNull();
 expect(drawerBox!.y+drawerBox!.height).toBeLessThanOrEqual(buttonBox!.y+3);
 expect(drawerBox!.y+drawerBox!.height).toBeLessThanOrEqual(844);
 expect(drawerBox!.x).toBeGreaterThanOrEqual(0);
 expect(drawerBox!.x+drawerBox!.width).toBeLessThanOrEqual(390);
 await expect(drawer.locator(".ppw-tab")).toHaveCount(0);
 await expect(drawer.getByRole("link",{name:"Backstage",exact:true})).toBeHidden();
 await drawer.getByRole("button",{name:/^Backstage,/}).click();
 await expect(drawer.getByRole("link",{name:"Backstage",exact:true})).toBeVisible();
 await expect(drawer.getByRole("link",{name:/Staff/})).toBeVisible();
 await page.keyboard.press("Escape");
 await expect(drawer).toBeHidden();
});

test("MPR11.8: Home announces a World advance that happened while the player was away",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.addInitScript(()=>{if(!localStorage.getItem("ppw.home.lastSeenWeek.genesis"))localStorage.setItem("ppw.home.lastSeenWeek.genesis","4");});
 const advanced={...world,id:"genesis",week:6};
 await page.route("**/api/session",route=>route.fulfill({json:{...session,overview:{...session.overview,world:advanced}}}));
 await page.route("**/api/card",route=>{
  const method=route.request().postDataJSON().method;
  if(method==="legendsVault")return route.fulfill({json:{worldYear:1,worldWeek:6,curated:0,entries:[],balance:0}});
  return route.fulfill({json:{...session.overview,world:advanced}});
 });
 await page.goto("/#/home");
 await expect(page.locator(".ppw-home-world-advanced")).toContainText("The World has advanced to Year 1 · Week 6. Year 1 · Week 4 is complete.");
 expect(await page.evaluate(()=>localStorage.getItem("ppw.home.lastSeenWeek.genesis"))).toBe("6");
 await page.reload();
 await expect(page.locator(".ppw-home-hero")).toBeVisible();
 await expect(page.locator(".ppw-home-world-advanced")).toHaveCount(0);
});

test("MPR11.9: Home counts down to the owner's PPV and calls out the go-home week",async({page})=>{
 await page.setViewportSize({width:320,height:700});
 const overview={...session.overview,world:{...world,id:"genesis"},
  promotion:{...promotion,nextPpv:{name:"Homecoming",year:1,week:6},
   rightHand:{character:"SYBLE",editorialOptIn:false,weekIndex:4,items:[]}}};
 await page.route("**/api/session",route=>route.fulfill({json:{...session,overview}}));
 await page.route("**/api/card",route=>{
  const method=route.request().postDataJSON().method;
  if(method==="legendsVault")return route.fulfill({json:{worldYear:1,worldWeek:5,curated:0,entries:[],balance:0}});
  return route.fulfill({json:overview});
 });
 await page.goto("/#/home");
 const countdown=page.locator(".ppw-home-ppv-countdown");
 await expect(countdown).toHaveText("PPV · Homecoming · Next week · go-home show this week");
 await expect(countdown).toHaveAttribute("data-weeks","1");
 await expect(page.locator(".ppw-home-ppv-nudge")).toHaveText("Syble: Go-home week, darling. One last image on the poster before the night.");
 const box=await countdown.boundingBox();
 expect(box).not.toBeNull();
 expect(box!.x+box!.width).toBeLessThanOrEqual(320);
});

test("MPR11.9: the other adviser's different first call shows on Home as a second opinion",async({page})=>{
 await page.setViewportSize({width:320,height:700});
 const overview={...session.overview,world:{...world,id:"genesis"},
  promotion:{...promotion,rightHand:{character:"BRICK",editorialOptIn:false,weekIndex:4,
   items:[{category:"PROGRAMME",id:"feud",title:"Plan the next chapter",copy:"Show what’s at stake before you give away the finish.",detail:"The programme has active heat worth protecting."},
    {category:"VENUE",id:"show",title:"Review the venue",copy:"That room could leave sales at the door.",detail:"Hall seats 300 against a forecast of 500."}],
   secondOpinion:{character:"SYBLE",category:"VENUE",title:"Review the venue",
    copy:"Syble would start somewhere else: “Model the additional ticket income before paying for a larger building.”"}}}};
 await page.route("**/api/session",route=>route.fulfill({json:{...session,overview}}));
 await page.route("**/api/card",route=>{
  const method=route.request().postDataJSON().method;
  if(method==="legendsVault")return route.fulfill({json:{worldYear:1,worldWeek:5,curated:0,entries:[],balance:0}});
  return route.fulfill({json:overview});
 });
 await page.goto("/#/home");
 const second=page.locator(".ppw-right-hand-second");
 await expect(second).toHaveText(/^Syble would start somewhere else: “Model the additional ticket income/);
 await expect(second).toHaveAttribute("data-character","syble");
 const box=await second.boundingBox();
 expect(box!.x+box!.width).toBeLessThanOrEqual(320);
});
