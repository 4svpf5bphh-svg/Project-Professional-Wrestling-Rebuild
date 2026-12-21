/** Story Blueprints guide authorship; they do not create a booked fact,
 * outcome, medical effect, relationship or alignment. All suggested scenes
 * reuse the original, validated segment catalogue and current Card Editor.
 * No extra RPC/Neon row/Groq call for this library. */
import type {SegmentKind} from "../simulation/legacy/show-segments.js";
import type {AngleScene} from "./angle-scene.js";

export type BlueprintFamily="RISE"|"FALL"|"RELATIONSHIPS"|"CONFLICT";
export interface StoryBlueprintBeat {
 id:string;title:string;pitch:string;aiGuardrail:string;
 kind:SegmentKind;purpose:AngleScene["purpose"];
 /** Only actually booked, certified moments count as story history. */
}
export interface StoryBlueprint {
 id:string;family:BlueprintFamily;name:string;description:string;
 motivation:string;desiredFeeling:string;
 beats:readonly StoryBlueprintBeat[];
}
const beat=(id:string,title:string,aiGuardrail:string,
 kind:SegmentKind,purpose:AngleScene["purpose"],pitch:string):StoryBlueprintBeat=>
 ({id,title,aiGuardrail,kind,purpose,pitch});
export const STORY_BLUEPRINTS=[
 {id:"UNDERDOG",family:"RISE",name:"The Underdog",description:"Earn an opportunity against impossible odds.",
  motivation:"Prove they belong",desiredFeeling:"Sympathy and hope",beats:[
   beat("struggle","Show the struggle","Explain a real setback without inventing a previous loss.","INTERVIEW","BUILD_CHARACTER","Give the underdog a microphone to explain what has held them back."),
   beat("defy","Stand up to the obstacle","Put pressure on a genuine opposing wrestler.","CONFRONTATION","BUILD_RIVALRY","Put the underdog face to face with the wrestler standing in their way."),
   beat("chance","Demand a chance","Issue a challenge, never automatically create the match.","CHALLENGE","PROVE_POINT","Have the underdog call for the match that could prove they belong.")]},
 {id:"TITLE_CHASE",family:"RISE",name:"Road to the Championship",description:"A patient pursuit of a legitimate title opportunity.",
  motivation:"Earn a championship opportunity",desiredFeeling:"Anticipation",beats:[
   beat("stakes","State the ambition","Speak about the title without claiming a match is signed.","INTERVIEW","TARGET_CHAMPIONSHIP","Have the contender explain why they are coming for the championship."),
   beat("challenge","Make the challenge","Ask for an actual bout; managers must separately book it.","CHALLENGE","TARGET_CHAMPIONSHIP","Let the contender put the challenge to the champion in public."),
   beat("build","Build anticipation","Tease the forthcoming moment without claiming a win.","VIDEO_PACKAGE","BUILD_ANTICIPATION","Show why the championship meeting matters to both wrestlers.")]},
 {id:"REDEMPTION",family:"RISE",name:"Redemption Arc",description:"Rebuild trust after a genuine failure or past action.",
  motivation:"Make amends",desiredFeeling:"Gradually earned respect",beats:[
   beat("own","Own the past","Explain motivation; only reference certified history.","PROMO","REVEAL_MOTIVATION","Give the wrestler a microphone to own what went wrong."),
   beat("help","Do the right thing","Book a rescue, not an imagined act of heroism.","RESCUE","EARN_TRUST","Have the wrestler step in when someone else is being attacked."),
   beat("face","Face the consequences","Confront someone legitimately affected.","CONFRONTATION","BUILD_RIVALRY","Bring the wrestler face to face with someone they need to answer.")]},
 {id:"LOSING_STREAK",family:"RISE",name:"Comeback from Defeat",description:"A losing wrestler searches for a turning point.",
  motivation:"Rebuild confidence",desiredFeeling:"Concern turning to belief",beats:[
   beat("reflect","Admit frustration","Only count actual certified losses.","INTERVIEW","BUILD_CHARACTER","Let the wrestler talk through the setbacks wearing them down."),
   beat("rebuild","Show the work","Promote an upcoming return without claiming success.","VIDEO_PACKAGE","BUILD_ANTICIPATION","Show the wrestler getting ready for another chance."),
   beat("prove","Ask for a test","Issue an on-screen challenge.","CHALLENGE","PROVE_POINT","Have the wrestler pick an opponent who can put the comeback to the test.")]},
 {id:"SLOW_BURN_VILLAIN",family:"FALL",name:"Slow-Burn Villain",description:"Resentment becomes selfishness before a deliberate turn.",
  motivation:"Feels overlooked or disrespected",desiredFeeling:"Unease turning to hostility",beats:[
   beat("resent","Show signs of frustration","Voice a grievance without claiming a past relationship.","INTERVIEW","REVEAL_MOTIVATION","Give the overlooked wrestler a chance to say what has been bothering them."),
   beat("line","Cross a line","Steal someone's spotlight without changing alignment.","INTERRUPTION","STEAL_SPOTLIGHT","Have the wrestler cut into a rival’s moment and take the attention for themselves."),
   beat("turn","Complete the transformation","Explicitly book a turn when the manager chooses.","TURN","REINVENT_CHARACTER","Let the wrestler show the crowd how far they are prepared to go.")]},
 {id:"JEALOUSY",family:"FALL",name:"Jealousy and Obsession",description:"A competitor cannot bear another person's success.",
  motivation:"Craves another's spotlight",desiredFeeling:"Tension and frustration",beats:[
   beat("grudge","Demand respect","Claim the spotlight is undeserved.","PROMO","DEMAND_RESPECT","Let the challenger tell the crowd why someone else is getting their spotlight."),
   beat("interrupt","Steal the moment","Interrupt an actual rival's scene.","INTERRUPTION","HUMILIATE_TARGET","Have the challenger cut off the rival while the cameras are rolling."),
   beat("attack","Let jealousy explode","Book a real attack with a genuine target.","ATTACK","BUILD_RIVALRY","Book the moment when the challenger finally goes after their rival.")]},
 {id:"CORRUPTED_CHAMPION",family:"FALL",name:"Corrupted Champion",description:"Success feeds arrogance and moral compromise.",
  motivation:"Keep power at any cost",desiredFeeling:"Growing indignation",beats:[
   beat("crown","Celebrate superiority","Self-congratulation without inventing a title reign.","CELEBRATION","ASSERT_DOMINANCE","Give the champion a celebration where they can make the night about themselves."),
   beat("mock","Test a challenger","Make a challenge, not a predetermined win.","CHALLENGE","PROVE_POINT","Have the champion call out someone they believe they can beat."),
   beat("choose","Reveal their true colours","A turn must be booked and certified to change alignment.","TURN","SHOCK_AUDIENCE","Book the moment the champion shows what keeping power means to them.")]},
 {id:"DESCENT",family:"FALL",name:"Descent into Darkness",description:"A wrestler becomes increasingly volatile under pressure.",
  motivation:"Overcome frustration by any means",desiredFeeling:"Unpredictability",beats:[
   beat("unease","Show the warning signs","Build a character without inventing mental illness.","VIDEO_PACKAGE","BUILD_CHARACTER","Show the wrestler’s growing fixation in a short video package."),
   beat("explode","Confront the cause","A real face-to-face with no predetermined aftermath.","CONFRONTATION","BUILD_RIVALRY","Put the wrestler face to face with the person they blame."),
   beat("lash","Lash out","Book a physical scene without assuming blood or injury.","ATTACK","HUMILIATE_TARGET","Have the wrestler go after the person at the centre of the grievance.")]},
 {id:"BETRAYAL",family:"RELATIONSHIPS",name:"Impending Betrayal",description:"A real partnership frays until the manager chooses what happens.",
  motivation:"Doubt a trusted ally",desiredFeeling:"Suspicion and heartbreak",beats:[
   beat("hint","Hint at a divide","Tease betrayal; the alliance must already be supported by facts.","INTERVIEW","TEASE_BETRAYAL","Let one partner admit they are having doubts about the other."),
   beat("trust","Earn trust first","An actual rescue can make the future choice matter.","RESCUE","EARN_TRUST","Have one partner come to the other’s aid when it matters."),
   beat("choice","Make the choice","A real TURN scene is required for an alignment change.","TURN","TEASE_BETRAYAL","Book the moment one partner makes their choice in public.")]},
 {id:"UNEASY_ALLIANCE",family:"RELATIONSHIPS",name:"Uneasy Alliance",description:"Two people cooperate while trust remains fragile.",
  motivation:"Need each other despite misgivings",desiredFeeling:"Nervous cooperation",beats:[
   beat("aid","Help reluctantly","Rescue another wrestler without inventing a tag team.","RESCUE","PROTECT_ALLY","Have one wrestler reluctantly step in to make the save."),
   beat("doubt","Express doubts","Let someone address an awkward alliance.","INTERVIEW","BUILD_CHARACTER","Let one wrestler speak frankly about the deal between them."),
   beat("repair","Offer peace","A faction reconciliation requires an actual faction.","STABLE_RECONCILIATION","REPAIR_ALLIANCE","Bring the faction members together to see whether they can make peace.")]},
 {id:"MENTOR",family:"RELATIONSHIPS",name:"Mentor and Protégé",description:"Guidance, ambition and different expectations.",
  motivation:"Teach, learn, or surpass a mentor",desiredFeeling:"Affection and tension",beats:[
   beat("teach","Explain the lesson","A conversation is not proof of a prior mentorship.","INTERVIEW","BUILD_CHARACTER","Give one of them an interview to explain what they are trying to teach or learn."),
   beat("protect","Intervene for them","Book a real rescue if the mentor helps.","RESCUE","EARN_TRUST","Book the moment the mentor steps in to protect their protégé."),
   beat("test","Set the test","A challenge can become a separate booked match.","CHALLENGE","PROVE_POINT","Have one of them propose a match to see what the other has learned.")]},
 {id:"FACTION_CIVIL_WAR",family:"RELATIONSHIPS",name:"Faction Civil War",description:"Leadership and loyalty split an established group.",
  motivation:"Take control of an existing faction",desiredFeeling:"Divided loyalty",beats:[
   beat("recruit","Seek loyalty","Requires a real faction before invitation is saved.","STABLE_INVITATION","RECRUIT_ALLY","Have a faction member ask a wrestler to join their side."),
   beat("power","Assert authority","Make the struggle public.","INTERRUPTION","ASSERT_DOMINANCE","Let one faction member cut in and challenge who is in charge."),
   beat("split","Walk away or expel","Only a booked faction exit affects its membership.","STABLE_EXIT","EXPLAIN_SPLIT","Book the moment a member leaves or is thrown out of the group.")]},
 {id:"VENDETTA",family:"CONFLICT",name:"Personal Vendetta",description:"A genuine grievance becomes a consuming rivalry.",
  motivation:"Settle a personal score",desiredFeeling:"Righteous anger",beats:[
   beat("reason","Explain the grudge","Do not invent history or prior attacks.","PROMO","REVEAL_MOTIVATION","Give the wrestler the microphone to explain why the grievance is personal."),
   beat("answer","Demand an answer","Face the named rival.","CONFRONTATION","SEEK_REVENGE","Put both wrestlers in the same scene and demand an answer."),
   beat("retaliate","Strike back","Book a real attack with an actual victim.","ATTACK","SEEK_REVENGE","Book the moment one wrestler decides to strike back.")]},
 {id:"RESPECT",family:"CONFLICT",name:"Respect Must Be Earned",description:"Two competitors demand recognition.",
  motivation:"Prove their worth",desiredFeeling:"Competitive respect",beats:[
   beat("demand","Demand respect","Let the wrestler state the issue.","PROMO","DEMAND_RESPECT","Let the wrestler explain why they want to be taken seriously."),
   beat("prove","Issue the challenge","Request a match without booking it automatically.","CHALLENGE","PROVE_POINT","Have the wrestler ask for the match where they can prove it."),
   beat("stand","Stand face to face","Choose an honest confrontation outcome.","CONFRONTATION","BUILD_RIVALRY","Put the wrestlers face to face and let them decide how to leave it.")]},
 {id:"GENERATIONS",family:"CONFLICT",name:"Generational Clash",description:"A veteran and rising star test each other's values.",
  motivation:"Defend a legacy or challenge convention",desiredFeeling:"Pride and competition",beats:[
   beat("legacy","Defend the legacy","Do not invent a family connection.","INTERVIEW","DEFEND_REPUTATION","Give the veteran or the rising wrestler the chance to defend their way of wrestling."),
   beat("challenge","Call for a test","Demand a bout, not an automatic title shot.","CHALLENGE","PROVE_POINT","Have one generation challenge the other to a match."),
   beat("rival","Trade words","A confrontation to challenge assumptions.","CONFRONTATION","BUILD_RIVALRY","Bring both wrestlers face to face to test what each thinks of the other.")]},
 {id:"POWER_STRUGGLE",family:"CONFLICT",name:"Power Struggle",description:"Two figures battle for influence and authority.",
  motivation:"Control the spotlight or leadership",desiredFeeling:"High-stakes tension",beats:[
   beat("assert","Claim authority","Show ambition, not invented management powers.","PROMO","MAKE_STATEMENT","Give the wrestler a microphone to say why they should be calling the shots."),
   beat("interrupt","Undermine a rival","Make the disruption happen on screen.","INTERRUPTION","ASSERT_DOMINANCE","Have a rival interrupt while the wrestler is making their claim."),
   beat("face","Force a confrontation","Arrange the public conflict.","CONFRONTATION","BUILD_RIVALRY","Bring the rivals together so the contest for influence plays out in public.")]}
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
};
export function publicStoryBlueprintName(id:string):string|undefined{
 const blueprint=STORY_BLUEPRINTS.find(candidate=>candidate.id===id);
 return blueprint?PUBLIC_BLUEPRINT_NAMES[blueprint.id]:undefined;
}
