import type {RightHandCharacter} from "./right-hand.js";
import type {WrestlerAlignment} from "./original-alignment.js";

export type RosterDivision="MEN"|"WOMEN";
export interface RosterBalance{division:RosterDivision;faces:number;heels:number}

/** Tweeners can work either side, so they never tip the balance. */
export function rosterBalance(people:readonly {division:string;alignment:WrestlerAlignment}[]):RosterBalance[]{
 return (["MEN","WOMEN"] as const).map(division=>{
  const own=people.filter(person=>person.division===division);
  return {division,faces:own.filter(p=>p.alignment==="FACE").length,heels:own.filter(p=>p.alignment==="HEEL").length};
 });
}

const words=["no","one","two","three","four","five","six","seven","eight","nine","ten"];
const count=(n:number,one:string)=>(words[n]??String(n))+" "+one+(n===1?"":"s");

/** Preparation week advice, when changing alignment is still free. Speaks up
 * when one side is at least double the other, or a division has nobody to boo
 * or nobody to cheer. The promoter always makes the change. */
export function rosterBalanceAdvice(balance:readonly RosterBalance[],character:RightHandCharacter):string|null{
 const brick=character==="BRICK";
 const empty=balance.find(d=>d.faces+d.heels>=3&&(!d.faces||!d.heels));
 const faces=balance.reduce((n,d)=>n+d.faces,0),heels=balance.reduce((n,d)=>n+d.heels,0);
 const how="You can change alignment for free in their dossier until the first show";
 if(empty){
  const missing=empty.heels?"face":"heel",where=empty.division==="MEN"?"men’s division":"women’s division";
  return brick?"Boss, there isn’t a single "+missing+" in our "+where+". Somebody has to "+(missing==="heel"?"get booed":"get cheered")+". "+how+".":
   "Darling, our "+where+" has no "+missing+"s, so its matches have no side to pick. "+how+".";
 }
 const most=Math.max(faces,heels),least=Math.min(faces,heels);
 if(most+least<6||most<2*least)return null;
 const [many,few]=faces>heels?["face","heel"] as const:["heel","face"] as const;
 const turns=Math.floor((most-2*least)/3)+1;
 return brick?"Boss, we’ve got "+count(most,many)+" and only "+count(least,few)+". Turn at least "+count(turns,many)+" or sign another "+few+". "+how+".":
  "Darling, "+count(most,many)+" to "+count(least,few)+" leaves too few natural rivalries. Turn at least "+count(turns,many)+", or recruit another "+few+". "+how+".";
}
