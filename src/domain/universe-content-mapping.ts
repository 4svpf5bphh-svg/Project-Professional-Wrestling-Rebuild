/** MPR10 Workstream A — Data-driven universe content mapping & promoter profiles.
 *
 * All unapproved real-world/fictional identity replacements and series/PPV renames
 * remain strictly gated off from live defaults until explicit owner approval.
 * Data structures are intentionally replaceable so a future fictional-universe
 * edition can swap identities without changing simulation, calendar or UI code.
 */
import type {AiPromotionIdentity} from "./ai-promotion-strategy.js";
import {promoterVoice} from "./promoter-dialogue.js";
import type {ShowSeries} from "./show-calendar.js";

/** Owner-approval gate for live adoption of real/fictional rename packs. */
export const UNIVERSE_CONTENT_MAPPING_APPROVED=false;

export interface PromoterIdentityProposal{
 promotionId:string;
 canonicalName:string;
 origin:"REAL_WORLD"|"FICTIONAL";
 takeoverEligibility:"LOCKED"|"STANDARD";
 parentPromotionId:string|null;
 /** On-air / creative head in the wrestling universe (distinct from legal owner). */
 proposedPromoterName:string;
 proposedPromoterRole:string;
 /** Separate legal/corporate ownership record; never conflated with promoter role. */
 legalOwner:string;
 /** Stable filename requested for future owner-approved artwork supply. */
 requiredPortraitFile:string;
 /** Data-driven fictional universe equivalent for future edition swap. */
 fictionalFallbackPromoter:string;
 fictionalFallbackRole:string;
 approvalNote?:string;
}

export interface SeriesRenameRule{
 matchSeriesIds?:readonly string[];
 matchGenericNames?:readonly RegExp[];
 proposedName:string;
 proposedEventType:"REGULAR"|"MAJOR";
 notes:string;
}

export interface PromotionContentProposal{
 promotionId:string;
 canonicalName:string;
 promoter:PromoterIdentityProposal;
 seriesRenames:readonly SeriesRenameRule[];
}

export const GENERIC_SERIES_PATTERNS:readonly RegExp[]=[
 /^weekly flagship$/i,
 /\bflagship$/i,
 /\bpremium$/i,
 /\bmajor event$/i,
 /\bspecial event$/i,
 /^aew ppv$/i,
 /^wwe premium live event$/i
];

export function isGenericSeriesName(name:string):boolean{
 const trimmed=name.trim();
 return GENERIC_SERIES_PATTERNS.some(pattern=>pattern.test(trimmed));
}

/** Complete owner-reviewable proposal for all 13 canonical Genesis promotions. */
export const CANONICAL_PROMOTION_PROPOSALS:readonly PromotionContentProposal[]=[
 {
  promotionId:"promotion-001",canonicalName:"WWE",
  promoter:{
   promotionId:"promotion-001",canonicalName:"WWE",origin:"REAL_WORLD",
   takeoverEligibility:"LOCKED",parentPromotionId:null,
   proposedPromoterName:'Paul "Triple H" Levesque',
   proposedPromoterRole:"Chief Content Officer · Head of Creative",
   legalOwner:"TKO Group Holdings",
   requiredPortraitFile:"apps/web/public/branding/promoters/wwe-triple-h-portrait.webp",
   fictionalFallbackPromoter:"Jordan Hayes",
   fictionalFallbackRole:"Head of Creative & Promoter"
  },
  seriesRenames:[
   {matchSeriesIds:["calendar-default-special"],matchGenericNames:[/^wwe premium live event$/i],
    proposedName:"SummerSlam",proposedEventType:"MAJOR",
    notes:"Legacy pre-annual-slate worlds only; current fresh Genesis already seeds 11 named WWE PLEs."}
  ]
 },
 {
  promotionId:"promotion-002",canonicalName:"AEW",
  promoter:{
   promotionId:"promotion-002",canonicalName:"AEW",origin:"REAL_WORLD",
   takeoverEligibility:"LOCKED",parentPromotionId:null,
   proposedPromoterName:"Tony Khan",
   proposedPromoterRole:"President & Head of Creative",
   legalOwner:"All Elite Wrestling, LLC (Khan Family)",
   requiredPortraitFile:"apps/web/public/branding/promoters/aew-tony-khan-portrait.webp",
   fictionalFallbackPromoter:"Frankie Fletcher",
   fictionalFallbackRole:"Founder & Head of Creative"
  },
  seriesRenames:[
   {matchSeriesIds:["calendar-default-special"],matchGenericNames:[/^aew ppv$/i],
    proposedName:"Revolution",proposedEventType:"MAJOR",
    notes:"Preserves existing cadence on older saves; see CONTENT-MAPPING.md for bounded 4+1 vs 10-PPV calendar options."}
  ]
 },
 {
  promotionId:"promotion-003",canonicalName:"NJPW",
  promoter:{
   promotionId:"promotion-003",canonicalName:"NJPW",origin:"REAL_WORLD",
   takeoverEligibility:"LOCKED",parentPromotionId:null,
   proposedPromoterName:"Hiroshi Tanahashi",
   proposedPromoterRole:"President & Booking Representative",
   legalOwner:"Bushiroad Inc.",
   requiredPortraitFile:"apps/web/public/branding/promoters/njpw-hiroshi-tanahashi-portrait.webp",
   fictionalFallbackPromoter:"Ash Brooks",
   fictionalFallbackRole:"President & Chief Promoter"
  },
  seriesRenames:[
   {matchSeriesIds:["calendar-default-special"],matchGenericNames:[/^njpw major event$/i],
    proposedName:"Dominion",proposedEventType:"MAJOR",
    notes:"Replaces generic NJPW Major Event while preserving Wrestle Kingdom and exact quarterly cadence."}
  ]
 },
 {
  promotionId:"promotion-004",canonicalName:"NXT",
  promoter:{
   promotionId:"promotion-004",canonicalName:"NXT",origin:"REAL_WORLD",
   takeoverEligibility:"LOCKED",parentPromotionId:"promotion-001",
   proposedPromoterName:"Shawn Michaels",
   proposedPromoterRole:"SVP of Talent Development Creative",
   legalOwner:"WWE / TKO Group Holdings",
   requiredPortraitFile:"apps/web/public/branding/promoters/nxt-shawn-michaels-portrait.webp",
   fictionalFallbackPromoter:"Blake Hart",
   fictionalFallbackRole:"Brand Creative Director"
  },
  seriesRenames:[
   {matchSeriesIds:["calendar-default-special"],matchGenericNames:[/^nxt special event$/i],
    proposedName:"NXT Halloween Havoc",proposedEventType:"MAJOR",
    notes:"Replaces generic NXT Special Event alongside NXT Stand & Deliver."}
  ]
 },
 {
  promotionId:"promotion-005",canonicalName:"TNA Wrestling",
  promoter:{
   promotionId:"promotion-005",canonicalName:"TNA Wrestling",origin:"REAL_WORLD",
   takeoverEligibility:"LOCKED",parentPromotionId:null,
   proposedPromoterName:"Tommy Dreamer",
   proposedPromoterRole:"Head of Creative (confirm vs Carlos Silva)",
   legalOwner:"Anthem Sports & Entertainment",
   requiredPortraitFile:"apps/web/public/branding/promoters/tna-promoter-portrait.webp",
   fictionalFallbackPromoter:"Sam Fletcher",
   fictionalFallbackRole:"Head of Creative & Promoter",
   approvalNote:"Owner to confirm Tommy Dreamer (creative lead) vs Carlos Silva (President)."
  },
  seriesRenames:[
   {matchSeriesIds:["calendar-default-special"],matchGenericNames:[/^tna special event$/i],
    proposedName:"Slammiversary",proposedEventType:"MAJOR",
    notes:"Replaces generic TNA Special Event alongside Bound For Glory."}
  ]
 },
 {
  promotionId:"promotion-006",canonicalName:"CMLL",
  promoter:{
   promotionId:"promotion-006",canonicalName:"CMLL",origin:"REAL_WORLD",
   takeoverEligibility:"LOCKED",parentPromotionId:null,
   proposedPromoterName:"Salvador Lutteroth Lomelí",
   proposedPromoterRole:"President & Chief Promoter",
   legalOwner:"Promociones México, Coliseo y Revolución (Lutteroth Family)",
   requiredPortraitFile:"apps/web/public/branding/promoters/cmll-salvador-lutteroth-portrait.webp",
   fictionalFallbackPromoter:"Alex Wolfe",
   fictionalFallbackRole:"President & Chief Promoter"
  },
  seriesRenames:[
   {matchSeriesIds:["calendar-default-special"],matchGenericNames:[/^cmll major event$/i],
    proposedName:"Homenaje a Dos Leyendas",proposedEventType:"MAJOR",
    notes:"Replaces generic CMLL Major Event alongside CMLL Anniversary Show."}
  ]
 },
 {
  promotionId:"promotion-007",canonicalName:"ROH",
  promoter:{
   promotionId:"promotion-007",canonicalName:"ROH",origin:"REAL_WORLD",
   takeoverEligibility:"LOCKED",parentPromotionId:"promotion-002",
   proposedPromoterName:"Tony Khan",
   proposedPromoterRole:"Head of Creative (Parent Brand Promoter)",
   legalOwner:"Ring of Honor Wrestling Entertainment, LLC",
   requiredPortraitFile:"apps/web/public/branding/promoters/roh-tony-khan-portrait.webp",
   fictionalFallbackPromoter:"Ellis Mercer",
   fictionalFallbackRole:"Brand Promoter"
  },
  seriesRenames:[
   {matchSeriesIds:["calendar-default-special"],matchGenericNames:[/^roh special event$/i],
    proposedName:"Final Battle",proposedEventType:"MAJOR",
    notes:"Replaces generic ROH Special Event alongside ROH Supercard of Honor."}
  ]
 },
 {
  promotionId:"promotion-008",canonicalName:"STARDOM",
  promoter:{
   promotionId:"promotion-008",canonicalName:"STARDOM",origin:"REAL_WORLD",
   takeoverEligibility:"LOCKED",parentPromotionId:null,
   proposedPromoterName:"Taro Okada",
   proposedPromoterRole:"President & Promoter",
   legalOwner:"Bushiroad Fight Co., Ltd.",
   requiredPortraitFile:"apps/web/public/branding/promoters/stardom-taro-okada-portrait.webp",
   fictionalFallbackPromoter:"Robin Vale",
   fictionalFallbackRole:"President & Chief Promoter"
  },
  seriesRenames:[
   {matchSeriesIds:["calendar-default-special"],matchGenericNames:[/^stardom major event$/i],
    proposedName:"All Star Grand Queendom",proposedEventType:"MAJOR",
    notes:"Replaces generic STARDOM Major Event alongside STARDOM Dream Queendom."}
  ]
 },
 {
  promotionId:"promotion-009",canonicalName:"Northstar Pro",
  promoter:{
   promotionId:"promotion-009",canonicalName:"Northstar Pro",origin:"FICTIONAL",
   takeoverEligibility:"STANDARD",parentPromotionId:null,
   proposedPromoterName:"Jamie Mason",
   proposedPromoterRole:"Independent Promoter (Fictional)",
   legalOwner:"Northstar Pro Wrestling Ltd. (Fictional)",
   requiredPortraitFile:"apps/web/public/branding/promoters/northstar-pro-promoter-portrait.webp",
   fictionalFallbackPromoter:"Jamie Mason",
   fictionalFallbackRole:"Independent Promoter"
  },
  seriesRenames:[
   {matchSeriesIds:["calendar-default-flagship"],matchGenericNames:[/^northstar pro flagship$/i,/^weekly flagship$/i],
    proposedName:"Northstar Showcase",proposedEventType:"REGULAR",
    notes:"Proposed explicit fictional series name; preserves independent cadence and zero forced TV."},
   {matchSeriesIds:["calendar-default-premium"],matchGenericNames:[/^northstar pro premium$/i],
    proposedName:"True North",proposedEventType:"MAJOR",
    notes:"Proposed explicit fictional major event name; preserves existing bi-annual slot."}
  ]
 },
 {
  promotionId:"promotion-010",canonicalName:"Crown Pro",
  promoter:{
   promotionId:"promotion-010",canonicalName:"Crown Pro",origin:"FICTIONAL",
   takeoverEligibility:"STANDARD",parentPromotionId:null,
   proposedPromoterName:"Ellis Hayes",
   proposedPromoterRole:"Independent Promoter (Fictional)",
   legalOwner:"Crown Pro Promotions (Fictional)",
   requiredPortraitFile:"apps/web/public/branding/promoters/crown-pro-promoter-portrait.webp",
   fictionalFallbackPromoter:"Ellis Hayes",
   fictionalFallbackRole:"Independent Promoter"
  },
  seriesRenames:[
   {matchSeriesIds:["calendar-default-flagship"],matchGenericNames:[/^crown pro flagship$/i,/^weekly flagship$/i],
    proposedName:"Crown Live",proposedEventType:"REGULAR",
    notes:"Proposed explicit fictional series name; preserves independent cadence."},
   {matchSeriesIds:["calendar-default-premium"],matchGenericNames:[/^crown pro premium$/i],
    proposedName:"Coronation",proposedEventType:"MAJOR",
    notes:"Proposed explicit fictional major event name; preserves existing slot."}
  ]
 },
 {
  promotionId:"promotion-011",canonicalName:"Revolution Championship Wrestling",
  promoter:{
   promotionId:"promotion-011",canonicalName:"Revolution Championship Wrestling",origin:"FICTIONAL",
   takeoverEligibility:"STANDARD",parentPromotionId:null,
   proposedPromoterName:"Alex Quinn",
   proposedPromoterRole:"Independent Promoter (Fictional)",
   legalOwner:"RCW Wrestling LLC (Fictional)",
   requiredPortraitFile:"apps/web/public/branding/promoters/rcw-promoter-portrait.webp",
   fictionalFallbackPromoter:"Alex Quinn",
   fictionalFallbackRole:"Independent Promoter"
  },
  seriesRenames:[
   {matchSeriesIds:["calendar-default-flagship"],matchGenericNames:[/^revolution championship wrestling flagship$/i,/^weekly flagship$/i],
    proposedName:"RCW Uprising",proposedEventType:"REGULAR",
    notes:"Proposed explicit fictional series name; preserves independent cadence."},
   {matchSeriesIds:["calendar-default-premium"],matchGenericNames:[/^revolution championship wrestling premium$/i],
    proposedName:"RCW Breaking Point",proposedEventType:"MAJOR",
    notes:"Proposed explicit fictional major event name; preserves existing slot."}
  ]
 },
 {
  promotionId:"promotion-012",canonicalName:"Northstar Championship Wrestling",
  promoter:{
   promotionId:"promotion-012",canonicalName:"Northstar Championship Wrestling",origin:"FICTIONAL",
   takeoverEligibility:"STANDARD",parentPromotionId:null,
   proposedPromoterName:"Sam Dawson",
   proposedPromoterRole:"Independent Promoter (Fictional)",
   legalOwner:"NCW Circuit LLC (Fictional)",
   requiredPortraitFile:"apps/web/public/branding/promoters/ncw-promoter-portrait.webp",
   fictionalFallbackPromoter:"Sam Dawson",
   fictionalFallbackRole:"Independent Promoter"
  },
  seriesRenames:[
   {matchSeriesIds:["calendar-default-flagship"],matchGenericNames:[/^northstar championship wrestling flagship$/i,/^weekly flagship$/i],
    proposedName:"NCW Frontier Live",proposedEventType:"REGULAR",
    notes:"Proposed explicit fictional series name; preserves independent cadence."},
   {matchSeriesIds:["calendar-default-premium"],matchGenericNames:[/^northstar championship wrestling premium$/i],
    proposedName:"NCW Iron Crown",proposedEventType:"MAJOR",
    notes:"Proposed explicit fictional major event name; preserves existing slot."}
  ]
 },
 {
  promotionId:"promotion-013",canonicalName:"Apex Alliance",
  promoter:{
   promotionId:"promotion-013",canonicalName:"Apex Alliance",origin:"FICTIONAL",
   takeoverEligibility:"STANDARD",parentPromotionId:null,
   proposedPromoterName:"Blake Wolfe",
   proposedPromoterRole:"Independent Promoter (Fictional)",
   legalOwner:"Apex Alliance Wrestling (Fictional)",
   requiredPortraitFile:"apps/web/public/branding/promoters/apex-alliance-promoter-portrait.webp",
   fictionalFallbackPromoter:"Blake Wolfe",
   fictionalFallbackRole:"Independent Promoter"
  },
  seriesRenames:[
   {matchSeriesIds:["calendar-default-flagship"],matchGenericNames:[/^apex alliance flagship$/i,/^weekly flagship$/i],
    proposedName:"Apex Fight Night",proposedEventType:"REGULAR",
    notes:"Proposed explicit fictional series name; preserves independent cadence."},
   {matchSeriesIds:["calendar-default-premium"],matchGenericNames:[/^apex alliance premium$/i],
    proposedName:"Apex Summit",proposedEventType:"MAJOR",
    notes:"Proposed explicit fictional major event name; preserves existing slot."}
  ]
 }
];

export interface PlannedSeriesRename{
 promotionId:string;
 seriesId:string;
 previousName:string;
 proposedName:string;
 eventType:"REGULAR"|"MAJOR";
}

/** Pure dry-run planner: only proposes renaming uncustomized generic active series.
 * Never renames user-authored names, never alters cadence/anchors/finances, and
 * never causes duplicate series names within the same promotion.
 */
export function planPromotionSeriesContentMapping(
 promotionId:string,
 existingSeries:readonly Pick<ShowSeries,"seriesId"|"name"|"eventType"|"active"|"cadenceWeeks">[],
 proposals:readonly PromotionContentProposal[]=CANONICAL_PROMOTION_PROPOSALS
):PlannedSeriesRename[]{
 const proposal=proposals.find(p=>p.promotionId===promotionId);
 if(!proposal)return [];
 const taken=new Set(existingSeries.filter(s=>s.active).map(s=>s.name.trim().toLowerCase()));
 const plan:PlannedSeriesRename[]=[];
 for(const row of existingSeries){
  if(!row.active)continue;
  if(!isGenericSeriesName(row.name))continue;
  // A repeated real calendar slot needs an owner-approved naming plan
  // across the year. An annual brand does not identify all of its editions.
  if(proposal.promoter.origin==="REAL_WORLD"&&row.eventType==="MAJOR"&&row.cadenceWeeks<52)continue;
  const rule=proposal.seriesRenames.find(candidate=>
   candidate.proposedEventType===row.eventType&&
   candidate.matchSeriesIds?.includes(row.seriesId)&&
   candidate.matchGenericNames?.some(rx=>rx.test(row.name.trim()))
  );
  if(!rule)continue;
  const targetKey=rule.proposedName.trim().toLowerCase();
  if(row.name.trim().toLowerCase()===targetKey||taken.has(targetKey))continue;
  taken.add(targetKey);
  plan.push({
   promotionId,seriesId:row.seriesId,
   previousName:row.name,proposedName:rule.proposedName,
   eventType:row.eventType
  });
 }
 return plan;
}

export interface PublicPromoterDossierInput{
 promotionId:string;
 promotionName:string;
 ownerName:string;
 managementMode:string;
 isYours:boolean;
 tier:string;
 rank:number;
 mediaReach:number|null;
 homeMarket:string|null;
 publicIdentity:string|null;
 recentAverageCrowd:number|null;
 recentShowCount:number;
}

export interface PublicPromoterDossierView{
 promotionId:string;
 promotionName:string;
 promoterName:string;
 promoterRole:string;
 legalOwnershipNote:string;
 monogram:string;
 voiceStyle:string;
 creativeApproach:string;
 managementLabel:string;
 tier:string;
 rank:number;
 mediaReach:number|null;
 homeMarket:string;
 recentAverageCrowd:number|null;
 recentShowCount:number;
 portraitAssetPath:string|null;
}

function stableHash(value:string):number{
 let h=2166136261;
 for(const c of value)h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;
 return h;
}

function identityKeyFromLabel(label:string|null):AiPromotionIdentity|null{
 if(!label)return null;
 const lower=label.toLowerCase();
 if(lower.includes("in-ring"))return "WORKRATE";
 if(lower.includes("spectacle"))return "SPECTACLE";
 if(lower.includes("star"))return "STAR_POWER";
 if(lower.includes("story"))return "STORYTELLING";
 return null;
}

function initials(name:string):string{
 const parts=name.trim().split(/\s+/).filter(Boolean);
 if(!parts.length)return "PP";
 if(parts.length===1)return parts[0]!.slice(0,2).toUpperCase();
 return (parts[0]![0]!+parts[parts.length-1]![0]!).toUpperCase();
}

/** Build a public rival promoter dossier strictly from already-loaded public data.
 * Unapproved real-world identities stay gated off while UNIVERSE_CONTENT_MAPPING_APPROVED=false.
 */
export function resolvePublicPromoterDossier(
 input:PublicPromoterDossierInput,
 options:{useApprovedIdentityPack?:boolean}={}
):PublicPromoterDossierView{
 const human=input.managementMode==="HUMAN";
 const proposal=CANONICAL_PROMOTION_PROPOSALS.find(p=>p.promotionId===input.promotionId);
 const useRealPack=Boolean(options.useApprovedIdentityPack&&UNIVERSE_CONTENT_MAPPING_APPROVED&&!human&&proposal);
 const promoterName=useRealPack&&proposal?proposal.promoter.proposedPromoterName:input.ownerName;
 const promoterRole=human?
  (input.isYours?"Human Manager & Promoter (You)":"Human Manager & Promoter"):
  useRealPack&&proposal?proposal.promoter.proposedPromoterRole:
  "Creative Leadership & Promoter";
 const legalOwnershipNote=human?
  "Human-controlled promotion; creative leadership and management held by the active player.":
  useRealPack&&proposal?.promoter.origin==="REAL_WORLD"?
   "Legal ownership: "+proposal.promoter.legalOwner+".":
   "This profile describes the promotion’s on-screen leadership.";
 const idKey=identityKeyFromLabel(input.publicIdentity);
 const voiceStyle=human?"Human-authored public statements":
  idKey?promoterVoice(idKey,stableHash(input.promotionId)):
  "Measured public commentator";
 return {
  promotionId:input.promotionId,
  promotionName:input.promotionName,
  promoterName,
  promoterRole,
  legalOwnershipNote,
  monogram:initials(promoterName),
  voiceStyle,
  creativeApproach:input.publicIdentity??(human?"Player-directed booking":"Independent house style"),
  managementLabel:human?(input.isYours?"Your promotion":"Human rival"):"AI promotion",
  tier:input.tier,
  rank:input.rank,
  mediaReach:input.mediaReach,
  homeMarket:input.homeMarket??"Base unpublished",
  recentAverageCrowd:input.recentAverageCrowd,
  recentShowCount:input.recentShowCount,
  portraitAssetPath:null
 };
}
