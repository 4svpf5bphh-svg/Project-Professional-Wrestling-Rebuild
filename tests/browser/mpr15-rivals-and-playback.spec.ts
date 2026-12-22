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
const recap="The bell rang and Omega went for the knee. Joe swatted him away!\n\nMr. Kingston watched from the aisle. One Winged Angel. Kenny Omega had it won.";
const show={showId:"night",showName:"Dynamite",promotionName:"Northstar",bookingClass:"REGULAR",
 year:1,week:4,crowdResponse:84.6,matchCount:1,angleCount:0,
 audience:{format:"TV",householdRating:.8,estimatedViewers:1350000,ppvBuys:null},
 arenaSnapshot:{promotionName:"Northstar",showName:"Dynamite",venueId:"river",venueName:"River Market Arena",capacity:1500,productionLevel:"STANDARD"},
 economics:{attendance:1200,gateRevenue:"0",venueCost:"0",productionCost:"0",travelCost:"0",appearanceFees:"0",totalCost:"0",netResult:"0"},
 crowdSigns:[{promotionName:"Crown Pro",sign:"BOOKER"}],
 entries:[{slotId:"main",position:0,type:"MATCH",headline:"Kenny Omega def. Samoa Joe",summary:"Omega won.",
  crowdResponse:88.4,outcome:"CLEAN_PIN",actorIds:[],targetIds:[],
  matchContext:{format:"SINGLES",intent:"COMPETITIVE",plannedMinutes:18,championshipContested:false,sideParticipants:[[{personId:"omega",name:"Kenny Omega"}],[{personId:"joe",name:"Samoa Joe"}]],sides:[["Kenny Omega"],["Samoa Joe"]],winnerNames:["Kenny Omega"],isMainEvent:true},
  programmeChapters:[{programmeId:"feud",sideA:"Kenny Omega",sideB:"Samoa Joe",precedingMatches:1,precedingAngles:1,
   previousWinner:null,previousMatchWeek:null,currentWinner:"A"}],
  fallout:{ratingStars:4.25,actualMinutes:18,injuries:[],eliminations:[]}}]};

async function host(page:Page,answers:Record<string,unknown|((body:Record<string,unknown>)=>unknown)>){
 const calls:Record<string,unknown>[]=[];
 page.on("pageerror",error=>{throw error;});
 await page.route("**/api/session",r=>r.fulfill({json:{worldId:"world",playerId:"owner",csrfToken:"opaque",overview,availablePromotions:[]}}));
 await page.route("**/api/results-commentary",r=>r.fulfill({json:{status:"ready",review:{showHeadline:"A big night",opening:"It began loudly.",
  closing:"It ended louder.",slots:[{slotId:"main",headline:"Omega survives",recap}]}}}));
 await page.route("**/api/card",r=>{
  const body=r.request().postDataJSON() as Record<string,unknown>;calls.push(body);
  const answer=answers[String(body.method)];
  return r.fulfill({json:typeof answer==="function"?(answer as (b:Record<string,unknown>)=>unknown)(body):answer??(body.method==="overview"?overview:{})});
 });
 return calls;
}
const fits=async(page:Page)=>expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);

for(const width of [320,390,430])test("a match plays out word for word before its winner at "+width+"px",async({page},info)=>{
 await page.setViewportSize({width,height:844});
 const calls=await host(page,{results:show,resultsArchive:{items:[{...show,entries:undefined}],nextCursor:null},
  chooseProgrammeDirection:{status:"APPLIED",revision:43,result:{}}});
 // The television opening has its own tests.
 await page.addInitScript(()=>localStorage.setItem('ppw-ringside:v1:["world","owner","night"]','{"revealed":0,"full":false,"introHandled":true}'));
 await page.goto("/#/results");
 await page.getByRole("button",{name:/Read ringside report/}).click();
 await page.getByRole("button",{name:"Start show"}).click();
 const watch=page.getByRole("button",{name:"Watch the match"});
 for(let i=0;i<4&&!await watch.isVisible();i++)await page.getByRole("button",{name:"Continue"}).click();
 await expect(page.getByRole("button",{name:"Reveal result"})).toBeVisible();
 await watch.click();
 const copy=page.locator(".sd-play-copy");
 await expect(copy).toContainText("The bell rang and Omega went for the knee.");
 await expect(copy).not.toContainText("had it won");
 for(const secret of [/winner/i,/4\.25/,/88/,/Omega survives/])await expect(page.locator(".sd-live")).not.toContainText(secret);
 await expect(page.locator(".sd-live .reaction")).not.toBeEmpty();
 await expect(page.getByRole("button",{name:"Skip to the result"})).toBeInViewport({ratio:1});
 await fits(page);
 if(width===390)await page.screenshot({path:info.outputPath("playing.png")});
 // A tap brings on the next line, so nobody has to wait.
 for(let i=0;i<5;i++)await copy.click();
 await expect(page.getByRole("button",{name:"See the result"})).toBeVisible();
 expect((await copy.locator("p").allInnerTexts()).join("\n\n").replace(/\s+/g," ")).toBe(recap.replace(/\s+/g," "));
 await page.getByRole("button",{name:"See the result"}).click();
 await expect(page.locator(".sd-decision")).toContainText("Kenny Omega");
 await expect(page.locator(".sd-report .number")).toHaveText("88 / 100");
 const bell=page.locator(".sd-bell-call");
 await expect(bell.getByRole("button")).toHaveCount(3);
 await bell.scrollIntoViewIfNeeded();await fits(page);
 if(width===390)await page.screenshot({path:info.outputPath("bell.png")});
 await bell.getByRole("button",{name:/Order a beatdown/}).click();
 await expect(bell.getByRole("status")).toContainText("This needs an answer");
 const sent=calls.find(call=>call.method==="chooseProgrammeDirection")!;
 expect([sent.programmeId,sent.sourceShowId,sent.sourceSlotId,sent.choice,sent.expectedRevision]).toEqual(["feud","night","main","PLAN_RETALIATION",42]);
 await expect(page.locator(".sd-crowd-sign")).toContainText("FIRE THE BOOKER");
});

test("Home shows the call, the record and the forfeit, and saves each once",async({page},info)=>{
 await page.setViewportSize({width:390,height:844});
 const calls=await host(page,{rivalNight:{worldRevision:42,canCall:true,
  mainEvents:[{showId:"rival-show",showName:"Crown Night",promotionName:"Crown Pro",slotId:"m",picked:null,
   sides:[{people:["p1"],label:"MJF"},{people:["p2","p3"],label:"Adam Cole & Roderick Strong"}]}],
  records:[{promotionId:"rival",promotionName:"Crown Pro",yours:{right:7,total:11},theirs:{right:0,total:0},
   latest:{showName:"Crown Night",outcome:"RIGHT",by:"YOU"}}],
  forfeits:[{challengeId:"c1",kind:"BANNER",winner:"Crown Pro",loser:"Northstar",youWon:false,weeksLeft:3,name:null},
   {challengeId:"c2",kind:"NAME_SHOW",winner:"Northstar",loser:"Crown Pro",youWon:true,weeksLeft:4,name:null}]},
  callMainEvent:{status:"APPLIED",revision:43,result:{}},nameForfeitShow:{status:"APPLIED",revision:44,result:{}}});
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
 const calls=await host(page,{rivalNight:{worldRevision:42,canCall:true,mainEvents:[],records:[],forfeits:[]}});
 await page.goto("/#/home");
 const region=page.getByRole("region",{name:"Between promoters"});
 const open=region.getByRole("button",{name:"Call their main event"});
 await expect(open).toBeVisible();await fits(page);
 expect(calls).toEqual([]);
 await open.click();
 await expect(region).toContainText("No main event to call yet");
 expect(calls.map(call=>call.method)).toEqual(["rivalNight"]);
});
