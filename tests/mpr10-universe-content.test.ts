import test from "node:test";
import assert from "node:assert/strict";
import {
 CANONICAL_PROMOTION_PROPOSALS,
 UNIVERSE_CONTENT_MAPPING_APPROVED,
 isGenericSeriesName,
 planPromotionSeriesContentMapping,
 resolvePublicPromoterDossier
} from "../src/domain/universe-content-mapping.js";

test("MPR10 A1: content mapping covers all 13 canonical Genesis promotions and stays gated off by default",()=>{
 assert.equal(UNIVERSE_CONTENT_MAPPING_APPROVED,false,"Unapproved content mapping must remain gated off in live defaults");
 assert.equal(CANONICAL_PROMOTION_PROPOSALS.length,13);
 const ids=new Set(CANONICAL_PROMOTION_PROPOSALS.map(p=>p.promotionId));
 assert.equal(ids.size,13);
 // Distinct creative leader vs legal owner for WWE and AEW
 const wwe=CANONICAL_PROMOTION_PROPOSALS.find(p=>p.promotionId==="promotion-001")!;
 const aew=CANONICAL_PROMOTION_PROPOSALS.find(p=>p.promotionId==="promotion-002")!;
 assert.match(wwe.promoter.proposedPromoterName,/Triple H/);
 assert.match(wwe.promoter.legalOwner,/TKO/);
 assert.equal(aew.promoter.proposedPromoterName,"Tony Khan");
 assert.ok(CANONICAL_PROMOTION_PROPOSALS.every(p=>p.promoter.requiredPortraitFile.endsWith(".webp")));
});

test("MPR10 A1: dry-run planner renames generic active series only and never touches user-authored or inactive rows",()=>{
 assert.equal(isGenericSeriesName("Weekly Flagship"),true);
 assert.equal(isGenericSeriesName("NJPW Major Event"),true);
 assert.equal(isGenericSeriesName("Northstar Pro Flagship"),true);
 assert.equal(isGenericSeriesName("CWA Ascension"),false);
 assert.equal(isGenericSeriesName("Wrestle Kingdom"),false);

 const njpwPlan=planPromotionSeriesContentMapping("promotion-003",[
  {seriesId:"calendar-default-flagship",name:"NJPW Road Series",eventType:"REGULAR",active:true,cadenceWeeks:2},
  {seriesId:"calendar-default-special",name:"NJPW Major Event",eventType:"MAJOR",active:true,cadenceWeeks:13},
  {seriesId:"calendar-default-crown",name:"Wrestle Kingdom",eventType:"MAJOR",active:true,cadenceWeeks:13},
  {seriesId:"legacy-inactive",name:"NJPW Major Event",eventType:"MAJOR",active:false,cadenceWeeks:52}
 ]);
 assert.deepEqual(njpwPlan,[]);
 const aewPlan=planPromotionSeriesContentMapping("promotion-002",[
  {seriesId:"calendar-default-special",name:"AEW PPV",eventType:"MAJOR",active:true,cadenceWeeks:13}
 ]);
 assert.deepEqual(aewPlan,[]);
 const annual=planPromotionSeriesContentMapping("promotion-003",[
  {seriesId:"calendar-default-special",name:"NJPW Major Event",eventType:"MAJOR",active:true,cadenceWeeks:52},
  {seriesId:"human-created-major",name:"NJPW Major Event",eventType:"MAJOR",active:true,cadenceWeeks:52},
 ]);
 assert.deepEqual(annual.map(row=>[row.seriesId,row.proposedName]),[["calendar-default-special","Dominion"]]);

 // User-authored rename on a takeover promotion is never overwritten
 const customPlan=planPromotionSeriesContentMapping("promotion-009",[
  {seriesId:"calendar-default-flagship",name:"CWA Ascension",eventType:"REGULAR",active:true,cadenceWeeks:2},
  {seriesId:"calendar-default-premium",name:"The Lottery",eventType:"MAJOR",active:true,cadenceWeeks:13}
 ]);
 assert.deepEqual(customPlan,[]);
});

test("MPR10 A2: rival promoter dossier uses existing live identities while gated and separates creative leadership from legal ownership",()=>{
 const dossier=resolvePublicPromoterDossier({
  promotionId:"promotion-001",promotionName:"WWE",ownerName:"Jordan Hayes",
  managementMode:"AI",isYours:false,tier:"GLOBAL",rank:1,mediaReach:89,
  homeMarket:"North District",publicIdentity:"Star-driven wrestling",
  recentAverageCrowd:82.5,recentShowCount:12
 });
 assert.equal(dossier.promoterName,"Jordan Hayes","Unapproved real-world name must remain gated");
 assert.equal(dossier.monogram,"JH");
 assert.match(dossier.legalOwnershipNote,/on-screen leadership/i);
 assert.doesNotMatch(dossier.legalOwnershipNote,/TKO Group Holdings/);
 assert.equal(dossier.portraitAssetPath,null,"Must not invent or substitute missing portrait files");
 assert.ok(dossier.voiceStyle.length>0);

 // Even if caller passes useApprovedIdentityPack=true, live gate keeps fictional default until owner approves
 const stillGated=resolvePublicPromoterDossier({
  promotionId:"promotion-001",promotionName:"WWE",ownerName:"Jordan Hayes",
  managementMode:"AI",isYours:false,tier:"GLOBAL",rank:1,mediaReach:89,
  homeMarket:"North District",publicIdentity:"Star-driven wrestling",
  recentAverageCrowd:82.5,recentShowCount:12
 },{useApprovedIdentityPack:true});
 assert.equal(stillGated.promoterName,"Jordan Hayes");
});
