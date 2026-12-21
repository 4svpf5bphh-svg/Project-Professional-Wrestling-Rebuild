import {expect,test,type Locator,type Page} from "@playwright/test";
import receipt from "../fixtures/mpr13-preview/ignition.json" with {type:"json"};
import {revealAllOwnedResults,startArena} from "../fixtures/reveal-results.js";

const overview={world:{id:"mpr13",revision:4,name:"Fixture World",year:1,week:13,phase:"OPEN"},
 membership:"ACTIVE",promotion:{id:"preview",name:"PPW",tier:"LOCAL",cash:0,debt:0}};
const session={worldId:"mpr13",playerId:"broadcast-owner",csrfToken:"fixture",overview,availablePromotions:[]};
const show={...receipt,showId:"integrated-ignition"};
const base="ppw-broadcast-intro-preference:";
const match=(text:string)=>({name:text,exact:true});
const control=(page:Page,text:string)=>page.getByRole("button",match(text));

for(const width of [320,390,430,1280]){
 test("MPR13 certified sequence and independent report sections at "+width+"px",async({page},info)=>{
  test.setTimeout(90_000);
  await page.setViewportSize({width,height:844});
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.addInitScript(key=>localStorage.setItem(key,"off"),base+JSON.stringify(["mpr13","broadcast-owner","TV"]));
  await page.route("**/api/session",route=>route.fulfill({json:session}));
  const calls:string[]=[];
  await page.route("**/api/card",route=>{
   const method=route.request().postDataJSON().method;
   calls.push(method);
   if(method==="resultsArchive")return route.fulfill({json:{items:[{...show,entries:undefined}],nextCursor:null}});
   if(method==="rightHandResults")return route.fulfill({json:{character:"SYBLE",editorialOptIn:false,weekIndex:11,
    continuity:"Allie’s friends Alex Windsor and Miku Aono noticed the broken promise.",
    secondOpinion:{character:"BRICK",category:"BOOK",title:"Plan the opener",copy:"Brick would sort out the opener first."},
    items:[{category:"RESULTS",id:show.showId,title:"Build on the closing stretch",copy:"Give the next programme room.",detail:"The closing match held the room."}]}});
   return route.fulfill({json:show});
  });
  await page.route("**/api/results-commentary",route=>route.fulfill({json:{status:"unavailable"}}));
  await page.goto("/#/results");
  await page.getByRole("button",{name:/Read ringside report/}).click();
  const entries=page.locator(".ppw-result-entry");
  await startArena(page,async phase=>{
   expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
   await page.locator(".ppw-arena-stage .arena-broadcast").screenshot({path:info.outputPath(phase+".png"),animations:"disabled"});
  });
  await expect(entries).toHaveCount(0);
  await expect(page.locator(".sd-faces figcaption").first()).toBeVisible();
  await expect(page.locator(".ppw-arena-stage")).not.toContainText("New champion");
  await control(page,"Reveal result").click();
  await expect(entries).toHaveCount(1);
  await expect(entries.first().locator(".ppw-ringside-slot > p")).toHaveText(show.entries[0]!.summary.split(/\n\s*\n/));
  await expect(page.locator(".charging,.moment")).toHaveCount(0);
  await entries.first().locator(".ppw-result-story").screenshot({path:info.outputPath("result.png")});
  await revealAllOwnedResults(page);
  await expect(entries).toHaveCount(show.entries.length);
  expect(calls.filter(call=>call==="rightHandResults")).toHaveLength(0);
  const final=page.locator(".sd-summary");
  await expect(final).toContainText("Final Bell · Ignition");
  await expect(final).toContainText("Championship changed hands");
  await expect(final.locator(".sd-recap")).toHaveCount(show.entries.length);
  await final.screenshot({path:info.outputPath("final-bell.png")});
  await control(page,"After the Bell").click();
  const manager=page.getByRole("region",match("Post-show review"));
  await expect(manager).toContainText("Syble");
  // MPR13.2: only the chosen Right Hand speaks; the other adviser's take is not shown.
  await expect(manager).toContainText("Give the next programme room.");
  await expect(manager).not.toContainText("Brick would sort out the opener first.");
  await expect(manager).toContainText("Alex Windsor and Miku Aono");
  await expect(control(page,"Share show card")).toBeVisible();
  await expect(page.getByLabel("The night in numbers")).toBeVisible();
  await expect(page.getByText("Crew and Gorilla notes",{exact:true})).toHaveCount(0);
  // The Right Hand hands over the ringside article in the open, not in a drawer.
  await expect(page.locator(".sd-after .ppw-right-hand-press .ppw-ringside-dispatch")).toBeVisible();
  await expect(page.getByRole("heading",{name:"THE CROWD FLOW",exact:true})).toBeVisible();
  await page.locator(".sd-after").screenshot({path:info.outputPath("after-the-bell.png")});
  await expect.poll(()=>calls.filter(call=>call==="rightHandResults").length).toBe(1);
  await page.reload();
  await expect(entries).toHaveCount(show.entries.length);
  await expect(page.locator(".moment,[data-broadcast-intro][open]")).toHaveCount(0);
 });
}

test("MPR13 trophy announcements observe unlocks without acknowledging other content",async({page},info)=>{
 await page.emulateMedia({reducedMotion:"reduce"});
 await page.route("**/api/session",route=>route.fulfill({json:session}));
 let earned=false;
 const calls:string[]=[];
 await page.route("**/api/card",route=>{
  const method=route.request().postDataJSON().method;
  calls.push(method);
  return route.fulfill({json:{promotionName:"PPW",worldYear:1,week:13,earnedCount:Number(earned),
   total:1,kpBalance:100,rank:"ROOKIE",prestigeScore:Number(earned),
   achievements:[{key:"FIRST_BELL",label:"First Bell",category:"CAREER",description:"Finish your first certified show.",
    tier:"FOUNDATION",metric:"shows",target:1,unit:"shows",progress:Number(earned),earned,percent:earned?100:0}]}});
 });
 await page.goto("/#/achievements");
 await expect(page.getByText("First Bell").first()).toBeVisible();
 await expect(page.getByRole("dialog",{name:/Trophy earned/})).toHaveCount(0);
 earned=true;
 await page.reload();
 const announcement=page.getByRole("dialog",{name:"Trophy earned · First Bell"});
 await expect(announcement).toBeVisible();
 await expect(announcement).toHaveCSS("animation-name","none");
 const prior=await page.evaluate(()=>({...localStorage}));
 await announcement.screenshot({path:info.outputPath("trophy.png")});
 await page.keyboard.press("Escape");
 await expect(announcement).toHaveCount(0);
 expect(await page.evaluate(()=>({...localStorage}))).toEqual(prior);
 await page.reload();
 await expect(page.getByText("First Bell").first()).toBeVisible();
 await expect(announcement).toHaveCount(0);
 expect(calls).toEqual(["achievements","achievements","achievements"]);
});

test("MPR13 Contract Desk announces only a settled signing and keeps its ordinary route",async({page})=>{
 const deal={personId:"person-0226",contractId:"offer:signed-offer",name:"Francesco Akira",
  family:"LIMITED_NON_EXCLUSIVE",status:"SIGNED",remainingDates:6,startWeekIndex:12,expiresWeekIndex:24,
  weeksRemaining:13,dateEntitlement:6,weeklyGuarantee:0,appearanceFee:2000,signingBonus:500,
  roleExpectation:"FEATURED",creativeControl:"NONE",needsAttention:false,renewalEligible:false,
  additionalDatesEligible:false,reason:null,pendingNegotiation:false,pendingRenewal:false,
  pendingRenewalOffer:false,renewalArranged:false};
 let status="REJECTED";
 let reads=0;
 await page.route("**/api/session",route=>route.fulfill({json:session}));
 await page.route("**/api/card",route=>{
  expect(route.request().postDataJSON().method).toBe("contracts");
  reads++;
  return route.fulfill({json:{year:1,week:13,currentWeekIndex:12,worldRevision:4,canEdit:true,
   hasTalentManager:false,spendingPlan:null,talentManager:null,
   talentBudget:{cash:2500000,currentGuarantees:0},roster:status==="ACCEPTED"?[deal]:[],
   requests:[],renewals:[],offers:[],dateDecisions:[],delegations:[],
   resolvedOffers:[{offerId:"signed-offer",personId:deal.personId,name:deal.name,
    status,sourceContractId:null,submittedWeekIndex:11,reason:null}],
   summary:{signed:Number(status==="ACCEPTED"),expiringSoon:0,noDates:0,
    pendingNegotiations:0,pendingRenewals:0,pendingOffers:0,weeklyGuarantees:0}}});
 });
 await page.goto("/#/contracts");
 const notice=page.getByRole("dialog",{name:"Contract signed · Francesco Akira"});
 await expect(page.getByRole("heading",match("Contract Desk"))).toBeVisible();
 await expect.poll(()=>reads).toBe(1);
 await expect(notice).toHaveCount(0);
 status="ACCEPTED";
 await page.reload();
 await expect(notice).toContainText("$2,000 per appearance");
 await expect(notice).toContainText("13 weeks");
 await notice.getByRole("button",match("Continue")).click();
 await expect(notice).toHaveCount(0);
 await expect(page).toHaveURL(/#\/contracts$/);
 await page.reload();
 await expect.poll(()=>reads).toBe(3);
 await expect(notice).toHaveCount(0);
 await expect(page.getByRole("heading",match("Contract Desk"))).toBeVisible();
});

for(const resultsSkin of ["TERRITORY_TV","FIGHT_NIGHT","UNDERGROUND_ZINE","RETRO_BOOKER_02"]){
 test("Retired "+resultsSkin+" results skin falls back to the readable Director",async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.route("**/api/session",route=>route.fulfill({json:session}));
  const report={...show,resultsSkin};
  await page.route("**/api/card",route=>{
   const method=route.request().postDataJSON().method;
   if(method==="resultsArchive")return route.fulfill({json:{items:[{...report,entries:undefined}],nextCursor:null}});
   if(method==="rightHandResults")return route.fulfill({json:{character:"BRICK",editorialOptIn:false,weekIndex:11,items:[]}});
   return route.fulfill({json:report});
  });
  await page.route("**/api/results-commentary",route=>route.fulfill({json:{status:"unavailable"}}));
  await page.goto("/#/results");
  await page.getByRole("button",{name:/Read ringside report/}).click();
  await startArena(page);
  await control(page,"Reveal result").click();
  await expect(page.locator("[data-results-skin]")).toHaveCount(0);
  const card=page.locator(".sd-report").first();
  async function checkContrast(label:Locator,surface:string){
   const selector=label.toString();
   await expect(label).toBeVisible();
   const contrast=await label.evaluate((node,surface)=>{
    function luminance(rgb:string){
     const channels=rgb.match(/\d+/g)!.map(value=>{
      const s=Number(value)/255;
      return s<=0.04045?s/12.92:((s+0.055)/1.055)**2.4;
     });
     return 0.2126*channels[0]!+0.7152*channels[1]!+0.0722*channels[2]!;
    }
    const ink=luminance(getComputedStyle(node).color);
    const background=getComputedStyle(node.closest(surface)!).backgroundColor;
    if(!background.startsWith("rgb("))throw new Error("Expected an opaque surface, got "+background);
    const paper=luminance(background);
    return (Math.max(ink,paper)+0.05)/(Math.min(ink,paper)+0.05);
   },surface);
   expect(contrast,selector).toBeGreaterThanOrEqual(4.5);
  }
  await checkContrast(card.locator(".sd-rating .ppw-result-rating"),".sd-rating");
  await checkContrast(card.locator(".meter .reaction"),".meter");
  await revealAllOwnedResults(page);
  await control(page,"After the Bell").click();
  await expect(page.getByRole("region",{name:"The night in numbers"})).toBeVisible();
  await expect(page.locator("[data-results-skin]")).toHaveCount(0);
 });
}
