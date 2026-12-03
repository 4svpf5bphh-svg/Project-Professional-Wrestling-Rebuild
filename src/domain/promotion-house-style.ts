export const HOUSE_STYLE_LABELS={
 workrate:"Workrate",entertainment:"Entertainment",traditional:"Traditional",alternative:"Alternative",
} as const;
export type HouseStyle=Record<keyof typeof HOUSE_STYLE_LABELS,number>;
export interface HouseStyleTransition {from:HouseStyle;target:HouseStyle;week:number}
export const BALANCED_HOUSE_STYLE:HouseStyle={workrate:25,entertainment:25,traditional:25,alternative:25};
const keys=Object.keys(HOUSE_STYLE_LABELS) as (keyof HouseStyle)[];
export function readHouseStyle(value:unknown):HouseStyle{
 const blend=value as HouseStyle;
 if(!blend||typeof blend!=="object"||keys.some(k=>!Number.isInteger(blend[k])||blend[k]<0||blend[k]>100)||
  keys.reduce((sum,k)=>sum+blend[k],0)!==100)throw Error("House style shares must total 100%");
 return {workrate:blend.workrate,entertainment:blend.entertainment,
  traditional:blend.traditional,alternative:blend.alternative};
}
export const HOUSE_STYLE_WEEKS=8;
export function effectiveHouseStyle(state:HouseStyleTransition|null|undefined,week:number):HouseStyle{
 if(!state)return BALANCED_HOUSE_STYLE;
 const fraction=Math.max(0,Math.min(1,(week-state.week)/HOUSE_STYLE_WEEKS));
 const shares=keys.map(key=>{
  const exact=state.from[key]*(1-fraction)+state.target[key]*fraction;
  const whole=Math.floor(exact);
  return {key,whole,remainder:exact-whole};
 }).sort((a,b)=>b.remainder-a.remainder);
 const remaining=100-shares.reduce((sum,item)=>sum+item.whole,0);
 return Object.fromEntries(shares.map((item,index)=>[item.key,item.whole+Number(index<remaining)])) as HouseStyle;
}

export const PROMOTION_PHILOSOPHIES={
 homegrown:"Homegrown stars",loyalty:"Roster loyalty",stars:"Star acquisitions",
 prestige:"Championship prestige",quality:"In-ring quality",
} as const;
export type Philosophy=Record<keyof typeof PROMOTION_PHILOSOPHIES,number>;
export function evolvePromotionPhilosophy(previous:Philosophy|null,show:Philosophy):Philosophy{
 const blend=(key:keyof Philosophy)=>Math.round((previous?(previous[key]*.87+show[key]*.13):show[key])*10)/10;
 return {homegrown:blend("homegrown"),loyalty:blend("loyalty"),stars:blend("stars"),
  prestige:blend("prestige"),quality:blend("quality")};
}

export function philosophyRecruitingFit(p:Philosophy|null,context:{
 stage:string;prior:boolean;popularity:number;craft:number;prestigePriority:number;
}):number{
 if(!p)return 0;
 const best=Math.max(
  context.stage==="PROSPECT"?p.homegrown:0,context.prior?p.loyalty:0,
  context.popularity>=75?p.stars:0,context.craft>=75?p.quality:0,
  context.prestigePriority>=65?p.prestige:0);
 return Math.round(Math.min(1.5,best*.015)*10)/10;
}
