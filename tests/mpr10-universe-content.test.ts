import test from "node:test";
import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import {
 approvedPromoterCharacter,
 CANONICAL_PROMOTION_PROPOSALS,
 UNIVERSE_CONTENT_MAPPING_APPROVED,
 isGenericSeriesName,
 planPromotionSeriesContentMapping,
 resolvePublicPromoterDossier
} from "../src/domain/universe-content-mapping.js";

test("MPR10 A1: content mapping covers all 13 canonical Genesis promotions and keeps saved calendar writes gated",()=>{
 assert.equal(UNIVERSE_CONTENT_MAPPING_APPROVED,false,"Unapproved content mapping must remain gated off in live defaults");
 assert.equal(CANONICAL_PROMOTION_PROPOSALS.length,13);
 const ids=new Set(CANONICAL_PROMOTION_PROPOSALS.map(p=>p.promotionId));
 assert.equal(ids.size,13);
 // Distinct creative leader vs legal owner for WWE and AEW
 const wwe=CANONICAL_PROMOTION_PROPOSALS.find(p=>p.promotionId==="promotion-001")!;
 const aew=CANONICAL_PROMOTION_PROPOSALS.find(p=>p.promotionId==="promotion-002")!;
 assert.equal(wwe.promoter.proposedPromoterName,"Vince McMahon");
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

test("approved promoter dossier shares identities by brand and respects active human custody",()=>{
 const input={
  promotionId:"promotion-001",promotionName:"WWE",ownerName:"Human Bookkeeper",
  managementMode:"AI",isYours:false,tier:"GLOBAL",rank:1,mediaReach:89,
  homeMarket:"North District",publicIdentity:"Star-driven wrestling",
  recentAverageCrowd:82.5,recentShowCount:12
 };
 const dossier=resolvePublicPromoterDossier({...input,humanControlled:false});
 assert.equal(dossier.promoterName,"Vince McMahon");
 assert.equal(dossier.monogram,"VM");
 assert.equal(dossier.portraitAssetPath,"/branding/promoters/vince-mcmahon-portrait.webp");
 assert.equal(resolvePublicPromoterDossier({...input,promotionId:"promotion-004",promotionName:"NXT"}).portraitAssetPath,
  dossier.portraitAssetPath);
 assert.match(resolvePublicPromoterDossier({...input,promotionId:"promotion-004",promotionName:"NXT"}).creativeApproach,/developing/);
 const human=resolvePublicPromoterDossier({...input,humanControlled:true});
 assert.equal(human.promoterName,"Human Bookkeeper");
 assert.equal(human.portraitAssetPath,null);
 assert.equal(human.voiceStyle,"Human-authored public statements");
 assert.equal(approvedPromoterCharacter("promotion-010","Crown Pro","AI",false),undefined);
 assert.equal(approvedPromoterCharacter("promotion-010","Revolution Pro","AI",false)?.name,"Andy Quildan");
 assert.equal(approvedPromoterCharacter("promotion-011","Custom Revolution","AI",false),undefined);
 assert.equal(approvedPromoterCharacter("promotion-011","Frontier Wrestling","AI",false)?.name,"Jack Mercer");
 assert.equal(approvedPromoterCharacter("promotion-011","Revolution Championship Wrestling","AI",false)?.id,"jack-mercer");
 assert.equal(approvedPromoterCharacter("promotion-002","AEW","AI",false)?.id,
  approvedPromoterCharacter("promotion-007","ROH","AI",false)?.id);
});


test("approved AI promoter mappings resolve packaged portrait assets",()=>{
 for(const {promotionId,canonicalName} of CANONICAL_PROMOTION_PROPOSALS){
  const brand=promotionId==="promotion-010"?"Revolution Pro":canonicalName;
  const character=approvedPromoterCharacter(promotionId,brand,"AI",false);
  if(promotionId==="promotion-009"){assert.equal(character,undefined);continue;}
  assert.ok(character,brand);
  assert.ok(existsSync(new URL("../apps/web/public/branding/promoters/"+character.id+"-portrait.webp",import.meta.url)),brand);
 }
 for(const brand of ["Apex Alliance","Titan Combat"])
  assert.equal(approvedPromoterCharacter("promotion-013",brand,"AI",false)?.id,"marcus-kane");
});
