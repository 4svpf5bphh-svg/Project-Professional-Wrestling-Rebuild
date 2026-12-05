export const backstageCurveballChoices={
 CHANT:{label:"Give them microphone time",
  terms:"Give the wrestler a promo or interview slot. A response of 62 or better can build recognition and momentum.",
  outcome:"The chant carried into the promo. Recognition and momentum rose within their usual limits."},
 MENTOR:{label:"Try the pairing",
  terms:"Spend an appearance on each wrestler in the same match. Execution of 68 or better lifts both wrestlers’ morale.",
  outcome:"Both wrestlers earned goodwill from the pairing. Career project and Dojo milestones use their existing evidence."},
 SPONSOR_OFFER:{label:"Commit a TV promo",
  terms:"Give a promo or interview time on a qualifying TV broadcast. A segment crowd response of 55 or better earns $750 while the current sponsor deal is active."},
 SPONSOR_CONFLICT:{label:"Offer a stronger TV spot",
  terms:"Give a promo or interview time on a qualifying TV broadcast. A segment crowd response of 68 or better earns $250 while the current sponsor deal is active."},
 AVAILABILITY:{label:"Give them a week away",
  terms:"Give up their live appearance for a completed show week. A full week away can ease up to 3 fatigue and improve morale. Medical clearance follows the recorded schedule.",
  outcome:"The wrestler got the week off. Rest reduced fatigue where present, and medical clearance follows the recorded schedule."},
 TRAVEL:{label:"Rework the card",
  terms:"The wrestler is unavailable for live appearances this week after an away-event travel disruption. Rebook with available talent; return is automatic next week."},
 WELLNESS:{label:"Suspend for this week",
  terms:"A suspension takes the wrestler off live cards for this week with their guaranteed pay intact."},
 TAG_BREAKOUT:{label:"Give the team another outing",
  terms:"Use two appearances on another outing as teammates. Certified tag execution of 68 or better can lift both wrestlers’ morale and momentum.",
  outcome:"The certified tag outing gave both wrestlers a momentum boost."},
 MIC_BREAKOUT:{label:"Build on the character moment",
  terms:"Use a video package, interview or promo to follow up. A response of 62 or better can improve character reception and recognition.",
  outcome:"The audience responded to the follow-up. The wrestler gained character reception and recognition within their usual limits."},
 HEEL_BUZZ:{label:"Keep the villain in the spotlight",
  terms:"Give the wrestler another promo or interview slot. A response of 65 or better can build character reception and momentum in their current role.",
  outcome:"The follow-up built momentum and character reception for the wrestler in their current alignment."},
 VETERAN_OFFER:{label:"Give them time with the veteran",
  terms:"Use a veteran appearance and a prospect slot in the same match. Execution of 68 or better improves morale and can give the prospect up to 0.6 match craft when they have no active project or Dojo credit.",
  outcome:"The pairing delivered a useful session. Standalone match craft was eligible where the prospect had no career project or Dojo credit."},
 TENSION:{label:"Try another tag match",
  terms:"Try them as teammates at 68 execution or better to rebuild confidence through their normal match work. Separate outings on the same show give the pair space and can restore a little working trust.",
  outcome:"The tag trial was delivered at the agreed standard. Their normal certified tag work determines the working relationship."},
 MEDIA_APPEARANCE:{label:"Accept the outside shoot",
  terms:"Give them the week for the shoot to earn up to 1.25 Recognition. They will be unavailable for live bookings. A short interview on your own show keeps them available and can earn up to 0.45 Recognition."},
} as const;
export type BackstageCurveballKind=keyof typeof backstageCurveballChoices;
export type BackstageCurveballStatus="PENDING"|"COMMITTED"|"DECLINED"|"DELIVERED"|"MISSED"|"EXPIRED";
export type BackstageCurveballResponse="COMMIT"|"PASS"|"NEGOTIATE";

export const backstageCurveballReactions={
 BOOKING_PROMISE:"This appearance also answers an existing booking promise. That promise carries the morale credit.",
 PROMISE_STRAIN:"An earlier broken promise tempered their response to this follow-up.",
 EMERGING_PROFILE:"This extra attention mattered to a prospect who values exposure.",
 ESTABLISHED_PROFILE:"The follow-up reinforced an established profile, with less room to gain recognition.",
 MENTORSHIP:"The veteran had asked to mentor this prospect. Working together mattered to them.",
 LOYALTY:"The follow-through mattered to a wrestler who values loyalty and already trusts this promotion.",
 RECOVERY:"The week off helped more because they were carrying higher fatigue.",
} as const;
export type BackstageCurveballReaction=keyof typeof backstageCurveballReactions;

export const originalCurveballTerms:Partial<Record<BackstageCurveballKind,string>>={
 CHANT:"Book a promo or interview featuring this wrestler. A response of 62 or better earns 1 morale.",
 MENTOR:"Book them in the same match. Execution of 68 or better earns the prospect 1 morale.",
 AVAILABILITY:"Keep the wrestler off camera for a completed show week to earn 1 morale. Medical clearance follows its recorded schedule.",
 TAG_BREAKOUT:"Book them as teammates. Execution of 68 or better earns each 1 morale.",
 MIC_BREAKOUT:"Book a video package, interview or promo with a response of 62 or better to earn 1 morale.",
 HEEL_BUZZ:"Book a promo or interview with a response of 65 or better to earn 1 morale.",
 VETERAN_OFFER:"Book them in the same match. Execution of 68 or better earns the prospect 1 morale.",
 TENSION:"Book them as teammates at 68 execution or better, or give them separate appearances on the same show. Either earns each wrestler 1 morale.",
};

export function sponsorCurveballAmount(agreedIncome:number,gateRevenue:number):number{
 return Math.min(7500,Math.max(600,Math.round(Math.max(0,agreedIncome)*.16+Math.max(0,gateRevenue)*.02)));
}
