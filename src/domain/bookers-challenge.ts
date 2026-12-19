/** MPR12 4.2 The Booker's Challenge. One optional goal per World week, the
 * same for every manager, judged only from that week's certified results.
 * Meeting it adds a small KP bonus to the weekly show reward and counts
 * toward a Trophy Room milestone. It never changes a booked outcome.
 */
export const BOOKERS_CHALLENGES=[
 {id:"MAIN_EVENT_FOUR",title:"Main event magic",line:"Close a show with a match rated at least four stars."},
 {id:"HOT_CROWD",title:"Send them home happy",line:"Finish a show with a crowd response of 80 or more."},
 {id:"NO_COLD_SPOTS",title:"No cold spots",line:"Run a show of four or more items where every item draws at least 60."},
 {id:"TALK_IS_MONEY",title:"Talk is money",line:"Put on an angle that draws a crowd response of 75 or more."},
 {id:"TWO_GOOD_MATCHES",title:"Wrestling first",line:"Deliver two matches rated three and a half stars or better on one show."},
 {id:"STRONG_OPENER",title:"Hot opener",line:"Open a show with an item that draws a crowd response of 70 or more."},
] as const;
export type BookersChallengeId=typeof BOOKERS_CHALLENGES[number]["id"];
export const BOOKERS_CHALLENGE_BONUS=50;

/** Week index is (year-1)*52+week-1. 5 and 6 are coprime, so six weeks in a
 * row cover every challenge once before any repeats. */
export function bookersChallengeIndex(weekIndex:number){
 return ((weekIndex*5+2)%BOOKERS_CHALLENGES.length+BOOKERS_CHALLENGES.length)%BOOKERS_CHALLENGES.length;
}
export function bookersChallenge(year:number,week:number){
 return BOOKERS_CHALLENGES[bookersChallengeIndex((year-1)*52+week-1)]!;
}
