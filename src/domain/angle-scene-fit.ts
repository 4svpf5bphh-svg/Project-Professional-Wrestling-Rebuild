import {angleLocationsFor,anglePurposesFor,initialAngleScene,type AngleScene} from "./angle-scene.js";
import {PROGRAMME_HEAT_BANDS} from "./programme-signals.js";
import {matchesBlueprintBeat,storyBlueprint} from "./story-blueprints.js";
import {wrestlerTraits} from "./wrestler-personality.js";
import type {SegmentKind} from "../simulation/legacy/show-segments.js";

export interface AngleFitPerformer{
 personId:string;primaryStyle?:string|null;alignment?:string|null;
 presentation?:number|null;momentum?:number|null;gimmickReception?:number|null;
}
const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value));

export function angleSceneFit(input:{
 kind:SegmentKind;scene:AngleScene;heat:number;blueprintId?:string|null;
 lead?:AngleFitPerformer;delivery?:number;reception?:number;
}):{impact:number;label:"Strong fit"|"Fair fit"|"Weak fit";reason:string}{
 const {kind,scene,heat,lead}=input;
 const factors:{impact:number;reason:string}[]=[];
 const add=(impact:number,reason:string)=>{if(impact)factors.push({impact,reason});};
 const attack=kind==="ATTACK"||kind==="POST_MATCH_ASSAULT";
 const brawler=lead?.primaryStyle==="BRAWLER";
 if(kind==="ATTACK"&&brawler&&scene.location==="PARKING_LOT")
  add(3,"The car park gives a brawler room to ambush their rival.");
 else if(!angleLocationsFor(kind).includes(scene.location))
  add(-2,"This location makes it harder to sell the scene.");
 else if(initialAngleScene(kind).location===scene.location)
  add(1,"The location gives this scene a natural setting.");

 if(!anglePurposesFor(kind).includes(scene.purpose))
  add(-2,"The scene makes this message harder to get across.");
 const blueprint=input.blueprintId?storyBlueprint(input.blueprintId):undefined;
 if(blueprint?.beats.some(beat=>matchesBlueprintBeat(beat,{
  kind:"SEGMENT",segmentKind:kind,scenePurpose:scene.purpose,
 })))add(2,"This scene fits the Blueprint.");

 if(scene.intensity==="BRUTAL"){
  if(heat<PROGRAMME_HEAT_BANDS.building)
   add(-3,"A brutal attack is a big escalation when the rivalry is this quiet.");
  else if(heat>=PROGRAMME_HEAT_BANDS.hot)
   add(2,"The crowd has seen enough of this rivalry to buy the escalation.");
 }else if(scene.intensity==="WARNING"&&heat<PROGRAMME_HEAT_BANDS.hot)
  add(1,"A warning gives this rivalry room to build.");

 if(lead){
  const traits=wrestlerTraits(lead.personId);
  if(attack&&(brawler||traits.includes("HOTHEAD")))
   add(1,"An ambush suits the wrestler’s style.");
  if(lead.alignment==="HEEL"&&scene.purpose==="HUMILIATE_TARGET")
   add(2,"Humiliating a rival suits this villain.");
  if(kind==="RESCUE"&&(lead.alignment==="FACE"||traits.includes("LOYALIST")))
   add(2,"Making the save suits this wrestler.");
 }
 if(scene.purpose==="BUILD_CHARACTER"||scene.purpose==="REINVENT_CHARACTER"){
  const delivery=input.delivery??((lead?.presentation??55)*.72+(lead?.momentum??55)*.28);
  const deliveryFit=clamp((delivery-55)/12+((input.reception??lead?.gimmickReception??50)-50)/30,-2,2);
  add(deliveryFit,deliveryFit>=0?"The wrestler has the presence to carry the scene.":
    "This relies on a wrestler who struggles to carry the scene alone.");
 }else if(scene.purpose==="BUILD_RIVALRY"||scene.purpose==="RECAP_RIVALRY"){
  add(clamp((heat-50)/12,-2,2),heat>=50?"The rivalry has enough heat to carry this scene.":
   "The rivalry is still finding an audience.");
 }else if(scene.purpose==="SURPRISE_RETURN"&&
  (scene.location==="ENTRANCE_RAMP"||scene.location==="IN_RING"||scene.location==="IN_CROWD")){
  add(1,"The arena gives a returning wrestler a clear stage.");
 }else if(scene.purpose==="MYSTERY_ATTACK"&&
  (["BACKSTAGE","HALLWAY","LOCKER_ROOM","PARKING_LOT","LOADING_BAY","OUTSIDE_ARENA"].includes(scene.location))){
  add(2,"A shadowy setting helps keep the mystery attacker hidden.");
 }else if(scene.purpose==="REVEAL_ATTACKER"&&
  (["IN_RING","ENTRANCE_RAMP","IN_CROWD"].includes(scene.location))){
  add(1,"The live arena gives the reveal a clear stage.");
 }else if(scene.purpose==="AUTHORITY_MAKES_MATCH"){
  if(["OFFICE","IN_RING","ENTRANCE_RAMP"].includes(scene.location))
   add(1,"An authority ruling carries weight in this setting.");
  if(heat>=PROGRAMME_HEAT_BANDS.building)
   add(1,"The crowd is ready for management to make it official.");
 }
 const impact=clamp(factors.reduce((total,factor)=>total+factor.impact,0),-6,6);
 const reason=factors.filter(factor=>impact===0||Math.sign(factor.impact)===Math.sign(impact))
  .sort((a,b)=>Math.abs(b.impact)-Math.abs(a.impact))[0]?.reason??"The scene suits the story as booked.";
 return {impact,label:impact>=2?"Strong fit":impact<=-2?"Weak fit":"Fair fit",reason};
}
