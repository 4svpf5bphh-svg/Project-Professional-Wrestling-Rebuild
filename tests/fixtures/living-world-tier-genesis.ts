import type {OriginalGenesisSource} from "../../src/domain/original-genesis-projection.js";

// Synthetic contrasts for the same eight rival slots and 643-person market.
// Values are fixture inputs for comparisons, not proposed balance constants.
const companyInputs=[
 {cash:5_000_000,roster:40,reach:90,media:300_000,sponsor:25_000,overhead:60_000,guarantee:10_000,appearance:4500},
 {cash:1_650_000,roster:32,reach:68,media:110_000,sponsor:12_000,overhead:27_000,guarantee:4400,appearance:2400},
 {cash:1_200_000,roster:28,reach:60,media:80_000,sponsor:10_000,overhead:22_000,guarantee:3700,appearance:1900},
 {cash:525_000,roster:22,reach:38,media:23_000,sponsor:4500,overhead:9500,guarantee:1400,appearance:950},
 {cash:350_000,roster:20,reach:30,media:14_000,sponsor:3100,overhead:7200,guarantee:1000,appearance:750},
 {cash:170_000,roster:17,reach:18,media:4500,sponsor:1300,overhead:3600,guarantee:450,appearance:400},
 {cash:145_000,roster:16,reach:14,media:2500,sponsor:950,overhead:2700,guarantee:320,appearance:320},
 {cash:98_000,roster:15,reach:10,media:1200,sponsor:650,overhead:2000,guarantee:230,appearance:250},
] as const;

export function applyLivingWorldTierFixture(fixture:OriginalGenesisSource){
 for(const [index,promotion] of fixture.promotions.entries()){
  const input=companyInputs[index]!;
  Object.assign(promotion,{cash:input.cash,mediaReach:input.reach,
   weeklyMediaIncome:input.media,weeklySponsorIncome:input.sponsor,weeklyFixedOverhead:input.overhead});
 }
 fixture.contracts=fixture.contracts.flatMap((deal,index)=>{
  const company=index%companyInputs.length,slot=Math.floor(index/companyInputs.length);
  const input=companyInputs[company]!;
  if(slot>=input.roster)return [];
  const exclusive=deal.family==="EXCLUSIVE"&&company<3;
  return [{...deal,family:exclusive?"EXCLUSIVE":"LIMITED_NON_EXCLUSIVE",
   exclusivity:exclusive?"EXCLUSIVE":"NON_EXCLUSIVE",datesUsed:0,
   dateEntitlement:exclusive?32:8+slot%5,
   endDate:{year:1,week:18+slot%19,day:7},
   weeklyGuarantee:exclusive?input.guarantee:Math.round(input.guarantee*.28),
   appearanceFee:exclusive?0:input.appearance,
   roleExpectation:slot<4?"MAIN_EVENT":slot<10?"FEATURED":"REGULAR",
   creativeControl:exclusive?"CONSULTATION":"NONE"}];
 });
 for(const market of fixture.promotionMarketStates){
  const company=Number(market.promotionId.split("-")[1]);
  const reach=companyInputs[company]!.reach;
  const home=fixture.promotions[company]!.homeMarketId===market.marketId;
  Object.assign(market,{awareness:Math.round(reach*(home?1:.55)),
   liveStrength:Math.round(reach*(home?.92:.45)),loyalty:Math.round(reach*(home?.76:.35))});
 }
 const venueScales=[
  {capacity:350,cost:900,prestige:28,suitability:42},
  {capacity:1100,cost:3500,prestige:43,suitability:60},
  {capacity:3400,cost:12_000,prestige:63,suitability:78},
  {capacity:11_000,cost:46_000,prestige:83,suitability:94},
 ];
 for(const [index,venue] of fixture.venues.entries()){
  const scale=venueScales[Math.floor(index/4)]!;
  Object.assign(venue,{capacity:scale.capacity,weeklyHireCost:scale.cost,
   prestige:scale.prestige,productionSuitability:scale.suitability});
 }
}
