/** Wrestler overness is the live crowd's connection, NOT fame or recent
 * form. Only actually completed on-screen matches/angles award progress.
 * A wrestler talked about in a promo cannot take credit for appearing.
 *
 * Multiple spots cannot stack overness credit. Gimmick reception keeps its
 * existing, separate show-level calculation.
 */
import type {AudienceResponse,PerformerReaction} from "./audience-reaction.js";

export interface CertifiedOvernessMatch{
 slotId:string;personIds:readonly string[];
 crowdResponse:number;ratingStars:number;winnerIds?:readonly string[];
 supportedUnderdogIds?:readonly string[];
 audienceReaction?:AudienceResponse;
}
export interface CertifiedOvernessAngle{
 slotId:string;actorIds:readonly string[];targetIds:readonly string[];
 targetPresence?:"MENTIONED"|"ON_SCREEN";
 crowdResponse:number;ratingStars:number;
 audienceReaction?:AudienceResponse;
}
export interface EarnedOvernessChange{
 personId:string;overnessDelta:number;gimmickDelta:number;
 standout:number;staleCooling:number;
 following?:Partial<Record<"MATCH"|"SEGMENT",{support:number;resistance:number}>>;
}
const clamp=(v:number,low:number,high:number)=>Math.max(low,Math.min(high,v));
const round2=(v:number)=>Math.round(v*100)/100;
const validScore=(v:number,high:number)=>Number.isFinite(v)&&v>=0&&v<=high;
const validIds=(ids:readonly string[],limit:number)=>Array.isArray(ids)&&
 ids.length>0&&ids.length<=limit&&ids.every(s=>typeof s==="string"&&!!s.trim()&&s.length<=200)&&
 new Set(ids).size===ids.length;
const connectionChange:Record<PerformerReaction,number>={
 RALLY:.8,HEEL_CHEERS:.55,PUSHBACK:-1.35,COOLING:-.65,CONNECTION:.4,
};
const followingChange:Record<PerformerReaction,number>={
 RALLY:1.2,HEEL_CHEERS:1.05,PUSHBACK:-1.2,COOLING:-1,CONNECTION:.85,
};
export function deriveCertifiedOvernessChanges(
 matches:readonly CertifiedOvernessMatch[],
 angles:readonly CertifiedOvernessAngle[],
):EarnedOvernessChange[]{
 if(matches.length+angles.length>100)throw new Error("Overness card exceeds bounded size");
 const seen=new Set<string>();
 const totals=new Map<string,{
  best:number;worst:number;standout:number;stale:number;bestCharacter:number;worstCharacter:number;
  following?:EarnedOvernessChange["following"];
 }>();
 const earn=(id:string,overness:number,gimmick:number,
  beat:CertifiedOvernessMatch|CertifiedOvernessAngle,exposure=1)=>{
  const s=totals.get(id)??{best:0,worst:0,standout:0,stale:0,bestCharacter:0,worstCharacter:0};
  const audience=beat.audienceReaction;
  const signal=audience?.performers?.find(p=>p.personId===id)?.kind;
  const adjustment=signal?connectionChange[signal]*exposure:0;
  if(signal){
   const context="personIds" in beat?"MATCH":"SEGMENT";
   const following=s.following??={};
   const band=following[context]??={support:0,resistance:0};
   const strength=followingChange[signal]*exposure;
   band.support=Math.max(band.support,strength);
   band.resistance=Math.min(band.resistance,strength);
  }
  s.best=Math.max(s.best,overness+adjustment);
  s.worst=Math.min(s.worst,overness+adjustment);
  s.bestCharacter=Math.max(s.bestCharacter,gimmick+adjustment*.45);
  s.worstCharacter=Math.min(s.worstCharacter,gimmick+adjustment*.45);
  if(audience&&(audience.reason==="FAMILIAR"||signal==="COOLING")){
   // A familiar pairing that still holds the audience's interest keeps its connection.
   const cooling=clamp(Math.max((83-beat.crowdResponse)/30,(63-audience.investment)/30),0,1);
   s.stale=Math.max(s.stale,cooling*exposure);
  }else if(exposure===1){
   // The rating, response and investment all have to support elite progress.
   // An authored win or a supporting role cannot qualify on its own.
   const crowdStrength=audience?(beat.crowdResponse-83)/14:(beat.crowdResponse-90)/10;
   const investmentStrength=audience?(audience.investment-55)/20:1;
   const connection=clamp(Math.min(crowdStrength,(beat.ratingStars-3.75)/1.25,
    investmentStrength),0,1);
   s.standout=Math.max(s.standout,connection);
  }
  totals.set(id,s);
 };
 for(const m of matches){
  if(!m.slotId||seen.has(m.slotId)||!validIds(m.personIds,30)||
   !validScore(m.crowdResponse,100)||!validScore(m.ratingStars,5)||
   (m.winnerIds!==undefined&&(!validIds(m.winnerIds,30)||
    m.winnerIds.some(x=>!m.personIds.includes(x))))||
   (m.supportedUnderdogIds!==undefined&&(!validIds(m.supportedUnderdogIds,30)||
    m.supportedUnderdogIds.some(x=>!m.personIds.includes(x)||m.winnerIds?.includes(x)))))
   throw new Error("Invalid certified overness match");
  seen.add(m.slotId);
  // Overness can rise in defeat. High-quality, crowd-connecting wrestling
  // matters more than the scripted result, and bad matches may cool an act.
  const contribution=clamp((m.crowdResponse-50)/30+
   (m.ratingStars-2.5)*0.25,-2,2.8);
  for(const id of m.personIds)
   earn(id,contribution+(m.winnerIds?.includes(id)?0.18:0)+
    (m.supportedUnderdogIds?.includes(id)&&!m.audienceReaction?.performers?.some(p=>p.personId===id)?0.8:0),
    contribution*0.48,m);
 }
 for(const a of angles){
  if(!a.slotId||seen.has(a.slotId)||!Array.isArray(a.actorIds)||
   a.actorIds.length>20||
   a.actorIds.some(x=>typeof x!=="string"||!x.trim()||x.length>200)||
   !Array.isArray(a.targetIds)||a.targetIds.length>20||
   a.targetIds.some(x=>typeof x!=="string"||!x.trim()||x.length>200)||
   a.actorIds.length+a.targetIds.length===0||
   new Set([...a.actorIds,...a.targetIds]).size!==
    a.actorIds.length+a.targetIds.length||
   !validScore(a.crowdResponse,100)||!validScore(a.ratingStars,5)||
   (a.targetPresence!==undefined&&!["MENTIONED","ON_SCREEN"].includes(a.targetPresence)))
   throw new Error("Invalid certified overness angle");
  seen.add(a.slotId);
  const reaction=clamp((a.crowdResponse-50)/30+
   (a.ratingStars-2.5)*0.25,-2,2.8);
  for(const id of a.actorIds)earn(id,reaction,reaction*0.9,a);
  // Target presence is explicit for PROMO/INTERVIEW/CHALLENGE. Other
  // scripted physical angles have true on-screen targets by definition.
  if(a.targetPresence!=="MENTIONED")
   for(const id of a.targetIds)earn(id,reaction*0.55,reaction*0.4,a,0.55);
 }
 if(totals.size>400)throw new Error("Too many earned overness identities");
 return [...totals].sort(([a],[b])=>a.localeCompare(b)).map(([personId,s])=>{
  return {personId,
   overnessDelta:round2(clamp(s.best+s.worst,-3.5,3.5)),
   gimmickDelta:round2(clamp(s.bestCharacter+s.worstCharacter,-3,3.5)),
   standout:round2(s.standout),staleCooling:round2(s.stale),
   ...(s.following?{following:s.following}:{})};
 });
}
