export function gimmickFreshness(input:{
 currentWeek:number;introducedWeek:number|null;presentations:number;averageCrowd:number|null;
}){
 const {currentWeek,introducedWeek,presentations,averageCrowd}=input;
 if(introducedWeek!==null&&currentWeek-introducedWeek<=6)return "NEW_DIRECTION";
 if(presentations<3||averageCrowd===null)return "ESTABLISHED";
 if(averageCrowd>=68)return "EVERGREEN";
 return averageCrowd<=54?"COOLING":"ESTABLISHED";
}

export function gimmickLaunchOutcome(crowd:number){
 if(!Number.isFinite(crowd)||crowd<0||crowd>100)throw new Error("Invalid certified crowd response");
 return crowd>=70?"CONNECTED":crowd<=50?"COOL":"MIXED";
}

export function gimmickLaunchAdjustment(outcome:ReturnType<typeof gimmickLaunchOutcome>){
 return outcome==="CONNECTED"?1:outcome==="COOL"?-.5:0;
}
