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
 TENSION:{label:"Try another tag match",
  terms:"Book them as teammates. Execution of 68 or better earns 1 morale for each wrestler."},
} as const;
export type BackstageCurveballKind=keyof typeof backstageCurveballChoices;
export type BackstageCurveballStatus="PENDING"|"COMMITTED"|"DECLINED"|"DELIVERED"|"MISSED"|"EXPIRED";
