/** Every other week is a road week for everyone, however often their own show
 * runs. It lands between shows for anyone on every other week. */
export const isRoadWeek=(weekIndex:number)=>weekIndex%2===1;
