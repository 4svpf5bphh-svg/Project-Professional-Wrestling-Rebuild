/** One selected Story Blueprint beat becomes an ordinary editable booking. The selection alone never books cast, result, relationship or fee.
 * The saved scene.purpose & validated creativeBeat carry the authored intent. */
import {anglePurposesFor,initialAngleScene,isAngleScene,isHandshakePurpose}
 from "../domain/angle-scene.js";
import {isSegmentCreativeBeat}
 from "../domain/segment-creative-beats.js";
import {SEGMENT_BOOKING_RULES} from "../domain/segment-booking.js";
import {STORY_BLUEPRINTS,storyBlueprint,type BlueprintSegmentBeat, type BlueprintMatchBeat}
 from "../domain/story-blueprints.js";
import {addSegmentPerson,newEditorSegment,type EditorSegment}
 from "./card-segment-model.js";
import {programmeMatchStarter,type FeudCast} from "./programme-booking-starter.js";
import {assignPerformer,changeMatchIntent,newEditorMatch,type EditorMatch}
 from "./card-editor-model.js";

export function storyBlueprintAngleStarter(slotId:string,beat:BlueprintSegmentBeat,
 programmeId:string|null=null):EditorSegment{
 if(!slotId||slotId.length>200||!STORY_BLUEPRINTS.some(b=>b.beats.some(x=>x===beat)))
  throw new Error("Choose a supported Story Blueprint beat");
 if(!anglePurposesFor(beat.kind).includes(beat.purpose))
  throw new Error("That story intention is not valid for this scene");
 if(programmeId!==null&&(!programmeId.trim()||programmeId.length>200))
  throw new Error("Choose an existing rivalry");
 const initial=newEditorSegment(slotId,beat.kind);
 const scene={...initialAngleScene(beat.kind),purpose:beat.purpose};
 if(!isAngleScene(scene,beat.kind)||!initial.creativeBeat||
  !isSegmentCreativeBeat(initial.creativeBeat,beat.kind))
  throw new Error("The existing angle engine cannot book this suggestion");
 // An unlinked title pursuit, comeback or personal change is not a feud recap.
 // Preserve the original neutral video purpose unless the manager changes it.
 return {...initial,programmeId,scene};
}

/** Both Blueprint entry points start the same draft using only the signed
 * cast on the selected show. Missing roles and faction choices stay editable. */
export function startBlueprintBeatBooking(slotId:string,
 reference:{blueprintId:string;beatId:string},story?:FeudCast,
 occupied:ReadonlySet<string>=new Set()){
 const blueprint=storyBlueprint(reference.blueprintId);
 const beat=blueprint?.beats.find(candidate=>candidate.id===reference.beatId);
 if(!blueprint||!beat||!slotId||slotId.length>200)return null;
 if(beat.type==="MATCH")return {type:"MATCH" as const,blueprint,
  match:storyBlueprintMatchStarter(slotId,beat,story,occupied),
  stakesPitch:beat.stakes?beat.pitch:null};
 let angle=storyBlueprintAngleStarter(slotId,beat,story?.programmeId);
 const cast=story?.cast??[];
 if(new Set(cast.map(person=>person.personId)).size!==cast.length)
  return {type:"SEGMENT" as const,blueprint,angle};
 const signed=cast.filter(person=>person.personId&&person.contractId)
  .sort((a,b)=>a.name.localeCompare(b.name)||a.personId.localeCompare(b.personId));
 const a=signed.filter(person=>person.side==="A");
 const b=signed.filter(person=>person.side==="B");
 const rivalry=(story?.programmeFormat??"RIVALRY")==="RIVALRY";
 const rules=SEGMENT_BOOKING_RULES[angle.kind];
 let actors=a.slice(0,rules.minActors);
 let targets=(rivalry?b:a.slice(actors.length)).slice(0,isHandshakePurpose(beat.purpose)?1:rules.minTargets);
 if(angle.kind==="RESCUE"){
  // The authoring model stores attacker first, rescuer second. A singles
  // rivalry can supply an attacker and victim, but has no signed rescuer.
  const attacker=rivalry?b[0]:a[2];
  const rescued=a[1]??a[0];
  actors=attacker?(a[1]?[attacker,a[0]!]:[attacker]):[];
  targets=rescued?[rescued]:[];
 }
 for(const person of actors)angle=addSegmentPerson(angle,"actors",
  {personId:person.personId,contractId:person.contractId!});
 for(const person of targets)angle=addSegmentPerson(angle,"targets",
  {personId:person.personId,contractId:person.contractId!});
 return {type:"SEGMENT" as const,blueprint,angle};
}

function storyBlueprintMatchStarter(slotId:string,beat:BlueprintMatchBeat,
 story:FeudCast|undefined,occupied:ReadonlySet<string>):EditorMatch{
 let match=newEditorMatch(slotId,"SINGLES");
 if(story){
  const people=story.cast.filter(p=>p.personId&&p.contractId&&!occupied.has(p.personId))
   .sort((a,b)=>a.name.localeCompare(b.name)||a.personId.localeCompare(b.personId));
  if(!story.programmeFormat||story.programmeFormat==="RIVALRY"){
   const prefilled=programmeMatchStarter(story,slotId,occupied);
   if(prefilled.ok&&(!beat.stakes||prefilled.value.format==="SINGLES"))match=prefilled.value;
   else{
    const a=people.find(p=>p.side==="A");
    const b=people.find(p=>p.side==="B"&&p.personId!==a?.personId);
    if(a&&b){
     match=assignPerformer(assignPerformer(match,0,0,
      {personId:a.personId,contractId:a.contractId!}),1,0,
      {personId:b.personId,contractId:b.contractId!});
     if(beat.stakes)match.programmeId=story.programmeId;
    }
   }
  }else{
   const lead=people.find(p=>p.side==="A");
   const other=people.find(p=>p.personId!==lead?.personId);
   if(lead){
    match=assignPerformer(match,0,0,{personId:lead.personId,contractId:lead.contractId!});
    if(other)match=assignPerformer(match,1,0,{personId:other.personId,contractId:other.contractId!});
    match.programmeId=story.programmeId;
   }
  }
 }
 return changeMatchIntent(match,beat.intent);
}
