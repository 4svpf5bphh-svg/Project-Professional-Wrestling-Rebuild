/** A bounded, zero-provider-call editorial desk for paid Ringside articles.
 * Every returned passage must pass the existing hard factual validator.
 */
import type {CompletedShowView,ShowResultEntry} from "../db/show-results-view.js";
import {buildVerifiedRingsideFallback,creativeRingsideFieldValidator,RingsideSlotValidationError,
 removeVerbatimRecapEchoes,scrubRingsidePrivateMetadata,validateRingsideCopy,
 ringsideReaderQualityIssue,withOccasionalWrestlingHistory,verifiedRingsideDialogue,type RingsideCopy}
 from "./ringside-editorial.js";
import {ringsideProseQualityFailure} from "./ringside-prose-quality.js";
import type {RecapRule,RingsideFieldCode,TerraEditorialDiagnostics,TerraEditReason} from "./terra-editorial-diagnostics.js";
const textOk=(value:unknown,max:number):value is string=>
 typeof value==="string"&&value.trim().length>0&&value.length<=max&&!/[<>\x00-\x08]/.test(value);
const quoteKey=(line:string)=>line.normalize("NFKC").toLowerCase()
 .replace(/[’‘ʼ]/g,"'").replace(/[–—]/g,"-")
 .replace(/[^\p{L}\p{N}']+/gu," ").trim();
const quotePattern=/[“"]([^”"\r\n]{1,500})[”"]|(?<![\p{L}\p{N}])‘((?:[^‘’\r\n]|’(?=[\p{L}\p{N}])){1,500})’(?![\p{L}\p{N}])|(?<![\p{L}\p{N}])'((?:[^'\r\n]|'(?=[\p{L}\p{N}])){1,500})'(?![\p{L}\p{N}])/gu;
const escaped=(s:string)=>s.replace(/[/\\^$*+?.()|[\]{}]/g,"\\$&");
const alias=(name:string)=>[...new Set([name,name.split(/\s+/).at(-1)??name])].filter(x=>x.length>=2);
const speech="(?:said|says|shouted|declared|announced|replied|warned|demanded|promised|asked|told|added|claimed|snarled|yelled)";
function nearbySpeakers(text:string,at:number,length:number,names:string[]):string[]{
 const before=text.slice(Math.max(0,at-90),at);
 const after=text.slice(at+length,at+length+70);
 const leading=names.filter(name=>alias(name).some(a=>
  new RegExp("(?:^|[^\\p{L}\\p{N}])"+escaped(a)+"\\s+"+speech+"\\b[^.!?]{0,45}$","iu").test(before)));
 if(leading.length)return leading;
 // A full stop ends attribution. Do not mistake the next speaker's
 // sentence for the owner of the preceding, correctly authored quotation.
 return names.filter(name=>alias(name).some(a=>{
  const n=escaped(a);
  return new RegExp("^\\s*[,—-]?\\s*(?:"+speech+"\\s+"+n+"|"+n+"\\s+"+speech+")\\b","iu").test(after);
 }));
}
/** Restore the exact author-written line only when its words and speaker
 * agree. Unknown or ambiguous direct speech is not laundered as fact. */
export function restoreTerraAuthoredDialogue(text:string,entry:ShowResultEntry,creative=false):
 {text:string;changed:boolean;unsupported:boolean}{
 if(entry.type!=="SEGMENT"&&!creative)return {text,changed:false,unsupported:false};
 const lines=verifiedRingsideDialogue(entry);
 const visible=[...new Set([...(entry.matchContext?.sides.flat()??[]),...(entry.segmentContext?.actorNames??[]),
  ...(entry.segmentContext?.targetPresence==="ON_SCREEN"?entry.segmentContext.targetNames:[])])];
 const names=[...new Set([...visible,...(entry.segmentContext?.targetNames??[])])];
 let unsupported=false;
 const next=text.replace(quotePattern,(whole:string,double:string|undefined,
  curly:string|undefined,single:string|undefined,at:number)=>{
  const quoted=double??curly??single??"";
  const key=quoteKey(quoted);
  const exact=lines.filter(a=>key&&quoteKey(a.line)===key);
  const excerpts=key.split(" ").length>=4?lines.filter(a=>a.line.includes(quoted.trim())):[];
  const matching=exact.length?exact:excerpts;
  const speakers=nearbySpeakers(text,at,whole.length,names);
  const eligible=matching.filter(a=>speakers.length===1?speakers[0]===a.speaker:
   speakers.length===0&&visible.length===1&&visible[0]===a.speaker);
  const unique=[...new Set(eligible.map(a=>exact.length?a.line:quoted.trim()))];
  if(unique.length===1)return "“"+unique[0]+"”";
  const before=text.slice(Math.max(0,at-80),at).split(/[.!?]/).at(-1)??"";
  const after=text.slice(at+whole.length,at+whole.length+55);
  const attributed=speakers.length>0||new RegExp(speech+"\\b[^.!?]{0,38}$","i").test(before)||
   new RegExp("^\\s*[,—-]?\\s*(?:he |she |they |the wrestler |the interviewer )?"+speech+"\\b","i").test(after);
  if(!creative||attributed)unsupported=true;
  return whole;
 });
 return {text:next,changed:next!==text,unsupported};
}
/** Mask whole quotations before splitting; punctuation within fabricated
 * speech cannot leave half of the invented claim in the final recap. */
function dialogueSentences(text:string):string[]{
 const saved:string[]=[];
 const masked=text.replace(quotePattern,whole=>"\x00"+(saved.push(whole)-1)+"\x00");
 return masked.split(/(?<!\bMr\.)(?<=[.!?])\s+|\n+/).map(part=>
  part.replace(/\x00(\d+)\x00/g,(_whole,i:string)=>saved[Number(i)]??"").trim()).filter(Boolean);
}
const wordCount=(s:string)=>s.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu)?.length??0;
function repairDialoguePassage(text:string,entry:ShowResultEntry):string|null{
 const kept=dialogueSentences(text).flatMap(sentence=>{
  const result=restoreTerraAuthoredDialogue(sentence,entry);
  return result.unsupported?[]:[result.text];
 });
 const body=kept.join(" ");
 if(wordCount(body)<20||wordCount(body)<wordCount(text.replace(quotePattern," "))*0.5)
  return null;
 const authored=verifiedRingsideDialogue(entry).filter(a=>!body.includes(a.line))
  .map(a=>a.speaker+" said: “"+a.line+"”");
 const restored=body+(authored.length?" "+authored.join(" "):"");
 if(!textOk(restored,1800))return null;
 const result=restoreTerraAuthoredDialogue(restored,entry);
 return result.unsupported?null:result.text;
}
const sameSlot=(a:RingsideCopy["slots"][number],b:RingsideCopy["slots"][number])=>
 a.headline===b.headline&&a.recap===b.recap;
const reasonFor=(reason:string):TerraEditReason=>
 /quotation/.test(reason)?"UNSCRIPTED_DIALOGUE":
 /repeated/.test(reason)?"REPEATED_SENTENCE":
 /metadata|terminology|numerical score/.test(reason)?"INTERNAL_LABEL":
 /shape|slot facts/.test(reason)?"MISSING_OR_INVALID_TEXT":"FACTUAL_CONTRADICTION";

function creativeRule(error:unknown):RingsideFieldCode{
 const message=error instanceof Error?error.message:"";
 if(/quotation|dialogue/.test(message))return "D";
 if(/metadata|terminology|numerical score/.test(message))return "I";
 if(/private|unpublished|unsafe/.test(message))return "P";
 if(/winner|finish|fall|submission|winning condition|three.count|title holder|championship/.test(message))return "F";
 if(/replay|move|weapon|mechanics/.test(message))return "R";
 if(/angle|cast|booking|partnership|off.screen/.test(message))return "B";
 return "M";
}
// Only remove stand-alone display annotations. Never edit speech or splice
// a subject from one claim onto the finish from another.
function presentation(text:string){
 if(/["“”]/.test(text))return text;
 return text
  .replace(/^(?:(?:week|slot|card(?: segment)?)\s*[_#-]?\s*\d{1,3}\s*[,·:—-]\s*)+/i,"")
  .replace(/\s*[(\[]\s*(?:(?:crowd (?:score|meter)|reaction score|rating)\s*[:=]?\s*)?(?:\d+(?:\.\d+)?\s*\/\s*100|[0-5](?:\.\d+)?\s*stars?)\s*[)\]]/gi,"")
  .replace(/[,;—]\s*(?:(?:crowd (?:score|meter)|reaction score|rating)\s*[:=]?\s*\d+(?:\.\d+)?(?:\/100)?|[0-5](?:\.\d+)?\s*stars?)(?=[.!?]?$)/i,"")
  .replace(/\b[0-5](?:\.\d{1,2})?[-\u2010-\u2015 ]star\s+(?=(?:match|bout|contest|performance|classic)\b)/gi,"")
  .replace(/\b(?:certified|recorded|protected) finish\b/gi,"finish")
  .replace(/\bprotected victory\b/gi,"victory")
  .trim();
}
function detailRule(error:unknown):RecapRule{
 const m=error instanceof Error?error.message:"";
 if(/winner|shoulders/.test(m))return "W";
 if(/title|championship/.test(m))return "T";
 if(/fall victim|team fall/.test(m))return "V";
 if(/decisive move/.test(m))return "D";
 if(/unowned|owner|wrong wrestler/.test(m))return "O";
 if(/reordered/.test(m))return "E";
 if(/interference|weapon|object/.test(m))return "X";
 if(/medical|injury/.test(m))return "I";
 if(/replay|spot|mechanics/.test(m))return "K";
 const code=creativeRule(error);
 return code==="D"?"Q":code==="I"?"C":code==="P"||code==="B"||code==="F"?code:"M";
}
// An ending is an actual decision, not an early attempt or a prediction.
function hasDecision(entry:ShowResultEntry,body:string){
 const text=body.replace(/\b(?:pinfall|submission|cover|retrieval) (?:attempt|try|threat)\b/gi,"")
  .replace(/\b(?:attempted|tried|teased|went for|threatened) (?:a |the )?(?:pinfall|submission|cover|retrieval)\b/gi,"")
  .replace(/\b(?:nearly|almost|never|did not|didn['’]t|could not|failed to) [^.!?;]{1,50}/gi,"");
 switch(entry.outcome){
  case "CLEAN_PIN":case "FLASH_PIN":return /\b(?:pinfall(?! attempt)|pinned|took the pin|pin gave [^.!?]{1,40} the win|three[- ]count|counted three|(?:cover|held|down|shoulders)[^.!?]{0,45}\bthree|win with a later cover)\b/i.test(text);
  case "SUBMISSION":return /\b(?:tapped(?: out)?|forced (?:a |the )?tap|submitted|by submission|submission victory)\b/i.test(text);
  case "RETRIEVAL":return /\b(?:retrieved|unhooked|(?:pulled|brought|took) down (?:the |his |her )?(?:championship|belt|title|prize|briefcase)|retrieval|unclipped)\b/i.test(text);
  case "DISQUALIFICATION":return /\b(?:disqualifi(?:ed|cation)|dq)\b/i.test(text);
  case "COUNT_OUT":return /\bcount(?:ed)?[- ]?out\b/i.test(text);
  default:return /\b(?:won|wins|victory|decision|draw|time limit|stoppage|stopped|no contest|surrendered|quit|eliminated|closed the casket|through the table|first blood|ten count)\b/i.test(text);
 }
}
function decisionLine(entry:ShowResultEntry){
 const side=entry.matchContext?.winnerNames.join(" and ");
 if(!side)return entry.summary;
 switch(entry.outcome){
  case "CLEAN_PIN":return side+" won by clean pinfall.";
  case "FLASH_PIN":return side+" won by flash pin.";
  case "SUBMISSION":return side+" won by submission.";
  case "DISQUALIFICATION":return side+" won by disqualification.";
  case "RETRIEVAL":return side+" climbed the ladder and retrieved the prize.";
  default:return entry.summary;
 }
}
function finalizeCreativeRingside(input:RingsideCopy,show:CompletedShowView,fallback:RingsideCopy){
 const validate=creativeRingsideFieldValidator(show);
 const clean=(value:unknown)=>typeof value==="string"?value.trim().replace(/[\ud800-\udfff]/gu,"�").replace(/\r\n?/g,"\n").replace(/[\u00a0\u202f]/g," "):"";
 const working={showHeadline:clean(input.showHeadline),opening:clean(input.opening),closing:clean(input.closing),
  slots:input.slots.map(s=>({slotId:s.slotId,headline:clean(s.headline),recap:clean(s.recap)}))};
 // Strip the prefix before the general scrubber can turn "Week 5, Card 3"
 // into a pair of stray nouns. Preserve the existing metadata pass as well.
 const presented={showHeadline:presentation(working.showHeadline),opening:presentation(working.opening),
  closing:presentation(working.closing),slots:working.slots.map(slot=>({...slot,
   headline:presentation(slot.headline),recap:presentation(slot.recap)}))};
 const scrubbed=scrubRingsidePrivateMetadata(presented,show)??presented;
 let details="";
 const inspect=(field:Parameters<typeof validate>[0],raw:unknown,normalized:string,certified:string,max:number)=>{
  const entry=typeof field==="string"?undefined:show.entries[field.slotIndex];
  const safe=(value:string)=>textOk(value,max)&&!/[\x0b\x0c\x0e-\x1f\x7f\ud800-\udfff\u202a-\u202e\u2066-\u2069]/u.test(value);
  const recap=typeof field!=="string"&&field.field==="recap";
  const match=recap&&entry?.type==="MATCH"?entry:null;
  const check=(value:string):{text:string;code:RingsideFieldCode;detail?:RecapRule}=>{
   if(!safe(value))
    return {text:"",code:"S" as const};
   const quoted=entry?restoreTerraAuthoredDialogue(value,entry,true):{text:value,unsupported:false};
   if(quoted.unsupported)return {text:"",code:"D" as const};
   if(!safe(quoted.text))return {text:"",code:"S" as const};
   try{validate(field,quoted.text);return {text:quoted.text,code:"A" as const};}
   catch(error){return {text:"",code:creativeRule(error),detail:detailRule(error)};}
  };
  const whole=check(normalized);
  const missing=!!match&&!!whole.text&&!hasDecision(match,whole.text);
  const short=recap&&wordCount(normalized)<(match?12:8);
  if(recap)details+=whole.detail??(short?"S":missing?"L":whole.code==="D"?"Q":whole.code==="S"?"S":whole.text===raw?"A":"C");
  if(whole.text&&!short&&!missing)return {text:whole.text,code:whole.text===raw?"A":normalized!==clean(raw)?"i":"C"};
  const code=short&&whole.text?"S":missing?"F":whole.code;
  // Keep complete sentences in order. For a bad material claim retain
  // only a substantial standalone lead, never pronouns following a cut.
  if(!short&&max>=650&&code!=="S"){
   const factual=code==="F"||code==="R"||code==="M"||code==="B";
   let body=whole.text;
   if(!body){
    const kept:string[]=[];
    for(const paragraph of normalized.split(/\n\s*\n/)){
     const reviewed=check(paragraph.trim());
     if(reviewed.text){kept.push(reviewed.text);continue;}
     const sentences:string[]=[];
     let stop=false;
     for(const sentence of dialogueSentences(paragraph)){
      const checked=check(sentence);
      if(checked.text)sentences.push(checked.text);
      else if(checked.code!=="I"){stop=true;break;}
     }
     if(sentences.length)kept.push(sentences.join(" "));
     if(stop)break;
    }
    body=kept.join("\n\n");
   }
   const enough=wordCount(body)>=(factual&&!missing?40:recap?match?12:8:5)&&
    (!factual||wordCount(body)>=wordCount(normalized)*.5);
   if(enough&&!/^(?:therefore|instead|that was why|because of that)\b/i.test(body)){
    if(match&&!hasDecision(match,body))body+=" "+decisionLine(match);
    const joined=check(body);
    if(joined.text)return {text:joined.text,code:code.toLowerCase()};
   }
  }
  return {text:certified.replaceAll("<","‹").replaceAll(">","›")
   .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,"").slice(0,max).replace(/[\ud800-\udfff]/gu,"�")||"See the certified results.",
   code};
 };
 const headline=inspect("showHeadline",input.showHeadline,scrubbed.showHeadline,fallback.showHeadline,140);
 const opening=inspect("opening",input.opening,scrubbed.opening,fallback.opening,900);
 const closing=inspect("closing",input.closing,scrubbed.closing,fallback.closing,650);
 let fields=headline.code+opening.code+closing.code;
 const origins:TerraEditorialDiagnostics["slots"]=[];
 const slots=scrubbed.slots.map((slot,slotIndex)=>{
  const original=input.slots[slotIndex]!,record=fallback.slots[slotIndex]!;
  const h=inspect({slotIndex,field:"headline"},original.headline,slot.headline,record.headline,150);
  const r=inspect({slotIndex,field:"recap"},original.recap,slot.recap,record.recap,1800);
  fields+=h.code+r.code;
  const codes=[h.code,r.code].filter(code=>code!=="A");
  const reasons=[...new Set(codes.map((code):TerraEditReason=>{
   switch(code.toUpperCase()){
    case "C":return "QUOTE_NORMALIZED";
    case "D":return "UNSCRIPTED_DIALOGUE";
    case "I":return "INTERNAL_LABEL";
    case "S":return "MISSING_OR_INVALID_TEXT";
    default:return "FACTUAL_CONTRADICTION";
   }
  }))];
  const replaced=codes.length===2&&codes.every(code=>code!=="C"&&code===code.toUpperCase());
  origins.push({slotId:slot.slotId,source:replaced?"PPW_FALLBACK":codes.length?"CLEANED":"OPENAI",reasons});
  return {slotId:slot.slotId,headline:h.text,recap:r.text};
 });
 const review={showHeadline:headline.text,opening:opening.text,closing:closing.text,slots};
 const diagnostics:TerraEditorialDiagnostics={version:1,slots:origins,fields,details,
  bookendsRepaired:[headline,opening,closing].some(x=>x.code!=="A"),warnings:[]};
 if(ringsideProseQualityFailure(review))diagnostics.warnings.push("STOCK_PROSE");
 if(ringsideReaderQualityIssue(review,show))diagnostics.warnings.push("UNDERWRITTEN_MATCH");
 return {review,diagnostics};
}

export function finalizeTerraEditorial(input:RingsideCopy,show:CompletedShowView,creative=false):
 {review:RingsideCopy;diagnostics:TerraEditorialDiagnostics}{
 if(!input||!Array.isArray(input.slots)||input.slots.length!==show.entries.length||
  input.slots.some((s,i)=>s?.slotId!==show.entries[i]?.slotId))
  throw new Error("Untrusted ringside review shape or card order");
 const fallback=buildVerifiedRingsideFallback(show);
 if(creative)return finalizeCreativeRingside(input,show,fallback);
 const diagnostics:TerraEditorialDiagnostics={version:1,
  slots:show.entries.map(e=>({slotId:e.slotId,source:"OPENAI",reasons:[]})),
  bookendsRepaired:false,warnings:[]};
 const maxFallback=show.entries.length>1?Math.max(1,Math.min(2,Math.floor(show.entries.length/3))):0;
 const working:RingsideCopy={...input,slots:input.slots.map(s=>({...s}))};
 function mark(i:number,reason:TerraEditReason,replaced=false){
  const s=diagnostics.slots[i]!;
  if(!s.reasons.includes(reason))s.reasons.push(reason);
  if(replaced)s.source="PPW_FALLBACK";
  else if(s.source==="OPENAI")s.source="CLEANED";
 }
 function replaceSlot(i:number,reason:TerraEditReason){
  const origin=diagnostics.slots[i];
  if(!origin||origin.source==="PPW_FALLBACK"||
   diagnostics.slots.filter(s=>s.source==="PPW_FALLBACK").length>=maxFallback)
   throw new Error("Terra exceeded the bounded factual repair allowance at card "+(i+1)+
    " ("+reason.toLowerCase().replaceAll("_"," ")+")");
  working.slots[i]={...fallback.slots[i]!};mark(i,reason,true);
 }
 let bookendsReplaced=false;
 function replaceBookends(){
  if(bookendsReplaced)throw new Error("Terra could not validate the show introduction or close");
  working.showHeadline=fallback.showHeadline;
  working.opening=fallback.opening;working.closing=fallback.closing;
  diagnostics.bookendsRepaired=true;bookendsReplaced=true;
 }
 if(!textOk(working.showHeadline,140)||!textOk(working.opening,900)||
  !textOk(working.closing,650))replaceBookends();
 for(const [i,s] of working.slots.entries()){
  if(!textOk(s.headline,150)||!textOk(s.recap,1800)){
   replaceSlot(i,"MISSING_OR_INVALID_TEXT");continue;
  }
  const headline=restoreTerraAuthoredDialogue(s.headline,show.entries[i]!);
  const recap=restoreTerraAuthoredDialogue(s.recap,show.entries[i]!);
  if(headline.unsupported||recap.unsupported){
   const repaired=recap.unsupported?repairDialoguePassage(s.recap,show.entries[i]!):recap.text;
   if(!repaired){replaceSlot(i,"UNSCRIPTED_DIALOGUE");continue;}
   s.headline=headline.unsupported?fallback.slots[i]!.headline:headline.text;
   s.recap=repaired;mark(i,"UNSCRIPTED_DIALOGUE");
  }else if(headline.changed||recap.changed){
   s.headline=headline.text;s.recap=recap.text;mark(i,"QUOTE_NORMALIZED");
  }
  // Polish narrow mechanical echoes in otherwise valid copy, never change
  // the winner or how the fall was awarded. Revalidate below.
  if(show.entries[i]?.type==="MATCH"){
   const polished=s.recap.replace(/\b(?:a|the) separate (?:legal )?cover\b/gi,"a cover")
    .replace(/\bsecured a legal cover\b/gi,"made the cover");
   if(polished!==s.recap){s.recap=polished;mark(i,"INTERNAL_LABEL");}
  }
  const deduped=removeVerbatimRecapEchoes(s.recap);
  if(deduped!==s.recap){s.recap=deduped;mark(i,"REPEATED_SENTENCE");}
 }
 const scrubbed=scrubRingsidePrivateMetadata(working,show);
 if(scrubbed){
  if(scrubbed.showHeadline!==working.showHeadline||scrubbed.opening!==working.opening||
   scrubbed.closing!==working.closing)diagnostics.bookendsRepaired=true;
  working.showHeadline=scrubbed.showHeadline;working.opening=scrubbed.opening;
  working.closing=scrubbed.closing;
  scrubbed.slots.forEach((s,i)=>{
   if(!sameSlot(s,working.slots[i]!)){working.slots[i]=s;mark(i,"INTERNAL_LABEL");}
  });
 }
 // Keep every hard fact gate; subjective style/length warnings do not
 // trigger another billable request. The Groq pipeline retains its own rules.
 const check=(copy:RingsideCopy,view=show)=>
  validateRingsideCopy(copy,view,{styleWarningOnly:true,certifiedActionOnly:true});
 let verified:RingsideCopy|null=null;
 for(let pass=0;pass<=maxFallback+2;pass++){
  try{verified=check(working);break;}
  catch(error){
   if(error instanceof RingsideSlotValidationError){
    replaceSlot(error.slotIndex,reasonFor(error.message));continue;
   }
   const reason=error instanceof Error?error.message:"Editorial facts did not validate";
   if(/show-level finish count/.test(reason)){replaceBookends();continue;}
   let found=-1;
   for(let i=0;i<working.slots.length;i++){
    if(diagnostics.slots[i]!.source==="PPW_FALLBACK")continue;
    try{check({...fallback,slots:[working.slots[i]!]},
      {...show,entries:[show.entries[i]!]});}
    catch{found=i;break;}
   }
   if(found>=0){replaceSlot(found,reasonFor(reason));continue;}
   if(!bookendsReplaced){replaceBookends();continue;}
   throw error;
  }
 }
 if(!verified)throw new Error("Terra could not validate the complete repaired article");
 if(ringsideProseQualityFailure(verified))diagnostics.warnings.push("STOCK_PROSE");
 if(ringsideReaderQualityIssue(verified,show))diagnostics.warnings.push("UNDERWRITTEN_MATCH");
 const final=withOccasionalWrestlingHistory(verified,show);
 final.slots.forEach((slot,i)=>{
  if(!sameSlot(slot,verified!.slots[i]!))mark(i,"HISTORICAL_ASIDE");
 });
 for(const [i,s] of final.slots.entries()){
  if(restoreTerraAuthoredDialogue(s.headline,show.entries[i]!).unsupported||
   restoreTerraAuthoredDialogue(s.recap,show.entries[i]!).unsupported)
   throw new Error("Terra could not verify quoted speech at card "+(i+1));
 }
 return {review:check(final),diagnostics};
}
