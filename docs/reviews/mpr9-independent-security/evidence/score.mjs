// Change only the receipt identity within each pair of synthetic contract scores.
import {marketOfferScore} from '../../../../src/domain/market-offer-score.ts'
const person={recognition:85,popularity:80,inRingQuality:85,matchCraft:85,presentation:90,stamina:80,
 fatigue:0,careerStage:"PRIME",morale:80,priorities:{money:60,role:10,prestige:10,schedule:10,loyalty:5,exposure:5}}
const terms={family:"LIMITED_NON_EXCLUSIVE",roleExpectation:"MAIN_EVENT",creativeControl:"CONSULTATION",
 startWeekIndex:0,termWeeks:13,dateEntitlement:5,weeklyGuarantee:8000,appearanceFee:5000,signingBonus:4000}
for (const activeExclusive of [false,true]){
 const scores=["fixture-one","fixture-two"].map(offerId=>marketOfferScore(person,terms,{
  personId:"sample",promotionId:"independent-0",offerId,seed:"20261019",tier:"INDEPENDENT",
  mediaReach:30,trust:50,prior:false,renewal:false,philosophy:null,activeExclusive,sameCircuit:false}))
 console.log({activeExclusive,scores})
}
