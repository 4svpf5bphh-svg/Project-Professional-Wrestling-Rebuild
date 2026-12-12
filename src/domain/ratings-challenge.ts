export const CHALLENGE_METRICS=["TV","CROWD","ATTENDANCE"] as const;
export type ChallengeMetric=typeof CHALLENGE_METRICS[number];
export const CHALLENGE_LABELS:Readonly<Record<ChallengeMetric,string>>={
 TV:"Average certified TV rating",
 CROWD:"Average certified crowd response",
 ATTENDANCE:"Average certified attendance",
};
export const isChallengeMetric=(value:unknown):value is ChallengeMetric=>CHALLENGE_METRICS.includes(value as ChallengeMetric);
export const challengeWeek=(index:number)=>"Y"+(Math.floor(index/52)+1)+" W"+(index%52+1);

export function ratingsChallengePreview(challenger:string,opponent:string,metric:ChallengeMetric,invitedWeek:number){
 const start=invitedWeek+2,end=start+3;
 const shows=metric==="TV"?"regular TV episodes":"regular shows";
 return challenger+" challenges "+opponent+" to compare "+CHALLENGE_LABELS[metric].toLowerCase()+
  " from "+challengeWeek(start)+" through "+challengeWeek(end)+
  ". Each promotion needs two completed, certified "+shows+" or the challenge is void. Equal averages are a tie.";
}
