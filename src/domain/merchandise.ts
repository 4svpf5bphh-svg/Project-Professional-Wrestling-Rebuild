export interface MerchandisePerformer{
 personId:string;overness:number;recognition:number;gimmickReception:number;
 momentum:number;recentFollowing:number;spotlight?:number;
}
export interface MerchandiseSale{
 gross:number;cost:number;sellers:{personId:string;amount:number}[];
}
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));

export function merchandiseAppeal(p:MerchandisePerformer):number{
 return clamp(p.overness*.39+p.recognition*.24+p.gimmickReception*.24+p.momentum*.13+
  clamp(p.recentFollowing,-3,3)*2+clamp(p.spotlight??0,0,1)*8,0,100);
}

/** A useful shared scene can spotlight the actual client. Its smaller credit
 * uses the same bounded slot already used for top matches and special moments. */
export function sceneMerchandiseSpotlight(input:{
 delivered:boolean;crowd:number;specialMoment:boolean;clientSupport?:number;
}){
 if(!input.delivered)return 0;
 if(input.specialMoment&&input.crowd>=74)return .7;
 return clamp((input.clientSupport??0)/15,0,.35);
}

/** Live exposure is paid attendance. Remote exposure is a discounted estimate
 * of previously reached fans and never creates fictitious ticket sales. */
export function merchandiseSale(exposure:number,reach:number,people:readonly MerchandisePerformer[],
 channel:"LIVE"|"REMOTE"):MerchandiseSale{
 if(!Number.isFinite(exposure)||exposure<0||people.length>100||!Number.isFinite(reach)||reach<0||reach>100)
  throw new Error("Invalid merchandise audience");
 if(exposure===0)return {gross:0,cost:0,sellers:[]};
 const sellers=people.map(person=>({personId:person.personId,appeal:merchandiseAppeal(person)}))
  .sort((a,b)=>b.appeal-a.appeal||a.personId.localeCompare(b.personId)).slice(0,5);
 const total=sellers.reduce((sum,s)=>sum+s.appeal,0);
 const pull=sellers.length?total/sellers.length:0;
 const conversion=channel==="LIVE"?.026+pull*.00105:.012+pull*.00043;
 const gross=Math.round(exposure*conversion*(.72+reach/315)*26);
 const fulfilment=channel==="LIVE"?.54:.62;
 const cost=Math.min(gross,Math.round(gross*fulfilment+Math.sqrt(exposure)*.85));
 return {gross,cost,sellers:sellers.flatMap(s=>{
  const amount=Math.floor(gross*.77*s.appeal/Math.max(1,total));
  return amount?[{personId:s.personId,amount}]:[];
 })};
}
