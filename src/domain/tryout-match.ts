import type {RightHandCharacter} from "./right-hand.js";

/** A practice match for a new promoter. It is written on the phone, saved
 * nowhere, and nobody's record, health or standing moves because of it. */
export interface TryoutWrestler{
 personId:string;name:string;division:string|null;alignment:string|null;
 popularity:number|null;inRingQuality:number|null;
 signatureMove?:string|null;finisherMove?:string|null;
}
export const TRYOUT_PACES=[
 {id:"FAST",label:"Fast and furious",detail:"Dives, reversals and no time to breathe"},
 {id:"MAT",label:"Wrestling clinic",detail:"Holds, counters and patience"},
 {id:"FIGHT",label:"A proper fight",detail:"Heavy hands and bad intentions"},
] as const;
export const TRYOUT_FINISHES=[
 {id:"CLEAN_PIN",label:"Clean pin",detail:"One, two, three in the middle of the ring"},
 {id:"SUBMISSION",label:"Submission",detail:"Somebody has to give up"},
 {id:"FLASH_PIN",label:"Out of nowhere",detail:"A quick pin that surprises everybody"},
 {id:"CHEAT",label:"Steal it",detail:"The winner breaks the rules and gets away with it"},
] as const;
export type TryoutPace=typeof TRYOUT_PACES[number]["id"];
export type TryoutFinish=typeof TRYOUT_FINISHES[number]["id"];
export interface TryoutPlan{winner:TryoutWrestler;loser:TryoutWrestler;pace:TryoutPace;finish:TryoutFinish}

const clamp=(n:number)=>Math.max(5,Math.min(98,Math.round(n)));
const middle=(a:number|null,b:number|null)=>((a??45)+(b??45))/2;
const side=(value:string|null)=>/FACE/i.test(value??"")?"FACE":/HEEL/i.test(value??"")?"HEEL":"";
const opposed=(plan:TryoutPlan)=>!!side(plan.winner.alignment)&&!!side(plan.loser.alignment)&&
 side(plan.winner.alignment)!==side(plan.loser.alignment);

/** What the small practice crowd made of it. Only this screen ever sees it. */
export function tryoutCrowd(plan:TryoutPlan):number{
 const known=middle(plan.winner.popularity,plan.loser.popularity),skill=middle(plan.winner.inRingQuality,plan.loser.inRingQuality);
 const fit=plan.pace==="MAT"?(skill-60)*.2:plan.pace==="FAST"?4:3;
 const cheat=plan.finish!=="CHEAT"?0:side(plan.winner.alignment)==="FACE"?-9:side(plan.winner.alignment)==="HEEL"?4:-2;
 return clamp(known*.45+skill*.45+(opposed(plan)?8:0)+fit+cheat);
}

/** Every line follows from what the promoter chose. */
export function tryoutReport(plan:TryoutPlan):string{
 const {winner:w,loser:l}=plan,crowd=tryoutCrowd(plan);
 const opening={
  FAST:`The bell rings and neither of them waits. ${l.name} hits the ropes, ${w.name} goes over the top, and the first minute is gone in a blur.`,
  MAT:`They lock up in the middle of the ring. ${l.name} takes the arm, ${w.name} rolls through and takes it back, and the front row leans in.`,
  FIGHT:`No handshake. ${l.name} throws the first right hand and ${w.name} throws a harder one back.`,
 }[plan.pace];
 const trouble={
  FAST:`${l.name} catches ${w.name} in mid-air and the whole pace changes.`,
  MAT:`${l.name} finds a hold and will not let go. ${w.name} crawls for the ropes and just gets there.`,
  FIGHT:`It spills to the floor. ${l.name} sends ${w.name} into the barricade and dares the referee to say something.`,
 }[plan.pace];
 const signature=l.signatureMove?`Then comes ${l.signatureMove}. ${l.name} covers. One. Two. ${w.name} kicks out!`:
  `${l.name} covers. One. Two. ${w.name} kicks out!`;
 const mood=crowd>=72?"The noise bounces off the walls. This is only a tryout and nobody in the building has told the crowd.":
  crowd>=50?"The crowd has picked its favourite, and it is getting louder.":
  "The crowd is quiet but nobody is looking at their phone.";
 const move=w.finisherMove;
 const finish={
  CLEAN_PIN:`${w.name} fights back up. ${move?`${move}! That is the one ${w.name} came here to land.`:"One big shot lands flush."} One. Two. Three.`,
  SUBMISSION:`${w.name} fights back up and drags ${l.name} to the mat. The hold is locked in, the ropes are too far away, and ${l.name} taps out.`,
  FLASH_PIN:`${l.name} goes for one more and ${w.name} is waiting. A small package from nowhere! One. Two. Three. ${l.name} sits up and asks the referee what just happened.`,
  CHEAT:`The referee checks on ${l.name}, and ${w.name} pulls something out of a boot. One swing, one cover, and a handful of tights. Three. The referee saw none of it.`,
 }[plan.finish];
 return [opening,trouble+" "+signature,mood,finish].join("\n\n");
}

/** One true thing about the match they just booked, in the adviser's voice. */
export function tryoutVerdict(plan:TryoutPlan,character:RightHandCharacter):string{
 const brick=character==="BRICK",{winner:w,loser:l}=plan;
 if(plan.finish==="CHEAT"&&side(w.alignment)==="FACE")return brick?
  `Boss, the crowd likes ${w.name}. Cheating to win makes that a harder sell. Save the dirty finish for somebody they want to boo.`:
  `Darling, they came to cheer ${w.name}, and you had them reach into a boot. Give that finish to a villain and it sings.`;
 if(opposed(plan))return brick?
  `Good instinct, boss. One they like against one they don't. The crowd knew what to do from the first bell. Do that on Opening Night.`:
  `Somebody to cheer and somebody to loathe, darling. That's half the job. Do it again on Opening Night.`;
 if(side(w.alignment)&&side(w.alignment)===side(l.alignment))return brick?
  `Solid work, boss. But they're both ${side(w.alignment)==="FACE"?"good guys":"bad guys"}. Put one against the other sort and that crowd gets a reason to pick a side.`:
  `Lovely work, but two ${side(w.alignment)==="FACE"?"heroes":"villains"} leave the crowd with nobody to ${side(w.alignment)==="FACE"?"boo":"cheer"}, darling. Try mixing them.`;
 return brick?`That'll do, boss. You picked the pair, the winner and the way it ended. Do that six or seven times and you've got a show.`:
  `And that, darling, is the whole business in one match. Now do it for a full evening, with paying customers.`;
}
