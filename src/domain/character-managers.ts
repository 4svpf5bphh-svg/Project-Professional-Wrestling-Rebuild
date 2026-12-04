export interface CharacterManagerContext{
 clientId:string;managerId:string;presentation:number;recognition:number;
 timing:number;trust:number;affinity:number;
}
const clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n));
export const characterManagerScene=(kind:string)=>["PROMO","INTERVIEW","CELEBRATION"].includes(kind);

/** Uses the actual scene cast. One contribution per managed client and one
 * lead contribution per scene prevent stacking a whole faction's managers. */
export function characterManagerEffect(pairings:readonly CharacterManagerContext[],
 actors:readonly string[],onScreen:readonly string[],clientPresentation:ReadonlyMap<string,number>){
 const present=pairings.filter(p=>actors.includes(p.managerId)&&onScreen.includes(p.clientId));
 const ranked=present.map(p=>{
  const presenterGap=(p.presentation-(clientPresentation.get(p.clientId)??50))/13;
  const delivery=(p.presentation*.56+p.timing*.29+p.recognition*.15-55)/13;
  const relationship=(p.trust-55)/14+p.affinity/35;
  return {managerId:p.managerId,clientId:p.clientId,impact:clamp(delivery+presenterGap*.45+relationship,-4,5)};
 }).sort((a,b)=>Math.abs(b.impact)-Math.abs(a.impact)||a.clientId.localeCompare(b.clientId));
 return ranked[0]??null;
}
