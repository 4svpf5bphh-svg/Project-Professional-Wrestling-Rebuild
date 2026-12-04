export const backstageCurveballChoices={
 CHANT:{label:"Give them microphone time",
  terms:"Book a promo or interview with this wrestler. A crowd response of 62 or better earns 1 morale."},
 MENTOR:{label:"Try the pairing",
  terms:"Book both wrestlers in the same match. Execution of 68 or better earns the prospect 1 morale."},
 SPONSOR_OFFER:{label:"Commit a TV promo",
  terms:"Give a promo or interview time on a qualifying TV broadcast. A segment crowd response of 55 or better earns $750 while the current sponsor deal is active."},
 SPONSOR_CONFLICT:{label:"Offer a stronger TV spot",
  terms:"Give a promo or interview time on a qualifying TV broadcast. A segment crowd response of 68 or better earns $250 while the current sponsor deal is active."},
 AVAILABILITY:{label:"Give them a week away",
  terms:"Keep the wrestler off camera for a completed show week to earn 1 morale. Medical clearance stays on its recorded schedule."},
 TRAVEL:{label:"Rework the card",
  terms:"The wrestler is unavailable for live appearances this week after an away-event travel disruption. Rebook with available talent; return is automatic next week."},
 WELLNESS:{label:"Suspend for this week",
  terms:"Suspend for the current week with guaranteed pay intact, or select the displayed capped fine instead. No automatic title change."},
 TAG_BREAKOUT:{label:"Give the team another outing",
  terms:"Book them as teammates. Certified tag execution of 68 or better earns each 1 morale."},
 MIC_BREAKOUT:{label:"Build on the character moment",
  terms:"Book a video package, interview or promo featuring the wrestler. A crowd response of 62 or better earns 1 morale."},
 HEEL_BUZZ:{label:"Keep the villain in the spotlight",
  terms:"Book another promo or interview featuring the wrestler. A response of 65 or better earns 1 morale. Alignment does not change automatically."},
 VETERAN_OFFER:{label:"Give them time with the veteran",
  terms:"Book both in the same match. Execution of 68 or better earns the prospect 1 morale."},
 TENSION:{label:"Try another tag match",
  terms:"Book them as teammates. Execution of 68 or better earns 1 morale for each wrestler."},
 MEDIA_APPEARANCE:{label:"Accept the outside shoot",
  terms:"Give them the week for the shoot to earn up to 1.25 Recognition. They will be unavailable for live bookings. A short interview on your own show keeps them available and can earn up to 0.45 Recognition."},
} as const;
export type BackstageCurveballKind=keyof typeof backstageCurveballChoices;
export type BackstageCurveballStatus="PENDING"|"COMMITTED"|"DECLINED"|"DELIVERED"|"MISSED"|"EXPIRED";
export type BackstageCurveballResponse="COMMIT"|"PASS"|"NEGOTIATE";

export function sponsorCurveballAmount(agreedIncome:number,gateRevenue:number):number{
 return Math.min(7500,Math.max(600,Math.round(Math.max(0,agreedIncome)*.16+Math.max(0,gateRevenue)*.02)));
}
