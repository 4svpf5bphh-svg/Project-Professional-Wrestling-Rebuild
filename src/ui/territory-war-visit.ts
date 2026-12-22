/** Home's road week opens Territories on the map instead of the markets. */
let waiting=false;
export const rememberTerritoryWarVisit=()=>{waiting=true;};
export const takeTerritoryWarVisit=()=>{const visit=waiting;waiting=false;return visit;};
