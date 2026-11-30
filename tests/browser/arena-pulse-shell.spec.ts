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
  let sessions=0,reads=0,saves=0;
  await page.route("**/api/session",route=>{
   sessions++;return route.fulfill({json:{worldId:"genesis",playerId:"owner",ownerName:"Original owner",
    csrfToken:"csrf",overview,availablePromotions:[]}});
  });
  await page.route("**/api/card",route=>{reads++;return route.fulfill({json:overview});});
  await page.route("**/api/profile",route=>{
   saves++;expect(route.request().headers()["x-ppw-csrf"]).toBe("csrf");
   expect(route.request().postDataJSON()).toEqual({action:"SET_NAME",name:"New owner"});
   return route.fulfill({json:{displayName:"New owner"}});
  });
  await page.goto("/#/home");
  await expect(page.locator(".ppw-home-phase-tag")).toBeVisible();
  await expect(page.getByRole("button",{name:"Backstage unread · 3 messages at last check"})).toBeVisible();
  const before=reads;
  await page.getByRole("button",{name:"Backstage unread · 3 messages at last check"}).click();
  const notifications=page.getByRole("dialog",{name:"Notifications"});
  await expect(notifications.getByRole("button",{name:"Open Backstage needs your attention"})).toBeVisible();
  await notifications.getByRole("button",{name:"Results",exact:true}).click();
  await expect(notifications.getByText("No notifications in this view.")).toBeVisible();
  await notifications.getByRole("button",{name:"All",exact:true}).click();
  await notifications.getByRole("button",{name:"Mark summaries read"}).click();
  await expect(notifications.getByRole("button",{name:"Open Backstage needs your attention"})).toBeVisible();
  await notifications.getByRole("button",{name:"Close",exact:true}).click();
  expect(reads).toBe(before);
  await page.getByRole("button",{name:"Promoter profile",exact:true}).click();
  const profile=page.getByRole("dialog",{name:"Promoter profile"});
  await expect(profile).toBeVisible();
  await expect(profile.getByRole("textbox",{name:"Display name"})).toHaveValue("Original owner");
  await profile.getByRole("textbox",{name:"Display name"}).fill("New owner");
  await profile.getByRole("button",{name:"Save display name"}).click();
  await expect(profile.locator("form").getByRole("status")).toHaveText("Display name saved.");
  await profile.getByRole("button",{name:"Close",exact:true}).click();
  await expect(profile).toHaveCount(0);
  await expect(page.locator(".ppw-shell-brand small")).toContainText("New owner");
  expect(sessions).toBe(1);expect(reads).toBe(before);expect(saves).toBe(1);
  await page.getByRole("button",{name:"Promoter profile",exact:true}).click();
  await expect(profile.getByRole("textbox",{name:"Display name"})).toHaveValue("New owner");
  await page.keyboard.press("Escape");
  await expect(profile).toHaveCount(0);
  await expect(page.locator(".ppw-bottom-navigation .ppw-bottom-tab")).toHaveCount(5);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  await page.getByRole("button",{name:"More",exact:true}).click();
  const hub=page.getByRole("dialog",{name:"More"});
  await expect(hub).toBeVisible();
  await expect(hub.getByRole("heading",{name:"Management hub"})).toBeVisible();
  await expect(hub.locator(".ppw-v22-hub-tile")).toHaveCount(6);
  await expect(hub.locator(".ppw-v22-hub-tile svg.ppw-v22-art")).toHaveCount(6);
  await page.screenshot({path:"test-results/v22-management-hub-"+width+".png",animations:"disabled"});
  const search=hub.getByRole("searchbox",{name:"Search management destinations"});
  await search.fill("contract");
  await expect(hub.getByRole("link",{name:"Contract Desk"})).toBeVisible();
  await search.fill("not-a-real-destination");
  await expect(hub.getByText("No matching destinations. Try a different term.")).toBeVisible();
  await hub.getByRole("button",{name:"Clear search"}).click();
  await hub.getByRole("button",{name:/Talent & titles, .* destinations/}).click();
  await expect(hub.getByRole("link",{name:"Talent Market"})).toBeVisible();
  await hub.getByRole("button",{name:"Back to management hub"}).click();
  await expect(hub.locator(".ppw-v22-hub-tile")).toHaveCount(6);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog",{name:"More"})).toBeHidden();
 });
}
