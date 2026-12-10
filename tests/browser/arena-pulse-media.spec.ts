import {test,expect} from "@playwright/test";

const clips=[
 ["opening","Entering PPW"],["legend","The Awakening"],
 ["five-star","The Five-Star Club"],["hall","Hall of Fame"],
 ["retirement","The Final Bell"],["breakthrough","A Star Is Born"]
] as const;

test("all approved films play from the actual built assets, lazily and without API requests",async({page},info)=>{
 test.setTimeout(90_000);
 const world={id:"genesis",name:"Genesis",year:1,week:5,day:1,phase:"OPEN",revision:4,
  nextLockEpoch:Date.now()/1000+5000,serverEpoch:Date.now()/1000};
 const promotion={id:"cwa",name:"Chaotic Wrestling Alliance",tier:"LOCAL",homeMarketName:null,
  cash:1000000,debt:0,lastWeeklyNet:null,runwayWeeks:null,financialDistress:null,
  upcomingShows:[],latestShows:[],attention:{unpreparedShow:false,pendingBackstage:true,
   expiringTalent:false,backstageUnreadCount:3,pendingContractOffers:false,plannedShows:0}};
 const overview={world,membership:"ACTIVE",promotion};
 let apiReads=0;const media=new Set<string>();
 page.on("request",request=>{
  const pathname=new URL(request.url()).pathname;
  if(pathname.startsWith("/api/"))apiReads++;
  if(pathname.startsWith("/cinematics/"))media.add(pathname);
 });
 await page.route("**/api/session",route=>route.fulfill({json:{worldId:"genesis",playerId:"owner",ownerName:"Original owner",
  csrfToken:"csrf",overview,availablePromotions:[]}}));
 await page.route("**/api/card",route=>route.fulfill({json:overview}));
 await page.goto("/#/home");
 await expect(page.locator(".ppw-home-phase-tag")).toBeVisible();
 await page.getByRole("button",{name:"Promoter profile",exact:true}).click();
 const profile=page.getByRole("dialog",{name:"Promoter profile"});
 await expect(profile).toBeVisible();
 await profile.getByRole("button",{name:"Game Settings",exact:true}).click();
 const settings=page.locator(".ppw-game-settings");
 await expect(settings).toBeVisible();
 expect(media.size).toBe(0);
 const before=apiReads;
 for(const [key,title] of clips){
  const preview=settings.getByRole("button",{name:"Preview · "+title,exact:true});
  await preview.click();
  const dialog=page.getByRole("dialog",{name:title+" cinematic",exact:true});
  await expect(dialog).toBeVisible();
  const video=dialog.locator("video");
  await expect.poll(()=>video.evaluate(v=>{
   const film=v as HTMLVideoElement;
   return film.readyState>=2&&film.videoWidth>0&&film.currentTime>0.05&&!film.error;
  }),{timeout:10000}).toBe(true);
  expect(await video.evaluate(v=>(v as HTMLVideoElement).muted)).toBe(true);
  expect(media.has("/cinematics/"+key+".mp4")).toBe(true);
  expect(await video.evaluate(v=>(v as HTMLVideoElement).duration)).toBeGreaterThan(1);
  await dialog.getByRole("button",{name:"Sound off",exact:true}).click();
  expect(await video.evaluate(v=>(v as HTMLVideoElement).muted)).toBe(false);
  await dialog.getByRole("button",{name:"Sound on",exact:true}).click();
  await page.screenshot({path:info.outputPath("arena-pulse-"+key+"-playback.png")});
  if(key==="legend"){
   // Natural completion must reveal the unchanged parent and return focus.
   await expect(dialog).toHaveCount(0,{timeout:20000});
  }else{
   await dialog.getByRole("button",{name:key==="opening"?/Skip intro/: "Skip cinematic"}).click();
   await expect(dialog).toHaveCount(0);
  }
  await expect(settings).toBeVisible();
  await expect(preview).toBeFocused();
 }
 expect(media.size).toBe(6);expect(apiReads).toBe(before);
 await expect(settings.getByText("The film could not play. Your game is unchanged.")).toHaveCount(0);
});
