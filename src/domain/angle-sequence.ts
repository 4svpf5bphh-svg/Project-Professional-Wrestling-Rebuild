/** Author-owned ordered moments inside ONE existing canonical segment.
 * Never schedules matches, changes alignments or settles an extra result.
 * Bounded JSON inside the existing slot costs no Neon reads or tables. */
import type {SegmentKind} from "../simulation/legacy/show-segments.js";

export const ANGLE_SEQUENCE_ACTIONS=[
 "SPEAK","WARN","TAUNT","CHALLENGE","INTERRUPT","REPLY","WALK_AWAY",
 "ATTACK","FIGHT_BACK","RESCUE","BETRAY"
] as const;
export type AngleActionKind=(typeof ANGLE_SEQUENCE_ACTIONS)[number];
export interface AuthoredAngleAction{
 action:AngleActionKind;by:string;to?:string;line?:string;
 lineKind?:"DIALOGUE"|"DIRECTION";
}
export const ANGLE_SEQUENCE_LABELS:Readonly<Record<AngleActionKind,string>>={
 SPEAK:"Speak",WARN:"Warn",TAUNT:"Provoke",CHALLENGE:"Challenge",
 INTERRUPT:"Interrupt",REPLY:"Respond",WALK_AWAY:"Walk away",
 ATTACK:"Attack",FIGHT_BACK:"Fight back",RESCUE:"Make the save",
 BETRAY:"Betray"
};
const needsTarget=new Set<AngleActionKind>([
 "CHALLENGE","INTERRUPT","REPLY","ATTACK","FIGHT_BACK","RESCUE","BETRAY"]);
const mustBePresent=new Set<AngleActionKind>([
 "INTERRUPT","REPLY","ATTACK","FIGHT_BACK","RESCUE","BETRAY"]);
const physical=new Set<AngleActionKind>(["ATTACK","FIGHT_BACK","RESCUE","BETRAY"]);
const physicalKinds=new Set<SegmentKind>([
 "ATTACK","POST_MATCH_ASSAULT","CONFRONTATION","INTERRUPTION",
 "RESCUE","TURN","CONTRACT_SIGNING","STABLE_EXIT"]);
export const angleActionNeedsTarget=(action:AngleActionKind)=>needsTarget.has(action);
export const angleActionNeedsPresentTarget=(action:AngleActionKind)=>mustBePresent.has(action);
export function angleActionsFor(kind:SegmentKind):readonly AngleActionKind[]{
 return ANGLE_SEQUENCE_ACTIONS.filter(action=>
  action==="BETRAY"?kind==="TURN":
  action==="RESCUE"?kind==="RESCUE":
  physical.has(action)?physicalKinds.has(kind):
  ["INTERRUPT","REPLY"].includes(action)?kind!=="VIDEO_PACKAGE":
  true);
}
export function angleSequenceRoles(input:{
 kind:SegmentKind;actorIds:readonly string[];targetIds:readonly string[];
 targetPresence?:"MENTIONED"|"ON_SCREEN";
}):{visible:string[];mentioned:string[]}{
 const offscreen=["PROMO","INTERVIEW","CHALLENGE"].includes(input.kind)&&
  input.targetPresence!=="ON_SCREEN";
 return {visible:[...input.actorIds,...(offscreen?[]:input.targetIds)],
  mentioned:offscreen?[...input.targetIds]:[]};
}
export function isAuthoredAngleSequence(raw:unknown,input:{
 kind:SegmentKind;actorIds:readonly string[];targetIds:readonly string[];
 targetPresence?:"MENTIONED"|"ON_SCREEN";
}):raw is AuthoredAngleAction[]{
 if(!Array.isArray(raw)||raw.length<1||raw.length>6)return false;
 const {visible,mentioned}=angleSequenceRoles(input);
 const people=new Set([...visible,...mentioned]),live=new Set(visible);
 const allowed=angleActionsFor(input.kind);
 return raw.every((item:unknown)=>{
  if(!item||typeof item!=="object"||Array.isArray(item))return false;
  const s=item as Record<string,unknown>;
  if(Object.keys(s).some(key=>!["action","by","to","line","lineKind"].includes(key))||
   typeof s.action!=="string"||!allowed.includes(s.action as AngleActionKind)||
   typeof s.by!=="string"||!live.has(s.by)||
   (s.to!==undefined&&(typeof s.to!=="string"||!people.has(s.to)||
    s.to===s.by))||
   (s.line!==undefined&&(typeof s.line!=="string"||s.line.length>160||
    s.line.trim()!==s.line||/[\u0000-\u001f\u007f]/.test(s.line))))
   return false;
  const action=s.action as AngleActionKind;
  if(s.lineKind!==undefined&&(!s.line||
   (s.lineKind!=="DIRECTION"&&(s.lineKind!=="DIALOGUE"||!angleActionAllowsDialogue(action)))))
   return false;
  if(needsTarget.has(action)&&s.to===undefined)return false;
  if(mustBePresent.has(action)&&
   (typeof s.to!=="string"||!live.has(s.to)))return false;
  if(action==="WALK_AWAY"&&s.to!==undefined)return false;
  return true;
 });
}
export const angleActionAllowsDialogue=(action:AngleActionKind)=>
 ["SPEAK","WARN","TAUNT","CHALLENGE","REPLY","INTERRUPT"].includes(action);

const directionCue=/^(?:(?!I\b|we\b|you\b)[^.!?]{0,55}\s)?(?:should|needs to|is to|hints? that|talks? about|says? that|uses?|use a|cuts? a promo|tells? the (?:crowd|fans))\b/i;

/** Older bookings used one field for both dialogue and stage direction. */
export function authoredAngleDialogue(step:AuthoredAngleAction):string|null{
 const line=step.line?.trim();
 if(!line||!angleActionAllowsDialogue(step.action)||step.lineKind==="DIRECTION")return null;
 if(step.lineKind==="DIALOGUE")return line;
 const quoted=line.match(/^[“"](.+)[”"]$/u);
 if(quoted?.[1])return quoted[1];
 return !directionCue.test(line)&&/\b(?:I|my|we|our|you|your|me)\b/i.test(line)?line:null;
}

export function reportAngleSequenceStep(step:AuthoredAngleAction,names:ReadonlyMap<string,string>):string{
 const {line:_line,...action}=step;
 const sentence=describeAngleSequenceStep(action,names);
 const line=authoredAngleDialogue(step);
 if(line)return sentence+", saying “"+line+(/[.!?]$/.test(line)?"":".")+"”";
 const cue=step.line?.trim()??"";
 if(step.action==="ATTACK"||step.action==="FIGHT_BACK"||step.action==="BETRAY"){
  const weapon=cue.match(/^(?:uses?|used|with|swing(?:s|ing)?) (?:a |an |the )?(steel chair|chair|kendo stick|championship belt|table|trash can|baseball bat|brass knuckles)[.!]?$/i);
  if(weapon)return sentence+" with "+(weapon[1]!.toLowerCase()==="brass knuckles"?"":"a ")+weapon[1]!.toLowerCase()+".";
 }
 if(angleActionAllowsDialogue(step.action)&&cue){
  const who=names.get(step.by)??"The wrestler";
  const alias=[who,who.replace(/^the /i,"")].find(x=>
   cue.toLocaleLowerCase().startsWith(x.toLocaleLowerCase()+" "));
  const addressed=alias?cue.slice(alias.length).trim():cue;
  const prompt=addressed.match(/^(?:(?:should|will|needs to)\s+)?(hint|suggest|say|explain|promise|warn|announce|declare)(?:s)?\s+(?:that\s+)?(.+?)[.!]?$/i);
  if(prompt){
   const verb=({hint:"hinted",suggest:"suggested",say:"said",explain:"explained",
    promise:"promised",warn:"warned",announce:"announced",declare:"declared"} as const)
    [prompt[1]!.toLowerCase() as "hint"];
   if(verb)return who+" "+verb+" "+(prompt[2]!.startsWith("to ")?"":"that ")+
    prompt[2]!.replace(/\.\s*So (he|she|they) will\b/gi,", and vowed to").replace(/\s+\.$/,".")+".";
  }
 }
 return sentence+".";
}
/** Deterministic prose, not a new independent simulation event. */
export function describeAngleSequenceStep(step:AuthoredAngleAction,
 names:ReadonlyMap<string,string>):string{
 const who=names.get(step.by)??"The wrestler";
 const to=step.to?names.get(step.to)??"the other wrestler":"";
 const parts:Record<AngleActionKind,string>={
  SPEAK:who+" spoke"+(to?" to "+to:""),
  WARN:who+" warned "+(to||"the audience"),
  TAUNT:who+" provoked "+(to||"the crowd"),
  CHALLENGE:who+" challenged "+to,
  INTERRUPT:who+" interrupted "+to,
  REPLY:who+" answered "+to,
  WALK_AWAY:who+" walked away",
  ATTACK:who+" attacked "+to,
  FIGHT_BACK:who+" fought back against "+to,
  RESCUE:who+" intervened to protect "+to,
  BETRAY:who+" betrayed "+to
 };
 return parts[step.action]+(step.line?" — “"+step.line+"”":"");
}
