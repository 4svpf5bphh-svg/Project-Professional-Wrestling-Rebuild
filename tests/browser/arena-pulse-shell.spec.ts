import {test,expect} from "@playwright/test";

for(const width of [320,390,430]){
 test("Arena Pulse signed-in shell and confirmed profile save at "+width+"px",async({page})=>{
  await page.setViewportSize({width,height:844});
  const world={id:"genesis",name:"Genesis",year:1,week:5,day:1,phase:"OPEN",revision:4,
   nextLockEpoch:Date.now()/1000+5000,serverEpoch:Date.now()/1000};
  const promotion={id:"cwa",name:"Chaotic Wrestling Alliance",tier:"LOCAL",homeMarketName:null,
   cash:1000000,debt:0,lastWeeklyNet:null,runwayWeeks:null,financialDistress:null,
   upcomingShows:[],latestShows:[],attention:{unpreparedShow:false,pendingBackstage:true,
    expiringTalent:false,backstageUnreadCount:3,pendingContractOffers:false,plannedShows:0}};
  const overview={world,membership:"ACTIVE",promotion};
  let sessions=0,reads=0,saves=0,renames=0,ownerName="Original owner";
  await page.route("**/api/session",route=>{
   sessions++;return route.fulfill({json:{worldId:"genesis",playerId:"owner",ownerName,
    csrfToken:"csrf",overview,availablePromotions:[]}});
  });
  await page.route("**/api/card",route=>{reads++;return route.fulfill({json:overview});});
  await page.route("**/api/profile",route=>{
   saves++;ownerName="New owner";expect(route.request().headers()["x-ppw-csrf"]).toBe("csrf");
   expect(route.request().postDataJSON()).toEqual({action:"SET_NAME",name:"New owner"});
   return route.fulfill({json:{displayName:"New owner"}});
  });
  await page.route("**/api/promotion-identity",route=>{
   renames++;promotion.name="New Alliance";
   expect(route.request().headers()["x-ppw-csrf"]).toBe("csrf");
   expect(route.request().postDataJSON()).toEqual({action:"RENAME",promotionId:"cwa",name:"New Alliance"});
   return route.fulfill({json:{name:"New Alliance",changed:true}});
  });
  await page.goto("/#/home");
  await expect(page.locator(".ppw-home-phase-tag")).toBeVisible();
  await expect(page.getByRole("button",{name:"Notifications · 3 unread items"})).toBeVisible();
  const badge=page.locator(".ppw-shell-unread");
  await expect(badge).toHaveText("3");
  await expect(badge).toHaveCSS("font-size","10px");
  const before=reads;
  await page.getByRole("button",{name:"Promoter profile",exact:true}).click();
  const profile=page.getByRole("dialog",{name:"Promoter profile"});
  await expect(profile).toBeVisible();
  await expect(profile.getByRole("textbox",{name:"Display name"})).toHaveValue("Original owner");
  await profile.getByRole("textbox",{name:"Display name"}).fill("New owner");
  await profile.getByRole("button",{name:"Save display name"}).click();
  await expect(profile.getByText("Display name saved.",{exact:true})).toBeVisible();
  await profile.getByRole("textbox",{name:"Promotion name"}).fill("New Alliance");
  await profile.getByRole("button",{name:"Save promotion name"}).click();
  await expect(profile.getByText("Promotion name saved.",{exact:true})).toBeVisible();
  await expect(page.locator(".ppw-shell-brand strong")).toHaveText("New Alliance");
  await profile.getByRole("button",{name:"Close",exact:true}).click();
  await expect(profile).toHaveCount(0);
  await expect(page.locator(".ppw-shell-brand small")).toContainText("New owner");
  await expect.poll(()=>sessions).toBe(2);expect(reads).toBe(before);expect(saves).toBe(1);expect(renames).toBe(1);
  await page.getByRole("button",{name:"Promoter profile",exact:true}).click();
  await expect(profile.getByRole("textbox",{name:"Display name"})).toHaveValue("New owner");
  await page.keyboard.press("Escape");
  await expect(profile).toHaveCount(0);
  await expect(page.locator(".ppw-bottom-navigation .ppw-bottom-tab")).toHaveCount(5);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  const dock=page.locator(".ppw-bottom-navigation");
  await page.evaluate(()=>{(document.activeElement as HTMLElement)?.blur();window.scrollTo(0,0);});
  const maxScroll=await page.evaluate(()=>document.documentElement.scrollHeight-innerHeight);
  expect(maxScroll).toBeGreaterThan(40);
  const fullHeight=(await dock.boundingBox())!.height;
  await page.evaluate(()=>window.scrollTo(0,Math.min(240,document.documentElement.scrollHeight-innerHeight)));
  await expect(dock).toHaveClass(/ppw-dock-compact/);await expect(dock.locator(".ppw-bottom-tab-label").first()).toBeHidden();
  expect((await dock.boundingBox())!.height).toBeLessThan(fullHeight);
  await expect(page.locator("#account")).toHaveCSS("background-color","rgb(11, 23, 36)");
  await page.screenshot({path:"test-results/v22-dock-compact-"+width+".png",animations:"disabled"});
  await page.evaluate(()=>window.scrollTo(0,0));await expect(dock).not.toHaveClass(/ppw-dock-compact/);await expect(dock.locator(".ppw-bottom-tab-label").first()).toBeVisible();
  await page.getByRole("button",{name:"More",exact:true}).click();
  const hub=page.getByRole("dialog",{name:"More"});await expect(hub).toBeVisible();await expect(hub.locator(".ppw-v22-hub-tiles button")).toHaveCount(6);await expect(hub.getByRole("button",{name:/Administration,/})).toBeVisible();
  await hub.getByRole("button",{name:/Administration,/}).click();
  await expect(hub.getByRole("link",{name:"Game Settings",exact:true})).toBeVisible();
  await expect(hub.getByRole("link",{name:"Admin",exact:true})).toHaveCount(0);
  await hub.getByRole("button",{name:"‹ Departments"}).click();
  await page.screenshot({path:"test-results/v22-management-hub-"+width+".png",animations:"disabled"});
  for(const [query,label] of [["Planner","Planner"],["Gorilla","Gorilla Position"],["Tape Library","Show Results"]]){await hub.getByRole("searchbox",{name:"Search management destinations"}).fill(query);await expect(hub.getByRole("link",{name:label,exact:true})).toBeVisible();}
  await hub.getByRole("searchbox",{name:"Search management destinations"}).fill("contract desk");await expect(hub.getByRole("link",{name:"Contract Desk",exact:true})).toBeVisible();await expect(hub.getByRole("link",{name:"Finances & Accounts",exact:true})).toBeHidden();
  await hub.getByRole("button",{name:"‹ Departments"}).click();await expect(hub.locator(".ppw-v22-hub-tiles")).toBeVisible();
  await hub.getByRole("button",{name:/Business, [0-9]+ destinations/}).click();await expect(hub.getByRole("link",{name:"Finances & Accounts",exact:true})).toBeVisible();await expect(hub.getByRole("link",{name:"Contract Desk",exact:true})).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog",{name:"More"})).toBeHidden();
  // Fresh launch (not a deep link): hold the actual video in place so controls are inspectable.
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.addInitScript(()=>{const play=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){if(this.closest('[data-cinematic-kind="opening"]'))return Promise.resolve();return play.call(this);};});
  await page.goto("/");
  const intro=page.locator(".ppw-cinematic-dialog[data-cinematic-kind=opening]");await expect(intro).toBeVisible();
  const sound=intro.getByRole("button",{name:"Sound off"});
  const controls=intro.locator(".ppw-cinematic-controls"), progress=intro.locator(".ppw-cinematic-progress");
  const bounds=(await controls.boundingBox())!, track=(await progress.boundingBox())!;
  expect(bounds.y).toBeGreaterThan(844/2);expect(bounds.y+bounds.height).toBeLessThan(track.y);
  await sound.click();await expect(intro.getByRole("button",{name:"Sound on"})).toHaveAttribute("aria-pressed","true");
  await page.screenshot({path:"test-results/v22-opening-video-"+width+".png",animations:"disabled"});
  await intro.getByRole("button",{name:/Skip intro/}).click();
  const splash=page.getByRole("dialog",{name:"PPW opening"});await expect(splash).toBeVisible();await expect(splash.getByRole("button")).toHaveCount(1);
  await expect(splash.getByRole("img",{name:/PPW/})).toBeVisible();
  await page.screenshot({path:"test-results/v22-opening-splash-"+width+".png",animations:"disabled"});
  await splash.getByRole("button",{name:/Enter PPW/}).click();await expect(splash).toHaveCount(0);await expect(page.locator(".ppw-home-phase-tag")).toBeVisible();
  await page.reload();await expect(page.locator(".ppw-home-phase-tag")).toBeVisible();await expect(intro).toHaveCount(0);
 });
}
