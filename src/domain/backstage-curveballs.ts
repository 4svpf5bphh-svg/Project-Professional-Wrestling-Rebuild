export const backstageCurveballChoices={
 CHANT:{label:"Give them microphone time",
  terms:"Give them a promo or interview. If the crowd gets behind it (62+ response), their name and momentum grow.",
  outcome:"The chant carried into the promo, and the crowd is starting to know their name."},
 MENTOR:{label:"Try the pairing",
  terms:"Put them in the same match. If it's a good one (68+ execution), both leave happier.",
  outcome:"Both wrestlers got something out of the pairing and the locker room noticed."},
 SPONSOR_OFFER:{label:"Commit a TV promo",
  terms:"Give them a promo or interview on TV. If it lands (55+ crowd response), the sponsor pays $750 while the deal runs."},
 SPONSOR_CONFLICT:{label:"Offer a stronger TV spot",
  terms:"Give them a promo or interview on TV. If it lands well (68+ crowd response), the sponsor pays $250 while the deal runs."},
 AVAILABILITY:{label:"Give them a week away",
  terms:"Leave them off this week's show. A full week at home eases their fatigue and lifts their mood. Any injury still heals on the doctor's timetable.",
  outcome:"They had the week at home and came back fresher. Any injury is still on the doctor's timetable."},
 TRAVEL:{label:"Rework the card",
  terms:"The wrestler is unavailable for live appearances this week after an away-event travel disruption. Rebook with available talent; return is automatic next week."},
 WELLNESS:{label:"Suspend for this week",
  terms:"A suspension takes the wrestler off live cards for this week with their guaranteed pay intact."},
 TAG_BREAKOUT:{label:"Give the team another outing",
  terms:"Team them up again. If the match is good (68+ execution), both get a lift in mood and momentum.",
  outcome:"The tag team clicked again, and both wrestlers have momentum."},
 MIC_BREAKOUT:{label:"Build on the character moment",
  terms:"Follow it up with a video package, interview or promo. If the crowd responds (62+), the character and their name both grow.",
  outcome:"The audience bought the follow-up. The character is connecting."},
 HEEL_BUZZ:{label:"Keep the villain in the spotlight",
  terms:"Give them another promo or interview. If the crowd reacts (65+), the character gains heat and momentum.",
  outcome:"The follow-up worked. The character has more heat and momentum."},
 VETERAN_OFFER:{label:"Give them time with the veteran",
  terms:"Put the veteran and the prospect in the same match. If it's a good one (68+ execution), both are happier and the prospect learns from it.",
  outcome:"The prospect learned a lot from a night in the ring with the veteran."},
 TENSION:{label:"Try another tag match",
  terms:"Team them up and aim for a good match (68+ execution) to rebuild their confidence. Or give them separate matches on the same show for some space.",
  outcome:"The tag match went to plan. How they get on from here depends on their work together."},
 MEDIA_APPEARANCE:{label:"Accept the outside shoot",
  terms:"Let them do the shoot this week and their name will grow, but they miss your show. Or book a short interview on your own show instead: they stay available, with a smaller boost."},
} as const;
export type BackstageCurveballKind=keyof typeof backstageCurveballChoices;
export type BackstageCurveballStatus="PENDING"|"COMMITTED"|"DECLINED"|"DELIVERED"|"MISSED"|"EXPIRED";
export type BackstageCurveballResponse="COMMIT"|"PASS"|"NEGOTIATE";

export const backstageCurveballReactions={
 BOOKING_PROMISE:"This also keeps a promise you already made them, so that promise gets the credit.",
 PROMISE_STRAIN:"An earlier broken promise tempered their response to this follow-up.",
 EMERGING_PROFILE:"This extra attention mattered to a prospect who values exposure.",
 ESTABLISHED_PROFILE:"The follow-up reinforced an established profile, with less room to gain recognition.",
 MENTORSHIP:"The veteran had asked to mentor this prospect. Working together mattered to them.",
 LOYALTY:"The follow-through mattered to a wrestler who values loyalty and already trusts this promotion.",
 RECOVERY:"The week off helped more because they were carrying higher fatigue.",
} as const;
export type BackstageCurveballReaction=keyof typeof backstageCurveballReactions;

export const originalCurveballTerms:Partial<Record<BackstageCurveballKind,string>>={
 CHANT:"Give them a promo or interview. If it lands (62+), they're happier.",
 MENTOR:"Put them in the same match. If it's a good one (68+), the prospect is happier.",
 AVAILABILITY:"Leave them off a show week and they'll be happier. Any injury still heals on the doctor's timetable.",
 TAG_BREAKOUT:"Team them up. If it's a good match (68+), both are happier.",
 MIC_BREAKOUT:"Give them a video package, interview or promo. If it lands (62+), they're happier.",
 HEEL_BUZZ:"Give them a promo or interview. If it lands (65+), they're happier.",
 VETERAN_OFFER:"Put them in the same match. If it's a good one (68+), the prospect is happier.",
 TENSION:"Team them up for a good match (68+), or give them separate matches on the same show. Either way, both are happier.",
};

export function sponsorCurveballAmount(agreedIncome:number,gateRevenue:number):number{
 return Math.min(7500,Math.max(600,Math.round(Math.max(0,agreedIncome)*.16+Math.max(0,gateRevenue)*.02)));
}
