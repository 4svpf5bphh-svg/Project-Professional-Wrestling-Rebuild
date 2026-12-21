/** Story Blueprints guide authorship; they do not create a booked fact,
 * outcome, medical effect, relationship or alignment. All suggested scenes
 * reuse the original, validated segment catalogue and current Card Editor.
 * No extra RPC/Neon row/Groq call for this library. */
import type {SegmentKind} from "../simulation/legacy/show-segments.js";
import type {MatchIntent} from "../simulation/legacy/types.js";
import type {ProgrammePayoff} from "./programme-finales.js";
import type {MatchStakesKind} from "./match-stakes.js";
import type {AngleScene} from "./angle-scene.js";

export type BlueprintFamily="RISE"|"FALL"|"RELATIONSHIPS"|"CONFLICT";
export const BLUEPRINT_ACTS={SETUP:"Setup",BUILD:"Build",TWIST:"Twist",PAYOFF:"Payoff"} as const;
export type BlueprintAct=keyof typeof BLUEPRINT_ACTS;
interface BlueprintBeatCopy {
 id:string;title:string;pitch:string;aiGuardrail:string;act:BlueprintAct;
 alternatives?:readonly {kind:SegmentKind;purpose:AngleScene["purpose"]}[];
}
export interface BlueprintSegmentBeat extends BlueprintBeatCopy {
 type:"SEGMENT";kind:SegmentKind;purpose:AngleScene["purpose"];
}
export interface BlueprintMatchBeat extends BlueprintBeatCopy {
 type:"MATCH";intent:MatchIntent;stakes?:MatchStakesKind|"CONTENDER";
}
export type StoryBlueprintBeat=BlueprintSegmentBeat|BlueprintMatchBeat;
export interface StoryBlueprint {
 id:string;family:BlueprintFamily;name:string;description:string;
 motivation:string;desiredFeeling:string;
 recommendedWeeks:readonly [min:number,max:number];
 recommendedFinales:readonly ProgrammePayoff[];
 beats:readonly StoryBlueprintBeat[];
}
const beat=(act:BlueprintAct,id:string,title:string,aiGuardrail:string,
 kind:SegmentKind,purpose:AngleScene["purpose"],pitch:string,
 alternatives?:BlueprintSegmentBeat["alternatives"]):BlueprintSegmentBeat=>
 ({type:"SEGMENT",act,id,title,aiGuardrail,kind,purpose,pitch,...(alternatives?{alternatives}:{})});
const match=(act:"BUILD"|"PAYOFF",id:string,title:string,aiGuardrail:string,
 intent:MatchIntent,pitch:string,alternatives?:BlueprintMatchBeat["alternatives"],
 stakes?:BlueprintMatchBeat["stakes"]):BlueprintMatchBeat=>
 ({type:"MATCH",act,id,title,aiGuardrail,intent,pitch,...(alternatives?{alternatives}:{}),...(stakes?{stakes}:{})});
export const blueprintSegmentOptions=(beat:StoryBlueprintBeat)=>[
 ...(beat.type==="SEGMENT"?[{kind:beat.kind,purpose:beat.purpose}]:[]),...(beat.alternatives??[]),
];
export function matchesBlueprintBeat(beat:StoryBlueprintBeat,
 slot:{kind:string;segmentKind?:string|null;scenePurpose?:string|null;matchIntent?:string|null;matchStakes?:string|null}):boolean{
 if(slot.kind==="MATCH")return beat.type==="MATCH"&&beat.intent===slot.matchIntent&&
  (!beat.stakes||beat.stakes===slot.matchStakes);
 return slot.kind==="SEGMENT"&&blueprintSegmentOptions(beat).some(option=>
  option.kind===slot.segmentKind&&option.purpose===slot.scenePurpose);
}

export const STORY_BLUEPRINTS=[
 {id:"UNDERDOG",family:"RISE",name:"The Underdog",description:"Earn an opportunity against impossible odds.",
  motivation:"Prove they belong",desiredFeeling:"Sympathy and hope",recommendedWeeks:[4,6],
  recommendedFinales:["DECISIVE_MATCH","FINAL_CHAPTER"],beats:[
   beat("SETUP","struggle","Show the struggle","Explain a real setback without inventing a previous loss.","INTERVIEW","BUILD_CHARACTER","Give the underdog a microphone to explain what has held them back."),
   beat("BUILD","defy","Stand up to the obstacle","Put pressure on a genuine opposing wrestler.","CONFRONTATION","BUILD_RIVALRY","Put the underdog face to face with the wrestler standing in their way."),
   match("BUILD","test-the-underdog","Give the underdog a test","Use an eligible opponent and a booker-selected outcome.","PROTECTIVE","Book their first real test and give the crowd a reason to believe."),
   beat("BUILD","chance","Demand a chance","Issue a challenge, never automatically create the match.","CHALLENGE","PROVE_POINT","Have the underdog call for the match that could prove they belong."),
   match("PAYOFF","earn-the-chance","Find out if they belong","Leave the outcome with the manager.","EPIC","Give the underdog the match they have spent weeks asking for.",[
    {kind:"CELEBRATION",purpose:"CELEBRATE_SUCCESS"},{kind:"INTERVIEW",purpose:"REVEAL_MOTIVATION"}])]},
 {id:"TITLE_CHASE",family:"RISE",name:"Road to the Championship",description:"A patient pursuit of a legitimate title opportunity.",
  motivation:"Earn a championship opportunity",desiredFeeling:"Anticipation",recommendedWeeks:[6,10],
  recommendedFinales:["TITLE_SHOWDOWN","DECISIVE_MATCH"],beats:[
   beat("SETUP","stakes","State the ambition","Speak about the title without claiming a match is signed.","INTERVIEW","TARGET_CHAMPIONSHIP","Have the contender explain why they are coming for the championship."),
   beat("BUILD","challenge","Make the challenge","Ask for an actual bout; managers must separately book it.","CHALLENGE","TARGET_CHAMPIONSHIP","Let the contender put the challenge to the champion in public."),
   match("BUILD","prove-the-claim","Prove the claim in the ring","Use a non-title match unless the booker selects a valid defence.","COMPETITIVE","Book a test between the sides while the title is still out of reach."),
   beat("BUILD","build","Build anticipation","Tease the forthcoming moment without claiming a win.","VIDEO_PACKAGE","BUILD_ANTICIPATION","Show why the championship meeting matters to both wrestlers."),
   match("PAYOFF","championship-meeting","Book the championship meeting","Any title must be defended under existing rules.","EPIC","Put the contender across the ring from the champion when the fight is ready.")]},
 {id:"REDEMPTION",family:"RISE",name:"Redemption Arc",description:"Rebuild trust after a genuine failure or past action.",
  motivation:"Make amends",desiredFeeling:"Gradually earned respect",recommendedWeeks:[6,10],
  recommendedFinales:["FINAL_CHAPTER"],beats:[
   beat("SETUP","own","Own the past","Explain motivation; only reference certified history.","PROMO","REVEAL_MOTIVATION","Give the wrestler a microphone to own what went wrong."),
   beat("BUILD","help","Do the right thing","Book a rescue, not an imagined act of heroism.","RESCUE","EARN_TRUST","Have the wrestler step in when someone else is being attacked."),
   match("BUILD","earn-a-second-look","Earn a second look","Let the manager decide whether the wrestler succeeds.","STORY","Book a match where their choices can earn back some trust."),
   beat("BUILD","face","Face the consequences","Confront someone legitimately affected.","CONFRONTATION","BUILD_RIVALRY","Bring the wrestler face to face with someone they need to answer."),
   beat("PAYOFF","show-the-change","Show what changed","Only reference certified actions.","PROMO","MAKE_STATEMENT","Give the wrestler the microphone to say what they do differently now.")]},
 {id:"LOSING_STREAK",family:"RISE",name:"Comeback from Defeat",description:"A losing wrestler searches for a turning point.",
  motivation:"Rebuild confidence",desiredFeeling:"Concern turning to belief",recommendedWeeks:[4,6],
  recommendedFinales:["DECISIVE_MATCH"],beats:[
   beat("SETUP","reflect","Admit frustration","Only count actual certified losses.","INTERVIEW","BUILD_CHARACTER","Let the wrestler talk through the setbacks wearing them down."),
   beat("BUILD","rebuild","Show the work","Promote an upcoming return without claiming success.","VIDEO_PACKAGE","BUILD_ANTICIPATION","Show the wrestler getting ready for another chance."),
   match("BUILD","survive-the-test","See how they respond","Use certified losses as context and preserve the scripted finish.","STORY","Book a match that tests whether they can handle another setback."),
   beat("BUILD","prove","Ask for a test","Issue an on-screen challenge.","CHALLENGE","PROVE_POINT","Have the wrestler pick an opponent who can put the comeback to the test."),
   match("PAYOFF","turning-point","Book the turning point","Do not assume the first win has already happened.","EPIC","Give them the match that could finally turn their run around.")]},
 {id:"SLOW_BURN_VILLAIN",family:"FALL",name:"Slow-Burn Villain",description:"Resentment becomes selfishness before a deliberate turn.",
  motivation:"Feels overlooked or disrespected",desiredFeeling:"Unease turning to hostility",recommendedWeeks:[8,12],
  recommendedFinales:["FINAL_CHAPTER","FINAL_CONFRONTATION"],beats:[
   beat("SETUP","resent","Show signs of frustration","Voice a grievance without claiming a past relationship.","INTERVIEW","REVEAL_MOTIVATION","Give the overlooked wrestler a chance to say what has been bothering them."),
   beat("BUILD","line","Cross a line","Steal someone's spotlight without changing alignment.","INTERRUPTION","STEAL_SPOTLIGHT","Have the wrestler cut into a rival’s moment and take the attention for themselves."),
   match("BUILD","put-them-under-pressure","Put them under pressure","A match does not change alignment.","STORY","Give them a match where frustration can show through."),
   beat("TWIST","turn","Complete the transformation","Explicitly book a turn when the manager chooses.","TURN","REINVENT_CHARACTER","Let the wrestler show the crowd how far they are prepared to go."),
   beat("PAYOFF","answer-for-it","Make them answer for it","Keep consequences grounded in the certified show.","CONFRONTATION","BUILD_RIVALRY","Bring back someone they wronged and let them finally answer for it.")]},
 {id:"JEALOUSY",family:"FALL",name:"Jealousy and Obsession",description:"A competitor cannot bear another person's success.",
  motivation:"Craves another's spotlight",desiredFeeling:"Tension and frustration",recommendedWeeks:[4,6],
  recommendedFinales:["DECISIVE_MATCH","STIPULATION_SHOWDOWN"],beats:[
   beat("SETUP","grudge","Demand respect","Claim the spotlight is undeserved.","PROMO","DEMAND_RESPECT","Let the challenger tell the crowd why someone else is getting their spotlight."),
   beat("BUILD","interrupt","Steal the moment","Interrupt an actual rival's scene.","INTERRUPTION","HUMILIATE_TARGET","Have the challenger cut off the rival while the cameras are rolling."),
   match("BUILD","share-the-ring","Make them share the ring","Use signed, eligible opponents.","STORY","Make them share the ring before either gets the spotlight to themselves."),
   beat("TWIST","attack","Let jealousy explode","Book a real attack with a genuine target.","ATTACK","BUILD_RIVALRY","Book the moment when the challenger finally goes after their rival."),
   match("PAYOFF","settle-the-obsession","Settle the score in the ring","A decisive winner requires a certified finish.","EPIC","Give them the match where one of them finally owns the spotlight.")]},
 {id:"CORRUPTED_CHAMPION",family:"FALL",name:"Corrupted Champion",description:"Success feeds arrogance and moral compromise.",
  motivation:"Keep power at any cost",desiredFeeling:"Growing indignation",recommendedWeeks:[6,10],
  recommendedFinales:["TITLE_SHOWDOWN","DECISIVE_MATCH"],beats:[
   beat("SETUP","crown","Celebrate superiority","Self-congratulation without inventing a title reign.","CELEBRATION","ASSERT_DOMINANCE","Give the champion a celebration where they can make the night about themselves."),
   beat("BUILD","mock","Test a challenger","Make a challenge, not a predetermined win.","CHALLENGE","PROVE_POINT","Have the champion call out someone they believe they can beat."),
   match("BUILD","test-the-champion","Let a challenger test them","Use the championship only when an eligible defence is authored.","STORY","Let someone show the champion they are harder to beat than expected."),
   beat("TWIST","choose","Reveal their true colours","A turn must be booked and certified to change alignment.","TURN","SHOCK_AUDIENCE","Book the moment the champion shows what keeping power means to them."),
   match("PAYOFF","reckoning","Book the champion’s reckoning","Do not presume a new title holder.","EPIC","Give the champion a match where their grip on the top spot can slip.")]},
 {id:"DESCENT",family:"FALL",name:"Descent into Darkness",description:"A wrestler becomes increasingly volatile under pressure.",
  motivation:"Overcome frustration by any means",desiredFeeling:"Unpredictability",recommendedWeeks:[6,10],
  recommendedFinales:["BETRAYAL","FINAL_CHAPTER"],beats:[
   beat("SETUP","unease","Show the warning signs","Build a character without inventing mental illness.","VIDEO_PACKAGE","BUILD_CHARACTER","Show the wrestler’s growing fixation in a short video package."),
   beat("BUILD","explode","Confront the cause","A real face-to-face with no predetermined aftermath.","CONFRONTATION","BUILD_RIVALRY","Put the wrestler face to face with the person they blame."),
   match("BUILD","fight-the-frustration","Put the fixation to the test","No injury or alignment change follows from the suggestion alone.","STORY","Book the two sides in a match and let the frustration show."),
   beat("TWIST","lash","Lash out","Book a physical scene without assuming blood or injury.","ATTACK","HUMILIATE_TARGET","Have the wrestler go after the person at the centre of the grievance."),
   beat("PAYOFF","cross-the-line","Cross the line in public","Any change of alignment must be chosen and certified.","TURN","SHOCK_AUDIENCE","Let everyone see who this wrestler has become.")]},
 {id:"BETRAYAL",family:"RELATIONSHIPS",name:"Impending Betrayal",description:"A real partnership frays until the manager chooses what happens.",
  motivation:"Doubt a trusted ally",desiredFeeling:"Suspicion and heartbreak",recommendedWeeks:[6,10],
  recommendedFinales:["DECISIVE_MATCH","STIPULATION_SHOWDOWN","BETRAYAL","FINAL_CHAPTER"],beats:[
   beat("SETUP","hint","Hint at a divide","Tease betrayal; the alliance must already be supported by facts.","INTERVIEW","TEASE_BETRAYAL","Let one partner admit they are having doubts about the other."),
   beat("BUILD","trust","Earn trust first","An actual rescue can make the future choice matter.","RESCUE","EARN_TRUST","Have one partner come to the other’s aid when it matters."),
   match("BUILD","fight-through-doubt","Let the tension reach the ring","Book only existing cast and leave their relationship to certified action.","STORY","Give the partners a match that shows the strain between them."),
   beat("TWIST","choice","Make the choice","A real TURN scene is required for an alignment change.","TURN","TEASE_BETRAYAL","Book the moment one partner makes their choice in public."),
   match("PAYOFF","former-partners-collide","Book the former partners against each other","Do not infer betrayal from the selected match alone.","EPIC","Give the two wrestlers a chance to settle it face to face in the ring.",[
    {kind:"ATTACK",purpose:"HUMILIATE_TARGET"},{kind:"INTERVIEW",purpose:"BUILD_CHARACTER"}])]},
 {id:"UNEASY_ALLIANCE",family:"RELATIONSHIPS",name:"Uneasy Alliance",description:"Two people cooperate while trust remains fragile.",
  motivation:"Need each other despite misgivings",desiredFeeling:"Nervous cooperation",recommendedWeeks:[4,6],
  recommendedFinales:["FINAL_CHAPTER","FINAL_CONFRONTATION"],beats:[
   beat("SETUP","aid","Help reluctantly","Rescue another wrestler without inventing a tag team.","RESCUE","PROTECT_ALLY","Have one wrestler reluctantly step in to make the save."),
   beat("BUILD","doubt","Express doubts","Let someone address an awkward alliance.","INTERVIEW","BUILD_CHARACTER","Let one wrestler speak frankly about the deal between them."),
   match("BUILD","put-the-deal-to-work","Put the deal to work","Do not silently create a team or alliance.","STORY","Give the wrestlers a match that tests their agreement."),
   beat("BUILD","repair","Offer peace","A faction reconciliation requires an actual faction.","STABLE_RECONCILIATION","REPAIR_ALLIANCE","Bring the faction members together to see whether they can make peace."),
   beat("PAYOFF","terms-of-the-deal","Set the terms in public","Only an authored and certified scene can change an alliance.","CONFRONTATION","BUILD_RIVALRY","Bring them together to decide whether their deal has a future.",[
    {kind:"CELEBRATION",purpose:"CELEBRATE_SUCCESS"},{kind:"INTERVIEW",purpose:"BUILD_CHARACTER"}])]},
 {id:"MENTOR",family:"RELATIONSHIPS",name:"Mentor and Protégé",description:"Guidance, ambition and different expectations.",
  motivation:"Teach, learn, or surpass a mentor",desiredFeeling:"Affection and tension",recommendedWeeks:[6,10],
  recommendedFinales:["DECISIVE_MATCH"],beats:[
   beat("SETUP","teach","Explain the lesson","A conversation is not proof of a prior mentorship.","INTERVIEW","BUILD_CHARACTER","Give one of them an interview to explain what they are trying to teach or learn."),
   beat("BUILD","protect","Intervene for them","Book a real rescue if the mentor helps.","RESCUE","EARN_TRUST","Book the moment the mentor steps in to protect their protégé."),
   match("BUILD","show-the-lesson","Show what they learned","Use the match as a test without assuming a change of status.","TECHNICAL","Give them a match where the lesson shows in the wrestling."),
   beat("BUILD","test","Set the test","A challenge can become a separate booked match.","CHALLENGE","PROVE_POINT","Have one of them propose a match to see what the other has learned.",[{kind:"CELEBRATION",purpose:"RESPECT_HANDSHAKE"},
    {kind:"CONFRONTATION",purpose:"REFUSED_HANDSHAKE"}]),
   match("PAYOFF","surpass-the-mentor","Book the final test","The booker decides who prevails.","EPIC","Let the protégé find out whether they can finally surpass the mentor.")]},
 {id:"FACTION_CIVIL_WAR",family:"RELATIONSHIPS",name:"Faction Civil War",description:"Leadership and loyalty split an established group.",
  motivation:"Take control of an existing faction",desiredFeeling:"Divided loyalty",recommendedWeeks:[8,12],
  recommendedFinales:["RECONCILIATION","FINAL_CHAPTER","FINAL_CONFRONTATION"],beats:[
   beat("SETUP","recruit","Seek loyalty","Requires a real faction before invitation is saved.","STABLE_INVITATION","RECRUIT_ALLY","Have a faction member ask a wrestler to join their side."),
   beat("BUILD","power","Assert authority","Make the struggle public.","INTERRUPTION","ASSERT_DOMINANCE","Let one faction member cut in and challenge who is in charge."),
   match("BUILD","faction-lines","Draw the battle lines","Use only eligible cast and recognised teams.","STORY","Book the opposing sides in a match that shows where loyalties lie."),
   beat("TWIST","split","Walk away or expel","Only a booked faction exit affects its membership.","STABLE_EXIT","EXPLAIN_SPLIT","Book the moment a member leaves or is thrown out of the group."),
   beat("PAYOFF","choose-the-faction","Decide what is left of the faction","Reconciliation needs a real faction and explicit acceptance.","STABLE_RECONCILIATION","REPAIR_ALLIANCE","Bring the faction together to see whether there is anything left to save.",[
    {kind:"CONFRONTATION",purpose:"BUILD_RIVALRY"}])]},
 {id:"VENDETTA",family:"CONFLICT",name:"Personal Vendetta",description:"A genuine grievance becomes a consuming rivalry.",
  motivation:"Settle a personal score",desiredFeeling:"Righteous anger",recommendedWeeks:[6,10],
  recommendedFinales:["DECISIVE_MATCH","STIPULATION_SHOWDOWN"],beats:[
   beat("SETUP","reason","Explain the grudge","Do not invent history or prior attacks.","PROMO","REVEAL_MOTIVATION","Give the wrestler the microphone to explain why the grievance is personal."),
   beat("BUILD","answer","Demand an answer","Face the named rival.","CONFRONTATION","SEEK_REVENGE","Put both wrestlers in the same scene and demand an answer."),
   match("BUILD","fight-for-an-answer","Let the grievance reach the ring","The manager controls the winner and finish.","STORY","Get them into the ring before the score is ready to be settled."),
   beat("TWIST","retaliate","Strike back","Book a real attack with an actual victim.","ATTACK","SEEK_REVENGE","Book the moment one wrestler decides to strike back.", [{kind:"POST_MATCH_ASSAULT",purpose:"SEEK_REVENGE"}]),
   match("PAYOFF","settle-the-grudge","Book the match that settles the grudge","Use only eligible stakes and a certified winning side.","EPIC","Give the two sides the match the grievance has been building towards.")]},
 {id:"RESPECT",family:"CONFLICT",name:"Respect Must Be Earned",description:"Two competitors demand recognition.",
  motivation:"Prove their worth",desiredFeeling:"Competitive respect",recommendedWeeks:[4,6],
  recommendedFinales:["DECISIVE_MATCH"],beats:[
   beat("SETUP","demand","Demand respect","Let the wrestler state the issue.","PROMO","DEMAND_RESPECT","Let the wrestler explain why they want to be taken seriously."),
   beat("BUILD","prove","Issue the challenge","Request a match without booking it automatically.","CHALLENGE","PROVE_POINT","Have the wrestler ask for the match where they can prove it."),
   match("BUILD","put-respect-to-the-test","Test them in the ring","Respect must follow on-screen evidence.","TECHNICAL","Give the wrestlers a chance to earn respect in the ring."),
   beat("BUILD","stand","Stand face to face","Choose an honest confrontation outcome.","CONFRONTATION","BUILD_RIVALRY","Put the wrestlers face to face and let them decide how to leave it.",[{kind:"CELEBRATION",purpose:"RESPECT_HANDSHAKE"},
    {kind:"CONFRONTATION",purpose:"REFUSED_HANDSHAKE"}]),
   match("PAYOFF","earn-respect","Book the contest that earns respect","Record the real winner without inventing a handshake.","EPIC","Give the rivals a proper finish to the contest they have built.")]},
 {id:"GENERATIONS",family:"CONFLICT",name:"Generational Clash",description:"A veteran and rising star test each other's values.",
  motivation:"Defend a legacy or challenge convention",desiredFeeling:"Pride and competition",recommendedWeeks:[6,10],
  recommendedFinales:["DECISIVE_MATCH"],beats:[
   beat("SETUP","legacy","Defend the legacy","Do not invent a family connection.","INTERVIEW","DEFEND_REPUTATION","Give the veteran or the rising wrestler the chance to defend their way of wrestling."),
   beat("BUILD","challenge","Call for a test","Demand a bout, not an automatic title shot.","CHALLENGE","PROVE_POINT","Have one generation challenge the other to a match."),
   match("BUILD","styles-collide","Let their styles collide","Keep the wrestler identities and the finish authentic.","TECHNICAL","Book the different generations against each other and let their wrestling make the point."),
   beat("BUILD","rival","Trade words","A confrontation to challenge assumptions.","CONFRONTATION","BUILD_RIVALRY","Bring both wrestlers face to face to test what each thinks of the other.",[{kind:"CELEBRATION",purpose:"RESPECT_HANDSHAKE"},
    {kind:"CONFRONTATION",purpose:"REFUSED_HANDSHAKE"}]),
   match("PAYOFF","legacy-tested","Book the final test of the legacy","Use only the manager’s chosen outcome.","EPIC","Give the veteran and the rising star the match they have been arguing about.")]},
 {id:"POWER_STRUGGLE",family:"CONFLICT",name:"Power Struggle",description:"Two figures battle for influence and authority.",
  motivation:"Control the spotlight or leadership",desiredFeeling:"High-stakes tension",recommendedWeeks:[6,10],
  recommendedFinales:["DECISIVE_MATCH","STIPULATION_SHOWDOWN"],beats:[
   beat("SETUP","assert","Claim authority","Show ambition, not invented management powers.","PROMO","MAKE_STATEMENT","Give the wrestler a microphone to say why they should be calling the shots."),
   beat("BUILD","interrupt","Undermine a rival","Make the disruption happen on screen.","INTERRUPTION","ASSERT_DOMINANCE","Have a rival interrupt while the wrestler is making their claim."),
   match("BUILD","wrestle-for-control","Take the power struggle into the ring","A win does not confer management authority.","STORY","Put both sides in a match and make them work for the spotlight."),
   beat("TWIST","face","Force a confrontation","Arrange the public conflict.","CONFRONTATION","BUILD_RIVALRY","Bring the rivals together so the contest for influence plays out in public."),
   match("PAYOFF","take-the-spotlight","Settle who takes the spotlight","A win does not change actual promotion ownership.","EPIC","Book the match that settles which rival gets to stand tall.")]},
 {id:"THE_RETURN",family:"RISE",name:"The Return",description:"Bring an absent wrestler back to a rivalry that carried on without them.",
  motivation:"Reclaim their place",desiredFeeling:"Surprise and anticipation",recommendedWeeks:[4,6],
  recommendedFinales:["DECISIVE_MATCH"],beats:[
   beat("SETUP","back-on-tv","Bring them back","Use a cleared wrestler with a certified absence.","INTERRUPTION","SURPRISE_RETURN","Have the returning wrestler interrupt the person who took their spot."),
   beat("BUILD","back-in-the-ring","Let them find their feet","Respect current clearance and contract availability.","CONFRONTATION","BUILD_RIVALRY","Let both wrestlers say what changed during the time away."),
   match("BUILD","first-test","Book the first test back","The first bout does not settle the rivalry.","PROTECTIVE","Give the returning wrestler a test before the deciding match."),
   match("PAYOFF","reclaim-the-spot","Wrestle for their place","The manager authors the winner.","EPIC","Book the match that decides whether the returning wrestler gets their spot back.")]},
 {id:"MYSTERY_ATTACKER",family:"CONFLICT",name:"Mystery Attacker",description:"Hide the identity of an attacker until the rivalry is ready for the reveal.",
  motivation:"Uncover who attacked",desiredFeeling:"Suspicion and surprise",recommendedWeeks:[4,8],
  recommendedFinales:["DECISIVE_MATCH"],beats:[
   beat("SETUP","unseen-attack","Stage the mystery attack","Record the real attacker privately.","ATTACK","MYSTERY_ATTACK","Cast the attacker privately and leave the audience guessing."),
   beat("BUILD","look-for-answers","Ask who was behind it","Do not let the search confirm an identity.","INTERVIEW","REVEAL_MOTIVATION","Give the victim time to ask who was behind the attack."),
   match("BUILD","fight-through-doubt","Keep the pressure on","Public copy must not connect the attacker to the earlier incident.","STORY","Keep the rivalry moving while the attack is still unsolved."),
   beat("TWIST","name-the-attacker","Reveal the attacker","Reveal the recorded attacker from the open mystery.","CONFRONTATION","REVEAL_ATTACKER","Cast the same wrestler who made the mystery attack and reveal them face to face."),
   match("PAYOFF","answer-the-ambush","Answer the ambush in the ring","Use only the manager’s chosen outcome.","EPIC","Let the victim finally face their attacker with everyone watching.")]},
 {id:"CONTENDER_SERIES",family:"RISE",name:"Number One Contender",description:"Turn a rivalry into a route to a championship match.",
  motivation:"Earn a championship shot",desiredFeeling:"Competitive tension",recommendedWeeks:[4,8],
  recommendedFinales:["TITLE_SHOWDOWN","DECISIVE_MATCH"],beats:[
   beat("SETUP","call-for-a-shot","Call for a title shot","The challenge grants no title commitment.","CHALLENGE","TARGET_CHAMPIONSHIP","Have a wrestler explain why their next win should earn a title shot."),
   beat("BUILD","make-the-eliminator","Make the eliminator official","Book the ruling before the relevant match on the same card.","CONFRONTATION","AUTHORITY_MAKES_MATCH","Have management announce the eliminator, then place it later on this card."),
   match("BUILD","earn-the-shot","Wrestle for the title shot","Use an eligible reigning champion and select contender stakes explicitly.","COMPETITIVE","Choose No. 1 contender stakes and the championship your winner will pursue.",undefined,"CONTENDER"),
   match("PAYOFF","take-the-shot","Deliver the deciding match","Only an eligible title defence can fulfil the actual commitment.","EPIC","Book the title match when the champion is part of this rivalry, or settle the two contenders’ rivalry with a final match.")]},
 {id:"LOSER_LEAVES_TOWN",family:"CONFLICT",name:"Loser Leaves Town",description:"Make the rivalry cost the loser their place on the promotion’s shows.",
  motivation:"Force the rival to leave",desiredFeeling:"Dread and anticipation",recommendedWeeks:[6,10],
  recommendedFinales:["DECISIVE_MATCH","STIPULATION_SHOWDOWN"],beats:[
   beat("SETUP","demand-an-exit","Demand that someone leaves","A spoken demand does not exile either wrestler.","PROMO","MAKE_STATEMENT","Let one rival say why they want the other gone."),
   beat("BUILD","make-the-stakes-official","Make the stakes official","Place the ruling before the match it refers to.","CONFRONTATION","AUTHORITY_MAKES_MATCH","Have management announce the stakes and put the bout later on that card."),
   match("BUILD","fight-for-their-place","Fight for their place","Use an ordinary bout while both rivals are available.","STORY","Let the rivals test each other before the match that sends someone away."),
   match("PAYOFF","send-them-packing","Send the loser packing","Require eligible exclusive singles wrestlers and an authored stipulation.","EPIC","Choose Loser Leaves Town under Special stakes. Keep The Return in mind for a later rivalry.",undefined,"LOSER_LEAVES_TOWN")]},
 {id:"LAST_STAND",family:"FALL",name:"Last Stand",description:"A veteran puts their career on the line for one last chance to settle the rivalry.",
  motivation:"Prove they can still compete",desiredFeeling:"Respect and apprehension",recommendedWeeks:[6,10],
  recommendedFinales:["DECISIVE_MATCH","STIPULATION_SHOWDOWN"],beats:[
   beat("SETUP","explain-the-risk","Explain why it matters","The veteran’s interview does not commit them to retirement.","INTERVIEW","REVEAL_MOTIVATION","Ask the veteran why this match matters enough to risk their career."),
   match("BUILD","test-the-veteran","Give the veteran a test","This bout does not carry retirement stakes.","PROTECTIVE","Give the veteran a match that shows what they still have left."),
   beat("BUILD","make-the-last-stand","Make the last stand official","Use the real management announcement and a later match on this card.","CONFRONTATION","AUTHORITY_MAKES_MATCH","Have management confirm the final match ahead of the bout."),
   match("PAYOFF","career-match","Book the career match","Require an eligible veteran and explicit retirement confirmation.","EPIC","Choose Career on the Line under Special stakes, select the veteran and confirm the risk.",undefined,"CAREER_ON_THE_LINE")]},
 {id:"RESPECT_EARNED",family:"RELATIONSHIPS",name:"Respect Earned",description:"Two rivals earn the respect they could not get by asking.",
  motivation:"Earn the rival’s respect",desiredFeeling:"Tension followed by respect",recommendedWeeks:[4,6],
  recommendedFinales:["FINAL_CHAPTER"],beats:[
   beat("SETUP","ask-for-respect","Demand respect","The speech does not establish a relationship.","PROMO","DEMAND_RESPECT","Let one wrestler say why their rival should take them seriously."),
   match("BUILD","test-each-other","Test each other in the ring","Book a match with both rivals.","TECHNICAL","Give them a match that makes each rival work for an opening."),
   beat("BUILD","refuse-the-handshake","Refuse the handshake","Link the refusal to a real earlier match between the rivals.","CONFRONTATION","REFUSED_HANDSHAKE","After the bout, offer a handshake and have the rival turn it down."),
   beat("PAYOFF","shake-on-it","Shake hands after the bell","Use the actual opponents from a later booked bout.","CELEBRATION","RESPECT_HANDSHAKE","Book a rematch, then let its opponents shake hands afterwards to end the rivalry.")]}
] as const satisfies readonly StoryBlueprint[];
export function storyBlueprint(id:string):StoryBlueprint|undefined{
 return STORY_BLUEPRINTS.find(p=>p.id===id);
}
export function storyBlueprintFamily(family:BlueprintFamily):readonly StoryBlueprint[]{
 return STORY_BLUEPRINTS.filter(p=>p.family===family);
}

/** Broadcast labels describe what viewers can see while the booker’s plan stays private. */
const PUBLIC_BLUEPRINT_NAMES:Readonly<Record<typeof STORY_BLUEPRINTS[number]["id"],string>>={
 UNDERDOG:"The underdog",TITLE_CHASE:"Road to the Championship",REDEMPTION:"Making amends",
 LOSING_STREAK:"A search for a win",SLOW_BURN_VILLAIN:"Frustration in the spotlight",
 JEALOUSY:"Battle for the spotlight",CORRUPTED_CHAMPION:"The weight of the championship",
 DESCENT:"A growing fixation",BETRAYAL:"Tag-team tension",UNEASY_ALLIANCE:"Uneasy alliance",
 MENTOR:"Mentor and protégé",FACTION_CIVIL_WAR:"Faction tensions",VENDETTA:"A personal grievance",
 RESPECT:"A test of respect",GENERATIONS:"Generational clash",POWER_STRUGGLE:"A fight for influence",
 THE_RETURN:"Back on the card",MYSTERY_ATTACKER:"An unsolved attack",CONTENDER_SERIES:"Race for a title shot",
 LOSER_LEAVES_TOWN:"Fighting to stay",LAST_STAND:"A veteran’s last stand",RESPECT_EARNED:"Earning respect",
};
export function publicStoryBlueprintName(id:string):string|undefined{
 const blueprint=STORY_BLUEPRINTS.find(candidate=>candidate.id===id);
 return blueprint?PUBLIC_BLUEPRINT_NAMES[blueprint.id]:undefined;
}
