import {test} from "node:test";
import assert from "node:assert/strict";
import {syntheticResultsSurface,syntheticRoutineDialogueSurface,syntheticComplexDialogueSurface,syntheticStaffSurface,syntheticPublicMediaSurfaces} from "../scripts/mpr5b-synthetic-fixtures.js";
import {wrestlerVoiceDirection} from "../src/domain/wrestler-editorial-voice.js";

// Exact owner-returned synthetic playground samples, 2026-12-07.
// Reported time/token pairs: Results 18.2s/435; routine 3.7s/1720;
// complex 8.5s/174; staff 12.5s/380; media 10.8s/576.
// Token categories were not supplied and are not comparable billing evidence.
// No secrets, actual save data or provider dispatch in these tests.
const samples={
  "results": {
    "showHeadline": "Omega Wins, but MJF Survives the One Winged Angel",
    "opening": "CWA Weekly delivered a demanding singles contest with one extraordinary interruption to expectations: MJF survived Kenny Omega’s best-known weapon. The strongly responsive crowd had plenty to reward across 27 minutes, and the result required more than that remarkable near-fall.",
    "closing": "Omega earned the victory; MJF supplied the moment that will keep people talking. Crucially, the match offered both—a startling escape and a conclusive result—without needing outside interference to manufacture its drama.",
    "slots": {
      "card_0": {
        "headline": "MJF Escapes at Two; Omega Still Earns Three",
        "recap": "For 27 minutes, Kenny Omega’s measured control met MJF’s urgent resistance, with neither a championship nor outside involvement needed to give the contest weight. Omega’s patient pressure and MJF’s determination made this a strong exchange rather than merely a wait for the big move. Then Omega hit the One Winged Angel—and MJF kicked out at two. That was the extraordinary wrinkle: MJF survived the cover, not the match. With the crowd responding strongly, the bout still had to establish a winner beyond its most startling moment. Omega later secured a separate clean cover that held for three. No shortcut, no disputed officiating, and no mistaking the earlier two-count for the finish. Excellent wrestling, with MJF’s resistance making Omega work for a victory that felt properly earned."
      }
    }
  },
  "routine": {
    "m0": "Four weeks on the sidelines makes it hard to sharpen what I'm working on. I know I still have plenty to learn, but I can't prove or improve my craft from the back—give me a spot on the card.",
    "r1": "Appreciate you hearing me out on Leo. The crowd was solid for our segment on CWA Weekly, so keep putting us together and I'll make sure he levels up—and makes us both look good doing it.",
    "r2": "Did you hear that crowd during my win over The Miz on CWA Weekly? That energy is exactly why I want to sit down—I've got a real idea for where to take this next, and I'm ready to pitch it when we talk."
  },
  "complex": {
    "r0": "Fair enough. That crowd on CWA Weekly told me they’re still with me. I’ll keep earning my way toward Gunther and the CWA World Championship.",
    "r1": "You promised me a segment, and you didn't deliver. We can talk, but don't mistake a conversation for a clean slate—I won't forget it.",
    "m2": "Three losses lately. I can take a loss; what I need is a reason this rivalry with Bron Breakker is worth my spotlight. Where exactly is this story taking me?",
    "r3": "I'm willing to entertain a new direction, darling, but I need more than a dramatic wave toward the wardrobe. Put a specific character proposal below, and I'll decide whether the role suits me."
  },
  "staff": {
    "staff-CREATIVE": {
      "choice": 1,
      "opinion": "I see more runway in unresolved motives than another collision; preserving anticipation could give The Lottery a sharper emotional edge."
    },
    "staff-TALENT_MANAGER": {
      "choice": 1,
      "opinion": "I would weigh a shorter commitment cautiously; the current squeeze makes flexibility attractive, but Samoa Joe's demands remain decisive."
    },
    "staff-MEDICAL": {
      "choice": 0,
      "opinion": "I would put documented limits ahead of presentation choices; fatigue makes assumptions about AJ Styles' physical workload particularly unwise."
    }
  },
  "media": {
    "s0": {
      "headline": "Undertaker Ends Gunther’s Reign",
      "commentary": "The Undertaker pinned Gunther in 17 minutes at The Lottery to win the CWA World Championship, ending Gunther’s 31-week reign. Chaotic Wrestling Alliance now has a champion whose victory came decisively over its established standard-bearer, making the title picture feel newly defined rather than merely rearranged.",
      "fan1": "Undertaker beating Gunther in 17 minutes is clean, but CWA should explain how that result reshapes its championship hierarchy.",
      "fan2": "Gunther held CWA together for 31 weeks, then Undertaker arrived and filed the whole reign under ‘delete.’ Lovely.",
      "reply": "That “championship hierarchy” was settled by the pinfall: Undertaker beat Gunther clean at The Lottery.",
      "fan3": "Gunther’s 31-week CWA reign lasted longer than most people’s patience with championship briefings.",
      "fan4": "The Undertaker winning the CWA title made The Lottery feel huge; Gunther finally looked human.",
      "wrestler": null
    },
    "s1": {
      "headline": "Gunther and Truth: Odd Pair?",
      "commentary": "R-Truth misread Gunther’s championship briefing in a backstage segment at The Lottery, prompting jokes about an unlikely Chaotic Wrestling Alliance pairing. Could the purist and the joker share a corner? The contrast is entertaining on paper, though CWA has presented only the misunderstanding, not a team.",
      "fan1": "Gunther and R-Truth have opposite ring priorities; CWA would need more than one briefing mix-up to sell a partnership.",
      "fan2": "A Gunther and R-Truth team could turn CWA’s driest championship briefing into required viewing, which is frankly suspicious.",
      "reply": "CWA needs a satisfying reason for Gunther and R-Truth to unite, but the contrast alone has real comic potential.",
      "wrestler": null
    }
  }
};

test("MPR5B playground Results: preserve certified singles kickout without requiring identical wording",()=>{
 const surface=syntheticResultsSurface();
 const checked=surface.validate(JSON.stringify(samples.results));
 assert.equal(checked.rawAccepted,true);
 assert.ok(checked.review);
 const copy=checked.review;
 assert.equal(copy.slots[0]!.recap,samples.results.slots.card_0.recap);
 for(const change of [
  "Then MJF hit the One Winged Angel—and Omega kicked out at two.",
  "Then Omega hit the One Winged Angel—and MJF kicked out at three.",
  "Then Omega hit the One Winged Angel—and MJF kicked out at two. Omega hit a powerbomb for the win."
 ]){
  const bad=structuredClone(samples.results);
  bad.slots.card_0.recap=bad.slots.card_0.recap.replace("Then Omega hit the One Winged Angel—and MJF kicked out at two.",change);
  assert.equal(surface.validate(JSON.stringify(bad)).rawAccepted,false,change);
 }
 const colour=structuredClone(samples.results);
 colour.slots.card_0.recap="Omega hit a powerbomb. MJF rolled clear and shook his head. "+colour.slots.card_0.recap;
 assert.equal(surface.validate(JSON.stringify(colour)).rawAccepted,true);
 const bad=structuredClone(samples.results);
 bad.showHeadline="Omega Survives the One Winged Angel";
 assert.equal(surface.validate(JSON.stringify(bad)).rawAccepted,false);
});

test("MPR5B playground routine and complex correspondence preserves the submitted messages",()=>{
 const routine=syntheticRoutineDialogueSurface().validate(samples.routine);
 const complex=syntheticComplexDialogueSurface().validate(samples.complex);
 assert.deepEqual(routine.rejected,{});
 assert.deepEqual(complex.rejected,{});
 assert.deepEqual(routine.accepted,samples.routine);
 assert.deepEqual(complex.accepted,{...samples.complex,
  r3:samples.complex.r3.replace("character proposal below","character proposal")});
 assert.match(wrestlerVoiceDirection("syn-truth","R-Truth","COMEDY"),/playful/);
 assert.equal(wrestlerVoiceDirection("syn-truth","R Truth","COMEDY"),wrestlerVoiceDirection("syn-truth","R-Truth","COMEDY"));
});

test("MPR5B playground staff advice preserves all three recommendations",()=>{
 const surface=syntheticStaffSurface();
 const items=surface.validate(samples.staff);
 assert.equal(items.length,3);
 for(const item of items){
  const expected=samples.staff[item.key as keyof typeof samples.staff];
  const anchor=surface.anchors.find(a=>a.key===item.key)!;
  assert.equal(item.opinion,expected.opinion);
  assert.equal(item.suggestion,anchor.options[expected.choice]);
 }
});

test("MPR5B playground media rejects unverified clean finish without discarding the edition",()=>{
 const media=syntheticPublicMediaSurfaces();
 const result=media.validate(samples.media);
 const official=result.copy[media.stories[0]!.id]!;
 const dirt=result.copy[media.stories[1]!.id]!;
 assert.ok(official&&dirt);
 assert.equal(official.commentary,samples.media.s0.commentary);
 assert.equal(dirt.commentary,samples.media.s1.commentary);
 assert.equal(official.fans?.[0],null);
 assert.equal(official.fans?.[2],null);
 assert.equal(result.fields["fan1.UNVERIFIED_FINISH_QUALIFIER"],1);
 assert.equal(result.fields["reply.UNVERIFIED_FINISH_QUALIFIER"],1);
 assert.equal(official.fans?.[1],samples.media.s0.fan2);
});
