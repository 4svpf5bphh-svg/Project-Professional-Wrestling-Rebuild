/** Bounded, private lab provenance. Never store raw rejected drafts. */
export const TERRA_EDIT_REASONS=["QUOTE_NORMALIZED","UNSCRIPTED_DIALOGUE",
 "INTERNAL_LABEL","REPEATED_SENTENCE","FACTUAL_CONTRADICTION",
 "MISSING_OR_INVALID_TEXT","HISTORICAL_ASIDE"] as const;
export const TERRA_QUALITY_WARNINGS=["STOCK_PROSE","UNDERWRITTEN_MATCH"] as const;
export type TerraEditReason=typeof TERRA_EDIT_REASONS[number];
export type TerraQualityWarning=typeof TERRA_QUALITY_WARNINGS[number];
export type TerraSlotOrigin={slotId:string;source:"OPENAI"|"CLEANED"|"PPW_FALLBACK";
 reasons:TerraEditReason[]};
export type TerraEditorialDiagnostics={
 version:1;slots:TerraSlotOrigin[];bookendsRepaired:boolean;
 warnings:TerraQualityWarning[];
 fields?:string;details?:string;
};
export function isAssistedTerra(d?:TerraEditorialDiagnostics|null):boolean{
 return !!d&&(d.bookendsRepaired||!!d.fields&&/[BDFIMPRSbdfimprs]/.test(d.fields)||d.slots.some(s=>s.source==="PPW_FALLBACK"||
  s.reasons.includes("UNSCRIPTED_DIALOGUE")));
}
export function validateTerraDiagnostics(value:unknown,slotIds:readonly string[]):
 TerraEditorialDiagnostics{
 if(!value||typeof value!=="object"||Array.isArray(value))
  throw new Error("Invalid Terra editorial metadata");
 const v=value as Record<string,unknown>;
 if(Object.keys(v).some(k=>!["version","slots","bookendsRepaired","warnings","fields","details"].includes(k))||
  v.details!==undefined&&!validRecapDetails(v.details,v.fields)||
  v.fields!==undefined&&!validRingsideFieldEvidence(v.fields,slotIds.length)||
  v.version!==1||typeof v.bookendsRepaired!=="boolean"||
  !Array.isArray(v.slots)||v.slots.length!==slotIds.length||v.slots.length>30||
  !Array.isArray(v.warnings)||v.warnings.length>2||
  new Set(v.warnings).size!==v.warnings.length||
  !v.warnings.every(x=>(TERRA_QUALITY_WARNINGS as readonly unknown[]).includes(x)))
  throw new Error("Invalid Terra editorial metadata");
 const slots=v.slots.map((raw:unknown,i:number)=>{
  if(!raw||typeof raw!=="object"||Array.isArray(raw))
   throw new Error("Invalid Terra slot provenance");
  const s=raw as Record<string,unknown>;
  if(Object.keys(s).some(k=>!["slotId","source","reasons"].includes(k))||
   s.slotId!==slotIds[i]||!["OPENAI","CLEANED","PPW_FALLBACK"].includes(String(s.source))||
   !Array.isArray(s.reasons)||s.reasons.length>7||
   new Set(s.reasons).size!==s.reasons.length||
   !s.reasons.every(x=>(TERRA_EDIT_REASONS as readonly unknown[]).includes(x))||
   (s.source==="OPENAI"&&s.reasons.length!==0)||
   (s.source!=="OPENAI"&&s.reasons.length===0))
   throw new Error("Invalid Terra slot provenance");
  return {slotId:s.slotId as string,source:s.source as TerraSlotOrigin["source"],
   reasons:s.reasons as TerraEditReason[]};
 });
 return {version:1,slots,bookendsRepaired:v.bookendsRepaired,
  warnings:v.warnings as TerraQualityWarning[],...(typeof v.details==="string"?{details:v.details}:{}),...(typeof v.fields==="string"?{fields:v.fields}:{})};
}

// Three bookends, then headline/recap pairs in certified card order. Uppercase
// rule codes use engine copy. Lowercase rule codes retain cleaned prose.
export const ringsideFieldRules={
 A:"ACCEPTED",C:"TYPOGRAPHY_OR_QUOTE",B:"BOOKING_OR_CAST",D:"UNSCRIPTED_DIALOGUE",
 F:"MATCH_FINISH",I:"INTERNAL_LABEL",M:"MATERIAL_CLAIM",P:"PRIVATE_OR_UNSAFE",
 R:"REPLAY_OR_ACTION",S:"MISSING_OR_INVALID_TEXT"
} as const;
export type RingsideFieldCode=keyof typeof ringsideFieldRules;
export function validRingsideFieldEvidence(value:unknown,slots?:number):value is string{
 return typeof value==="string"&&value.length>=5&&value.length<=63&&value.length%2===1&&
  (slots===undefined||value.length===3+2*slots)&&/^[ACBDFIMPRSbdfimprs]+$/.test(value);
}
export function ringsideFieldCounts(fields:string){
 return {accepted:[...fields].filter(code=>code==="A").length,
  cleaned:[...fields].filter(code=>code==="C"||code===code.toLowerCase()).length,
  fallback:[...fields].filter(code=>code!=="A"&&code!=="C"&&code===code.toUpperCase()).length};
}

// One character per recap, bounded by the existing 30-slot report limit.
// The field mask records who wrote it. These identify the first failed check.
export const recapRules={
 A:"unchanged",C:"presentation",W:"winner",T:"title holder",V:"fall participant",
 F:"method",K:"replay count or action",O:"move owner",E:"replay order",D:"decisive move",
 I:"medical",X:"interference or weapon",P:"privacy",Q:"quotation",B:"cast or booking",
 L:"missing ending",S:"insufficient text",M:"other material claim"
} as const;
export type RecapRule=keyof typeof recapRules;
export function validRecapDetails(details:unknown,fields:unknown):details is string{
 return typeof details==="string"&&validRingsideFieldEvidence(fields)&&details.length===(fields.length-3)/2&&
  [...details].every(key=>Object.hasOwn(recapRules,key));
}
export function recapProvenance(fields:string,details?:string){
 if(!validRingsideFieldEvidence(fields))return [];
 return Array.from({length:(fields.length-3)/2},(_,index)=>{
  const code=fields[4+index*2]!;
  return {card:index+1,source:code==="A"?"model":code==="C"||code===code.toLowerCase()?"edited":"engine",
   reason:validRecapDetails(details,fields)?recapRules[details[index] as RecapRule]:ringsideFieldRules[code.toUpperCase() as RingsideFieldCode]};
 });
}
