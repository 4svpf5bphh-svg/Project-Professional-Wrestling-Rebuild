import {test,expect} from "@playwright/test";

const session={worldId:"world",playerId:"manager",csrfToken:"csrf",
 overview:{world:{revision:8,name:"Genesis",year:1,week:20,phase:"OPEN",
  nextLockEpoch:Date.now()/1000+5000,serverEpoch:Date.now()/1000},
 membership:"ACTIVE",rightHandGuidance:{enabled:false},promotion:{id:"cwa",name:"Chaotic Wrestling Alliance",
  tier:"LOCAL",cash:2500000,debt:0}},availablePromotions:[]};
const contract={personId:"riddle",contractId:"riddle-current",name:"Matt Riddle",
 family:"LIMITED_NON_EXCLUSIVE",status:"SIGNED",remainingDates:12,startWeekIndex:0,expiresWeekIndex:21,
 weeksRemaining:2,dateEntitlement:20,weeklyGuarantee:1200,appearanceFee:2000,signingBonus:0,
 roleExpectation:"MID_CARD",creativeControl:"NONE",needsAttention:true,expiringSoon:true,
 renewalEligible:true,additionalDatesEligible:false,reason:null,pendingNegotiation:false,pendingRenewal:false,
 pendingRenewalOffer:false,renewalArranged:false,careerStage:"PRIME",popularity:72,recognition:70,
 estimatedWeeklyValue:4000,talk:{wants:"role",promise:"BROKEN"}};
for(const width of [320,390,430])test("renewal opens as a conversation at "+width+"px",async({page})=>{
 await page.setViewportSize({width,height:844});
 const sent:Record<string,unknown>[]=[];
 await page.route("**/api/session",r=>r.fulfill({json:session}));
 await page.route("**/api/card",r=>{
  const body=r.request().postDataJSON() as Record<string,unknown>;
  if(body.method==="contracts")return r.fulfill({json:{year:1,week:20,currentWeekIndex:19,worldRevision:8,canEdit:true,
   hasTalentManager:true,spendingPlan:null,talentManager:{staffId:"shaw",name:"Rowan Shaw",insight:85},
   talentBudget:{cash:2500000,currentGuarantees:1200},roster:[contract],requests:[],renewals:[],offers:[],
   resolvedOffers:[],dateDecisions:[],delegations:[],
   summary:{signed:1,expiringSoon:1,noDates:0,pendingNegotiations:0,pendingRenewals:0,pendingOffers:0,weeklyGuarantees:1200}}});
  if(body.method==="offerRenewal"){sent.push(body);return r.fulfill({json:{status:"APPLIED",result:{}}});}
  return r.fulfill({json:null});
 });
 await page.goto("/#/contracts");
 const card=page.locator(".ppw-contract-card");
 await card.locator(":scope > summary").click();
 const talk=card.getByRole("region",{name:"What Matt Riddle says"});
 await expect(talk.locator("blockquote p")).toHaveCount(2);
 await expect(talk).toContainText("What matters most");
 await expect(talk).toContainText("Their spot on the card");
 const reaction=card.locator(".ppw-contract-delegation .ppw-contract-talk-reaction");
 const first=await reaction.innerText();
 await card.getByRole("radio",{name:"Save money"}).check({force:true});
 await expect(reaction).not.toHaveText(first);
 await card.getByRole("button",{name:"Negotiate a new package"}).click();
 const answer=card.locator(".ppw-contract-renegotiate .ppw-contract-talk-reaction");
 await card.getByLabel("Contract role expectation for Matt Riddle").selectOption("LOWER_CARD");
 await expect(answer).toContainText("down the card");
 await card.getByLabel("Contract role expectation for Matt Riddle").selectOption("MAIN_EVENT");
 await expect(answer).not.toContainText("down the card");
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 expect(sent).toHaveLength(0);
 await talk.scrollIntoViewIfNeeded();
});
