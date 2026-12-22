import {expect,test,type Page} from "@playwright/test";

const now=()=>Date.now()/1000;
const overview=(preparing:boolean)=>({world:{id:"world",name:"PPW",revision:42,year:1,week:1,phase:"OPEN",day:1,
  ...(preparing&&{preparationWeek:1}),nextLockEpoch:now()+200000,serverEpoch:now()},membership:"ACTIVE",rightHandGuidance:{enabled:false},
 promotion:{id:"mine",name:"Northstar",tier:"LOCAL",cash:100000,debt:0,lastWeeklyNet:0,financialDistress:"HEALTHY",
  homeMarketName:"River Market",rightHand:{character:"BRICK"},promoterPrestige:{rank:"ROOKIE PROMOTER",earnedCount:0,total:47,prestigeScore:0},
  ...(preparing&&{founding:{weeklyCost:12000,bonus:0,guestId:null,guests:[],pendingStaff:0,commercialSigned:[],commercialPending:[],
   rosterBalance:[{division:"MEN",faces:6,heels:3},{division:"WOMEN",faces:4,heels:2}]}}),
  upcomingShows:[],latestShows:[],attention:{plannedShows:0,unpreparedShow:false,pendingBackstage:false,backstageUnreadCount:0,
   expiringTalent:false,pendingContractOffers:false,contractAlerts:[],backstageRequests:[],offerResults:[],dateDecisions:[],
   backstageResults:[],businessUpdates:[],injuryNews:[],medicalClearances:[],titleNews:[],worldStories:[]}}});
const wrestler=(personId:string,name:string,alignment:string,popularity:number,extra={})=>({personId,name,division:"MEN",alignment,popularity,
 inRingQuality:72,signatureMove:"Cold Snap",finisherMove:"Final Curtain",medicalWeeksRemaining:null,...extra});
async function host(page:Page,preparing:boolean,answers:Record<string,unknown>,phoneKey:string|null=null){
 const calls:Record<string,unknown>[]=[];
 page.on("pageerror",error=>{throw error;});
 await page.route("**/api/session",r=>r.fulfill({json:{worldId:"world",playerId:"owner",csrfToken:"opaque",
  overview:overview(preparing),availablePromotions:[],phoneKey}}));
 await page.route("**/api/card",r=>{
  const body=r.request().postDataJSON() as Record<string,unknown>;calls.push(body);
  return r.fulfill({json:answers[String(body.method)]??(body.method==="overview"?overview(preparing):{})});
 });
 return calls;
}

for(const width of [320,390,430])test("a new promoter books, watches and learns from a tryout at "+width+"px",async({page},info)=>{
 await page.setViewportSize({width,height:844});
 const calls=await host(page,true,{wrestlerDirectory:{people:[wrestler("ann","Ann Hero","FACE",70),wrestler("eve","Eve Friend","FACE",60),
  wrestler("bea","Bea Villain","HEEL",55),wrestler("hurt","Hurt Hannah","HEEL",90,{medicalWeeksRemaining:4}),
  wrestler("mia","Mia Manager","HEEL",95,{managerOnly:true}),wrestler("solo","Solo Sue","FACE",99,{division:"WOMEN"})]}});
 await page.goto("/#/home");
 await page.getByRole("button",{name:"Book a tryout match"}).click();
 const ring=page.getByRole("dialog",{name:"Tryout match"});
 await expect(ring.getByRole("heading",{name:"Book your first match"})).toBeVisible();
 await expect(ring.getByLabel("In one corner")).toHaveValue("ann");
 await expect(ring.getByLabel("In the other")).toHaveValue("bea");
 await expect(ring).not.toContainText(/Hurt Hannah|Mia Manager|Solo Sue/);
 await page.screenshot({path:info.outputPath("tryout-book.png")});
 await ring.getByRole("radio",{name:"Bea Villain"}).check();
 await ring.getByRole("radio",{name:/Steal it/}).check();
 expect(await ring.evaluate(node=>node.scrollWidth<=node.clientWidth)).toBe(true);
 await ring.getByRole("button",{name:"Ring the bell"}).click();
 await expect(ring).toContainText("Ann Hero vs Bea Villain");
 await expect(ring).toContainText("The bell rings");
 await expect(ring).not.toContainText("Winner");
 await page.screenshot({path:info.outputPath("tryout-live.png")});
 await ring.getByRole("button",{name:"Skip to the result"}).click();
 await expect(ring.getByRole("heading",{name:"Bea Villain"})).toBeVisible();
 await expect(ring).toContainText("Good instinct, boss.");
 await page.screenshot({path:info.outputPath("tryout-result.png")});
 await ring.getByRole("button",{name:"Try another match"}).click();
 await ring.getByLabel("In one corner").selectOption("bea");
 await expect(ring.getByLabel("In the other")).not.toHaveValue("bea");
 await ring.getByRole("button",{name:"Close"}).click();
 await expect(ring).toBeHidden();
 expect(calls.filter(call=>call.method!=="wrestlerDirectory"&&"requestId" in call)).toEqual([]);
});

test("Brick flags a lopsided roster while alignment changes are free",async({page},info)=>{
 await page.setViewportSize({width:390,height:844});
 await host(page,true,{});
 await page.goto("/#/home");
 const briefing=page.getByRole("region",{name:"Right Hand preparation briefing"});
 await expect(briefing.getByText("Heels and faces",{exact:true})).toBeVisible();
 await expect(briefing).toContainText("we’ve got ten faces and only five heels");
 await briefing.scrollIntoViewIfNeeded();
 await page.screenshot({path:info.outputPath("roster-balance.png")});
 await briefing.getByRole("button",{name:"Open your roster"}).click();
 await expect(page).toHaveURL(/#\/roster/);
});

test("phone notifications ask only after a tap and can be turned off",async({page},info)=>{
 await page.setViewportSize({width:390,height:844});
 await page.addInitScript(()=>{
  const state={asked:0,on:false};Object.assign(window,{pushState:state});
  const device={endpoint:"https://web.push.apple.com/abc",toJSON:()=>({endpoint:"https://web.push.apple.com/abc",keys:{p256dh:"key",auth:"auth"}}),
   unsubscribe:async()=>{state.on=false;return true;}};
  const manager={getSubscription:async()=>state.on?device:null,subscribe:async()=>{state.on=true;return device;}};
  Object.defineProperty(navigator.serviceWorker,"ready",{get:()=>Promise.resolve({pushManager:manager})});
  Object.defineProperty(window,"Notification",{value:{requestPermission:async()=>{state.asked++;return "granted";}}});
  Object.defineProperty(window,"PushManager",{value:class{}});
 });
 const calls=await host(page,false,{savePushDevice:{on:true},removePushDevice:{on:false}},
  "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4");
 await page.goto("/#/settings");
 const panel=page.getByRole("region",{name:"Phone notifications"});
 await expect(panel.getByRole("button",{name:"Turn on notifications"})).toBeVisible();
 expect(await page.evaluate(()=>(window as unknown as {pushState:{asked:number}}).pushState.asked)).toBe(0);
 await panel.getByRole("button",{name:"Turn on notifications"}).click();
 await expect(panel).toContainText("Notifications are on for this phone.");
 expect(calls.find(call=>call.method==="savePushDevice")).toMatchObject({device:{endpoint:"https://web.push.apple.com/abc",p256dh:"key",auth:"auth"}});
 await panel.scrollIntoViewIfNeeded();
 await page.screenshot({path:info.outputPath("phone.png")});
 await panel.getByRole("button",{name:"Turn off notifications"}).click();
 await expect(panel).toContainText("Notifications are off on this phone.");
 expect(calls.some(call=>call.method==="removePushDevice")).toBe(true);
});

test("nothing is offered until notifications are set up for the game",async({page})=>{
 await host(page,false,{});
 await page.goto("/#/settings");
 await expect(page.getByRole("heading",{name:"Your right hand"})).toBeVisible();
 await expect(page.getByRole("region",{name:"Phone notifications"})).toHaveCount(0);
});
