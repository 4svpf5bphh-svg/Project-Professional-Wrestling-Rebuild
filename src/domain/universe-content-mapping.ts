/** Public wrestling-universe identities and prospective show-series mappings. */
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
   proposedPromoterName:'Vince McMahon',
   proposedPromoterRole:"WWE Promoter & Showman",
   legalOwner:"TKO Group Holdings",
   requiredPortraitFile:"apps/web/public/branding/promoters/vince-mcmahon-portrait.webp",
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
   requiredPortraitFile:"apps/web/public/branding/promoters/tony-khan-portrait.webp",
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
   proposedPromoterName:"Naoki Sugabayashi",
   proposedPromoterRole:"NJPW Promoter",
   legalOwner:"Bushiroad Inc.",
   requiredPortraitFile:"apps/web/public/branding/promoters/naoki-sugabayashi-portrait.webp",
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
   proposedPromoterName:"Vince McMahon",
   proposedPromoterRole:"NXT Promoter · Talent Development",
   legalOwner:"WWE / TKO Group Holdings",
   requiredPortraitFile:"apps/web/public/branding/promoters/vince-mcmahon-portrait.webp",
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
   proposedPromoterName:"Delirious",
   proposedPromoterRole:"TNA Promoter & Creative Lead",
   legalOwner:"Anthem Sports & Entertainment",
   requiredPortraitFile:"apps/web/public/branding/promoters/delirious-portrait.webp",
   fictionalFallbackPromoter:"Sam Fletcher",
   fictionalFallbackRole:"Head of Creative & Promoter",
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
   requiredPortraitFile:"apps/web/public/branding/promoters/salvador-lutteroth-portrait.webp",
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
   requiredPortraitFile:"apps/web/public/branding/promoters/tony-khan-portrait.webp",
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
   requiredPortraitFile:"apps/web/public/branding/promoters/taro-okada-portrait.webp",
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
   proposedPromoterName:"Jack Mercer",
   proposedPromoterRole:"Independent Promoter (Fictional)",
   legalOwner:"RCW Wrestling LLC (Fictional)",
   requiredPortraitFile:"apps/web/public/branding/promoters/jack-mercer-portrait.webp",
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
   proposedPromoterName:"Victoria Sterling",
   proposedPromoterRole:"Independent Promoter (Fictional)",
   legalOwner:"NCW Circuit LLC (Fictional)",
   requiredPortraitFile:"apps/web/public/branding/promoters/victoria-sterling-portrait.webp",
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
   proposedPromoterName:'Marcus "Mad Dog" Kane',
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

type PromoterCharacter={
 id:string;
 name:string;
 role:string;
 voice:string;
 philosophy:string;
 opinions:readonly string[];
};

const characterDetails:Record<string,Pick<PromoterCharacter,"voice"|"philosophy"|"opinions">>={
 "promotion-001":{voice:"Commanding showman",philosophy:"Big entrances, bigger stakes, and WWE as the standard.",
  opinions:["I want the whole building on its feet before the bell even rings. That is the WWE standard.",
   "I see a headline. I want a spectacle people bring up twenty years later."]},
 "promotion-002":{voice:"Passionate and numbers-minded",philosophy:"Let the wrestling and the audience numbers make the case.",
  opinions:["I love the competition. Give me the numbers and the bell-to-bell wrestling, and we can have a real debate.",
   "I could talk about the numbers all day, but the wrestling has to make people want to watch again."]},
 "promotion-003":{voice:"Measured and respectful",philosophy:"Protect the honour and traditions of strong style.",
  opinions:["I respect the effort. I judge our work by the dignity wrestlers bring to the ring.",
   "I want our wrestling to earn respect one match at a time. There is no shortcut."]},
 "promotion-004":{voice:"Demanding talent builder",philosophy:"Put developing wrestlers under the lights and let them learn to command a crowd.",
  opinions:["I want the next generation learning how to take over a room. That is what I look for at NXT.",
   "I like a big moment, but I want to see who can take the pressure when the spotlight comes their way."]},
 "promotion-005":{voice:"Imaginative and unpredictable",philosophy:"Make room for the odd pairing and the unexpected wrestling story.",
  opinions:["I'd rather see one strange idea catch fire than another card I can predict from the poster.",
   "I want a card that surprises me twice. The second surprise is where I start paying attention."]},
 "promotion-006":{voice:"Proud keeper of lucha tradition",philosophy:"Masks, family tradition and the rhythm of lucha libre.",
  opinions:["I take pride in what a mask means to the audience. A headline cannot buy that.",
   "I want the next generation to carry lucha forward and remember who filled those seats before them."]},
 "promotion-007":{voice:"Enthusiastic advocate for pure wrestling",philosophy:"Make technical wrestling the main attraction.",
  opinions:["I want the kind of wrestling where escaping a hold gets the biggest reaction in the room.",
   "I like a match that rewards the people who never took their eyes off the mat. That is what I want for ROH."]},
 "promotion-008":{voice:"Composed and ambitious",philosophy:"Build a bigger stage for STARDOM without losing its fiercest competition.",
  opinions:["I see room to aim higher. I want our wrestling to earn every inch of a bigger stage.",
   "I admire composure when the pressure rises. That is the quality I want people to associate with STARDOM."]},
 "promotion-010":{voice:"Blunt independent pride",philosophy:"Win the room with wrestling the independent audience will stand behind.",
  opinions:["I care about whether the people in the room come back next time. The size of the office doesn't impress me.",
   "I will take a crowd on its feet at an independent show over a glossy promise any day."]},
 "promotion-011":{voice:"Old-school and blunt",philosophy:"Keep the card credible and make the main event worth its place.",
  opinions:["I care whether the first lock-up feels like it matters. The posters can wait.",
   "I want the crowd leaning in before anybody leaves their feet. Give me that and we can talk."]},
 "promotion-012":{voice:"Polished and calculating",philosophy:"Spot talent early and make the company the stage they want to earn.",
  opinions:["I notice the wrestler who makes the crowd forget who's on the marquee. Our industry should pay closer attention.",
   "I have a soft spot for wrestlers who make more of their minutes than the people given twice as many."]},
 "promotion-013":{voice:"Bombastic, contradictory and quick with a grudge",philosophy:"Pick a public fight, make an absurd boast, and insist both were part of the plan.",
  opinions:["I could sell out a cage match against my own reflection. I would, too, if that coward ever signed a poster.",
   "I never hold a grudge. I keep a list, alphabetically, for entirely different reasons.",
   "I hate publicity. Put that on the biggest banner in the building."]},
};
const approvedAliases:Readonly<Record<string,string>>={
 "promotion-010":"Revolution Pro","promotion-011":"Frontier Wrestling",
 "promotion-012":"Atlas Wrestling","promotion-013":"Titan Combat",
};

/** Match stable slot and exact brand. Authority comes from the caller's control lookup. */
export function approvedPromoterCharacter(promotionId:string,promotionName:string,
 managementMode:string,humanControlled:boolean):PromoterCharacter|undefined{
 if(humanControlled||managementMode!=="AI")return;
 const proposal=CANONICAL_PROMOTION_PROPOSALS.find(p=>p.promotionId===promotionId);
 const details=characterDetails[promotionId];
 if(!proposal||!details)return;
 const alias=approvedAliases[promotionId]===promotionName;
 if(!alias&&(proposal.canonicalName!==promotionName||promotionId==="promotion-010"))return;
 const {promoter}=proposal;
 const portrait=promotionId==="promotion-010"?"andy-quildan-portrait.webp":
  promoter.requiredPortraitFile.split("/").at(-1)!;
 return {...details,id:portrait.replace("-portrait.webp",""),
  name:promotionId==="promotion-010"?"Andy Quildan":promoter.proposedPromoterName,
  role:promoter.proposedPromoterRole};
}

export interface PublicPromoterDossierInput{
 promotionId:string;
 promotionName:string;
 ownerName:string;
 managementMode:string;
 humanControlled?:boolean;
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

/** A public profile uses only the bounded Industry and character data. */
export function resolvePublicPromoterDossier(input:PublicPromoterDossierInput):PublicPromoterDossierView{
 const human=input.humanControlled??(input.isYours||input.managementMode==="HUMAN");
 const character=approvedPromoterCharacter(input.promotionId,input.promotionName,input.managementMode,human);
 const promoterName=character?.name??input.ownerName;
 const idKey=identityKeyFromLabel(input.publicIdentity);
 return {
  promotionId:input.promotionId,
  promotionName:input.promotionName,
  promoterName,
  promoterRole:human?(input.isYours?"Human Manager & Promoter (You)":"Human Manager & Promoter"):
   character?.role??"Creative Leadership & Promoter",
  legalOwnershipNote:human?"Creative leadership and management held by the active player.":
   "This profile describes the promotion’s on-screen leadership.",
  monogram:initials(promoterName),
  voiceStyle:human?"Human-authored public statements":character?.voice??
   (idKey?promoterVoice(idKey,stableHash(input.promotionId)):"Measured public commentator"),
  creativeApproach:character?.philosophy??input.publicIdentity??(human?"Player-directed booking":"Independent house style"),
  managementLabel:human?(input.isYours?"Your promotion":"Human rival"):"AI promotion",
  tier:input.tier,rank:input.rank,mediaReach:input.mediaReach,
  homeMarket:input.homeMarket??"Base unpublished",
  recentAverageCrowd:input.recentAverageCrowd,recentShowCount:input.recentShowCount,
  portraitAssetPath:character?"/branding/promoters/"+character.id+"-portrait.webp":null
 };
}
