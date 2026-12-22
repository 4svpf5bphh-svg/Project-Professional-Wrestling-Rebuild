import {expect,test,type Page} from "@playwright/test";

const seconds=()=>Date.now()/1000;
const overview=(world:Record<string,unknown>)=>({world:{id:"world",name:"PPW",revision:4,year:1,week:3,phase:"OPEN",day:1,
 nextLockEpoch:seconds()+7200,serverEpoch:seconds(),...world},membership:"ACTIVE",
 promotion:{id:"mine",name:"Northstar",tier:"LOCAL",cash:100000,debt:0,lastWeeklyNet:0}});
async function host(page:Page,read:()=>unknown){
 await page.setViewportSize({width:390,height:844});
 page.on("pageerror",error=>{throw error;});
 await page.route("**/api/session",r=>r.fulfill({json:{worldId:"world",playerId:"owner",csrfToken:"csrf",overview:read(),
  availablePromotions:[],canManualAdvance:true}}));
 await page.route("**/api/card",r=>r.fulfill({json:r.request().postDataJSON().method==="overview"?read():{}}));
}

test("Home says when booking reopens, counts down to it and opens the week",async({page},info)=>{
 const start=seconds();let open=false;
 await host(page,()=>overview(open?{dailyLock:true}:{dailyLock:true,nextLockEpoch:start-60,serverEpoch:start,bookingOpensEpoch:start+4}));
 await page.goto("/#/home");
 await expect(page.getByText(/^Booking opens in 00:00:0\d$/)).toBeVisible();
 await expect(page.getByText("RESULTS ARE IN",{exact:true})).toBeVisible();
 await page.screenshot({path:info.outputPath("daily-lock-home.png")});
 open=true;
 await expect(page.getByText(/^Booking closes in 0[12]:/)).toBeVisible({timeout:10_000});
});

test("Home explains the half hour after 8pm",async({page})=>{
 const closed=Math.floor(seconds())-300;
 await host(page,()=>overview({dailyLock:true,nextLockEpoch:closed}));
 await page.goto("/#/home");
 const time=await page.evaluate(at=>new Date(at*1000).toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"}),closed+1800);
 await expect(page.getByText("The shows are airing. Booking reopens at "+time+".",{exact:true})).toBeVisible();
});

test("the operator turns the daily lock on and off in the Control Room",async({page},info)=>{
 let on=false;const sent:unknown[]=[];
 await host(page,()=>overview({}));
 await page.route("**/api/admin",r=>r.fulfill({json:{plan:{year:1,week:3,action:"WAIT_FOR_WORLD_LOCK",blockers:[],
  ready:{phase:"OPEN",active:2,submitted:0,regularSubmitted:0,cleared:null,certified:null,legacyResolved:0,detailedResolved:0,
   // Monday 5 July 2027, 8pm in London while the clocks are forward.
   dailyLock:{on,closesAt:on?Date.UTC(2027,6,5,19)/1000:seconds()+9e7,opensAt:null}}},
  settings:{model:"openai/gpt-oss-120b",voice:"MARTY",detail:"BALANCED",creativity:0.92,reasoning:"low",additionalGuidance:"",version:0},
  groqConfigured:false,shows:[]}}));
 await page.route("**/api/playtest-booking",async r=>{
  const body=r.request().postDataJSON();sent.push(body);on=body.enabled;
  await r.fulfill({json:{enabled:on}});
 });
 await page.goto("/#/admin");
 await expect(page.getByText("Daily lock is off. The World only moves when you advance it.")).toBeVisible();
 await page.getByRole("button",{name:"Turn on the daily lock"}).click();
 const dialog=page.getByRole("dialog",{name:"Turn on the daily lock?"});
 await expect(dialog).toContainText("booking closes at 8pm, the shows run, and the next week opens for everyone at 8:30pm UK time");
 await dialog.getByRole("button",{name:"Turn it on"}).click();
 await expect(page.getByText(/Booking next closes Mon,? 5 Jul,? (at )?8:00 pm UK time/)).toBeVisible();
 await expect(page.getByRole("button",{name:"Keep booking open for 5 years"})).toBeHidden();
 await page.getByRole("button",{name:"Turn off the daily lock"}).scrollIntoViewIfNeeded();
 await page.screenshot({path:info.outputPath("daily-lock-control.png")});
 await page.getByRole("button",{name:"Turn off the daily lock"}).click();
 await page.getByRole("dialog",{name:"Turn off the daily lock?"}).getByRole("button",{name:"Turn it off"}).click();
 await expect(page.getByRole("button",{name:"Turn on the daily lock"})).toBeVisible();
 expect(sent).toEqual([{confirm:"SET_DAILY_LOCK",enabled:true},{confirm:"SET_DAILY_LOCK",enabled:false}]);
});
