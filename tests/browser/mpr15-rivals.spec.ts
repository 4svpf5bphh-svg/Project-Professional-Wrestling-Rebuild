import {expect,test,type Page} from "@playwright/test";

const world={id:"world",name:"PPW",revision:42,year:1,week:5,phase:"OPEN",day:3,
 nextLockEpoch:Date.now()/1000+200000,serverEpoch:Date.now()/1000};
const overview={world,membership:"ACTIVE",sharedWeekReadiness:[
  {promotionId:"mine",name:"Northstar",ready:true,submitted:false,available:true,scheduledOff:false},
  {promotionId:"rival",name:"Crown Pro",ready:true,submitted:false,available:true,scheduledOff:false}],
 promotion:{id:"mine",name:"Northstar",tier:"LOCAL",cash:100000,debt:0,lastWeeklyNet:1000,financialDistress:"HEALTHY",
  homeMarketName:"River Market",promoterPrestige:{rank:"RISING STAR",earnedCount:4,total:47,prestigeScore:62},
  upcomingShows:[],latestShows:[],attention:{plannedShows:0,unpreparedShow:false,pendingBackstage:false,backstageUnreadCount:0,
   expiringTalent:false,pendingContractOffers:false,contractAlerts:[],backstageRequests:[],offerResults:[],dateDecisions:[],
   backstageResults:[],businessUpdates:[],injuryNews:[],medicalClearances:[],titleNews:[],worldStories:[]}}};

async function host(page:Page,answers:Record<string,unknown|((body:Record<string,unknown>)=>unknown)>){
 const calls:Record<string,unknown>[]=[];
 page.on("pageerror",error=>{throw error;});
 await page.route("**/api/session",r=>r.fulfill({json:{worldId:"world",playerId:"owner",csrfToken:"opaque",overview,availablePromotions:[]}}));
 await page.route("**/api/card",r=>{
  const body=r.request().postDataJSON() as Record<string,unknown>;calls.push(body);
  const answer=answers[String(body.method)];
  return r.fulfill({json:typeof answer==="function"?(answer as (b:Record<string,unknown>)=>unknown)(body):answer??(body.method==="overview"?overview:{})});
 });
 return calls;
}
const fits=async(page:Page)=>expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);

test("Home shows the call, the record and the forfeit, and saves each once",async({page},info)=>{
 await page.setViewportSize({width:390,height:844});
 const calls=await host(page,{rivalNight:{worldRevision:42,canCall:true,
  mainEvents:[{showId:"rival-show",showName:"Crown Night",promotionName:"Crown Pro",slotId:"m",picked:null,
   sides:[{people:["p1"],label:"MJF"},{people:["p2","p3"],label:"Adam Cole & Roderick Strong"}]}],
  records:[{promotionId:"rival",promotionName:"Crown Pro",yours:{right:7,total:11},theirs:{right:0,total:0},
   latest:{showName:"Crown Night",outcome:"RIGHT",by:"YOU"}}],
  lastShows:[{showId:"rival-last",showName:"Crown Rush",promotionName:"Crown Pro",sign:null}],
  signs:[{promotionName:"Crown Pro",showName:"Dynamite",sign:{words:"FIRE THE BOOKER",design:"FLAMES"}}],
  forfeits:[{challengeId:"c1",kind:"BANNER",winner:"Crown Pro",loser:"Northstar",youWon:false,weeksLeft:3,name:null},
   {challengeId:"c2",kind:"NAME_SHOW",winner:"Northstar",loser:"Crown Pro",youWon:true,weeksLeft:4,name:null}]},
  raiseCrowdSign:{status:"APPLIED",revision:45,result:{}},callMainEvent:{status:"APPLIED",revision:43,result:{}},nameForfeitShow:{status:"APPLIED",revision:44,result:{}}});
 // A forfeit is outstanding, so Home shows it without a tap.
 await page.route("**/api/session",r=>r.fulfill({json:{worldId:"world",playerId:"owner",csrfToken:"opaque",
  overview:{...overview,forfeitDue:true},availablePromotions:[]}}));
 await page.goto("/#/home");
 const region=page.getByRole("region",{name:"Between promoters"});
 await expect(region).toContainText("You: 7 called right out of 11");
 await expect(region).toContainText("Crown Pro: No calls settled yet");
 await expect(page.getByRole("region",{name:"Forfeit banner"})).toContainText("3 more weeks");
 await region.getByRole("button",{name:"Call Adam Cole & Roderick Strong to win"}).click();
 await expect(region.getByRole("status").first()).toContainText("Adam Cole & Roderick Strong to win");
 expect(calls.filter(call=>call.method==="callMainEvent").map(call=>[call.targetShowId,call.picked])).toEqual([["rival-show",["p2","p3"]]]);
 await expect(region.locator(".ppw-rival-seen")).toContainText("FIRE THE BOOKER");
 const signs=region.getByRole("region",{name:"Hold up a sign at Crown Rush"});
 await expect(signs.getByRole("button",{name:"Hold it up"})).toBeDisabled();
 await signs.getByRole("button",{name:"RUN IT BACK"}).click();
 await expect(signs.getByLabel("Your message")).toHaveValue("RUN IT BACK");
 await signs.getByLabel("Your message").fill("Who booked this? www.rubbish.com");
 await expect(signs.getByRole("button",{name:"Hold it up"})).toBeDisabled();
 await signs.getByLabel("Your message").fill("My nan books better");
 await signs.getByRole("button",{name:"Comic book"}).click();
 await expect(signs.locator("p.ppw-crowd-sign")).toHaveAttribute("data-design","COMIC");
 await signs.getByRole("button",{name:"Hold it up"}).click();
 await expect(signs.getByRole("status")).toContainText("Your sign is up");
 expect(calls.find(call=>call.method==="raiseCrowdSign")).toMatchObject({targetShowId:"rival-last",sign:"My nan books better",design:"COMIC"});
 await region.getByLabel("Name Crown Pro's next show").fill("<b>");
 await region.getByRole("button",{name:"Make it official"}).click();
 await expect(region).toContainText("Use 3 to 40 letters");
 expect(calls.some(call=>call.method==="nameForfeitShow")).toBe(false);
 await region.getByLabel("Name Crown Pro's next show").fill("The Northstar Appreciation Hour");
 await region.getByRole("button",{name:"Make it official"}).click();
 await expect(region).toContainText("Their next show is now “The Northstar Appreciation Hour”");
 for(const width of [320,390,430]){await page.setViewportSize({width,height:844});await fits(page);}
 await page.setViewportSize({width:390,height:844});
 await region.scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath("home.png"),fullPage:true});
});

test("without a forfeit, Home waits for a tap before it reads anything about the rival",async({page})=>{
 await page.setViewportSize({width:320,height:844});
 const calls=await host(page,{rivalNight:{worldRevision:42,canCall:true,mainEvents:[],records:[],lastShows:[],signs:[],forfeits:[]}});
 await page.goto("/#/home");
 const region=page.getByRole("region",{name:"Between promoters"});
 const open=region.getByRole("button",{name:"See what they're up to"});
 await expect(open).toBeVisible();await fits(page);
 expect(calls).toEqual([]);
 await open.click();
 await expect(region).toContainText("No main event to call yet");
 expect(calls.map(call=>call.method)).toEqual(["rivalNight"]);
});
