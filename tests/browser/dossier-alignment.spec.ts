import {test,expect} from "@playwright/test";

// MPR11.9: a promoter can change alignment from the dossier. The dossier
// states whether it is free or what it costs before anything is sent.
const session={worldId:"world",playerId:"owner",csrfToken:"csrf",
 overview:{world:{revision:4,name:"Genesis",year:1,week:5,phase:"OPEN",
  nextLockEpoch:Date.now()/1000+5000,serverEpoch:Date.now()/1000},
 membership:"ACTIVE",promotion:{id:"cwa",name:"Chaotic Wrestling Alliance",
 tier:"LOCAL",cash:5_000_000,debt:0,lastWeeklyNet:0,financialDistress:"HEALTHY"}},
 availablePromotions:[]};
const roster={view:"ROSTER",year:1,week:5,currentWeekIndex:4,worldRevision:4,canEdit:true,hasMore:false,
 people:[{personId:"mayu",name:"Mayu Vale",ringName:"Mayu Vale",division:"WOMEN",availability:"YOUR_ROSTER",
  family:"LIMITED_NON_EXCLUSIVE",startsInWeeks:0,remainingDates:3,weeksRemaining:26,weeklyGuarantee:5000,
  appearanceFee:12000,popularity:75,recognition:70,momentum:65,inRingQuality:84,matchCraft:81,presentation:82,
  morale:75,roleExpectation:"MAIN_EVENT"}]};
const dossier=(alignment:string)=>({personId:"mayu",name:"Mayu Vale",division:"WOMEN",status:"ACTIVE",
 careerStage:"PRIME",overness:82,popularity:75,recognition:70,momentum:65,morale:75,
 inRingQuality:84,matchCraft:81,presentation:82,stamina:82,safety:90,fatigue:5,wear:4,alignment,
 canEdit:true,onYourRoster:true,sharedHuman:false,currentWeekIndex:4,worldRevision:4,
 alignmentChange:{free:false,reason:null,momentumCost:8,popularityCost:2,
  copy:"An unexplained switch confuses the crowd: −8 momentum and −2 popularity. A turn angle on a show is the way to do it without the penalty."},
 persona:{personaName:"Mayu Vale",gimmickId:"AUTHENTIC",primaryStyle:"TECHNICAL",secondaryStyle:null,signatureMoves:[],finishingMoves:[]},
 contracts:[{promotionId:"cwa",promotion:"Chaotic Wrestling Alliance",isYours:true,family:"LIMITED_NON_EXCLUSIVE",
  role:"MAIN_EVENT",remainingDates:3,startWeekIndex:0,expiresWeekIndex:29,weeklyGuarantee:5000,appearanceFee:12000,creativeControl:"NONE"}],
 teams:[],stables:[],connections:[],history:[]});
test("320px dossier changes alignment only after the stated penalty is confirmed",async({page})=>{
 await page.setViewportSize({width:320,height:740});
 const sent:Record<string,unknown>[]=[];let alignment="HEEL";
 await page.route("**/api/session",route=>route.fulfill({json:session}));
 await page.route("**/api/card",route=>{
  const request=route.request().postDataJSON();
  if(request.method==="setWrestlerAlignment"){sent.push(request);alignment=request.alignment;
   return route.fulfill({json:{status:"APPLIED",revision:5,result:{}}});}
  return route.fulfill({json:request.method==="wrestlerDirectory"?roster:
   request.method==="wrestlerProfile"?dossier(alignment):{}});
 });
 await page.goto("/#/roster");
 await page.locator(".ppw-directory-list .ppw-wrestler-card.ppw-wrestler-roster").first().click();
 const profile=page.getByRole("dialog",{name:"Wrestler dossier"});
 await profile.getByRole("button",{name:"Character",exact:true}).click();
 await expect(profile.locator(".ppw-profile-alignment-terms")).toContainText("−8 momentum and −2 popularity");
 await profile.locator(".ppw-profile-alignment").scrollIntoViewIfNeeded();
 await page.screenshot({path:test.info().outputPath("dossier-alignment-320.png")});
 await profile.getByRole("button",{name:/^Alignment ·/}).click();
 await page.getByRole("dialog",{name:"Alignment"}).getByRole("button",{name:"Face",exact:true}).click();
 const confirm=page.getByRole("dialog",{name:"Change alignment with a penalty?"});
 await expect(confirm).toContainText("Present Mayu Vale as a face from now on?");
 await confirm.getByRole("button",{name:"Cancel"}).click();
 expect(sent).toHaveLength(0);
 await profile.getByRole("button",{name:/^Alignment ·/}).click();
 await page.getByRole("dialog",{name:"Alignment"}).getByRole("button",{name:"Face",exact:true}).click();
 await page.getByRole("dialog",{name:"Change alignment with a penalty?"}).getByRole("button",{name:"Change anyway"}).click();
 await expect(profile).toContainText("Mayu Vale is now presented as a face.");
 expect(sent).toHaveLength(1);
 expect(sent[0]).toMatchObject({personId:"mayu",alignment:"FACE",expectedRevision:4});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
});
