import {isHandshakePurpose,needsSourceBout} from "./angle-scene.js";
/** Pure, card-local checks. A post-match attack cannot refer to a different
 * promotion, a future bout, or somebody who never wrestled in that bout.
 * Recheck on every save and against the locked card at World resolution.
 */
import {readCardParticipants} from "./card-participants.js";
export interface LinkedSlot {slotId:string;payload:unknown}
export function validatePostMatchLinks(
 matches:readonly LinkedSlot[],segments:readonly LinkedSlot[],order:readonly string[],
):void{
 const positions=new Map(order.map((slotId,i)=>[slotId,i]));
 const matchMap=new Map(matches.map(m=>[m.slotId,m]));
 const handshakes=new Set<string>();
 for(const angle of segments){
  if(!angle.payload||typeof angle.payload!=="object"||
   Array.isArray(angle.payload))throw new Error("Invalid linked angle");
  const payload=angle.payload as Record<string,unknown>;
  const handshake=isHandshakePurpose((payload.scene as {purpose?:unknown}|undefined)?.purpose);
  if(!needsSourceBout(payload.kind,(payload.scene as {purpose?:unknown}|undefined)?.purpose)){
   if(payload.sourceMatchSlotId!==undefined)
    throw new Error("Only post-match assaults may reference a bout");
   continue;
  }
  const ref=payload.sourceMatchSlotId;
  if(typeof ref!=="string"||!ref.trim()||ref.length>200)
   throw new Error(handshake?"Choose the bout before booking the handshake":"Choose the bout before booking the assault");
  const match=matchMap.get(ref);
  if(!handshake&&match&&(match.payload as {afterBell?:unknown}).afterBell==="BEATDOWN")
   throw new Error("Book the beatdown in the match or as its linked assault.");
  if(!match||positions.get(ref)===undefined||
   positions.get(angle.slotId)===undefined||
   positions.get(ref)!>=positions.get(angle.slotId)!)
   throw new Error(handshake?"A handshake must follow a match on the same card":
    "An assault must follow a match on the same card");
  if(handshake){
   if(handshakes.has(ref))throw new Error("Choose one handshake outcome for this match.");
   handshakes.add(ref);
   const matchSides=(match.payload as {sides?:unknown}).sides;
   const sides=Array.isArray(matchSides)?matchSides.map(side=>readCardParticipants(side)):
    readCardParticipants(match.payload).map(person=>[person]);
   const inviter=(payload.actorIds as readonly string[]|undefined)?.[0];
   const rival=(payload.targetIds as readonly string[]|undefined)?.[0];
   const sideOf=(id:string|undefined)=>sides.findIndex(side=>side.some(person=>person.personId===id));
   const initiatorSide=sideOf(inviter),recipientSide=sideOf(rival);
   if(initiatorSide<0||recipientSide<0||initiatorSide===recipientSide)
    throw new Error("Choose two wrestlers who faced each other in that match");
   if((match.payload as {afterBell?:unknown}).afterBell==="HANDSHAKE")
    throw new Error("Book the handshake in the match or as its own angle.");
   continue;
  }
  const victim=(payload.targetIds as unknown);
  if(!Array.isArray(victim)||victim.length!==1||
   typeof victim[0]!=="string"||
   !readCardParticipants(match.payload).some(p=>p.personId===victim[0]))
   throw new Error("The attacked wrestler must have taken part in that match");
 }
}
