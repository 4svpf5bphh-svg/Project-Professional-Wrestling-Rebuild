/** Read-only promoter milestones. Every score comes from certified World facts.
 *  No XP write, no purchased achievement, and no effect on booked outcomes.
 */
export const PROMOTER_ACHIEVEMENT_CATEGORIES={
 CAREER:{label:"Promoter Career",icon:"★",subtitle:"The long road from opening bell to institution"},
 EVENTS:{label:"Live Events",icon:"▣",subtitle:"Big nights and crowds worth remembering"},
 MATCHES:{label:"Matchmaking",icon:"✦",subtitle:"Great wrestling earns its own reputation"},
 CREATIVE:{label:"Creative Legacy",icon:"◆",subtitle:"Rivalries and moments that moved the audience"},
 BUSINESS:{label:"Business",icon:"$",subtitle:"An ambitious promotion still has bills to pay"},
 TITLES:{label:"Championships",icon:"♛",subtitle:"A title should mean something"},
 MULTIPLAYER:{label:"Multiplayer Rivalry",icon:"◆",subtitle:"Results and public rivalries against other managers"}
} as const;
export type AchievementCategory=keyof typeof PROMOTER_ACHIEVEMENT_CATEGORIES;
export type AchievementTier="FOUNDATION"|"SILVER"|"GOLD"|"ICON";
export type AchievementMetric=
 "shows"|"premiumShows"|"profitableShows"|"profitablePremiumShows"|
 "greatMatches"|"excellentMatches"|"fiveStarMatches"|"liveSegments"|
 "hotSegments"|"rivalriesStarted"|"rivalriesConcluded"|"hotShows"|
 "totalAttendance"|"titleDefences"|"completedTitleReigns"|"bookersChallenges";
export type PromoterAchievementCounters=Record<AchievementMetric,number>;
export const EMPTY_PROMOTER_COUNTERS:PromoterAchievementCounters={
 shows:0,premiumShows:0,profitableShows:0,profitablePremiumShows:0,
 greatMatches:0,excellentMatches:0,fiveStarMatches:0,liveSegments:0,
 hotSegments:0,rivalriesStarted:0,rivalriesConcluded:0,hotShows:0,
 totalAttendance:0,titleDefences:0,completedTitleReigns:0,bookersChallenges:0
};
type Definition={key:string;label:string;description:string;category:AchievementCategory;
 metric:AchievementMetric;target:number;unit:string;tier:AchievementTier};
const D=(key:string,label:string,description:string,category:AchievementCategory,
 metric:AchievementMetric,target:number,unit:string,tier:AchievementTier):Definition=>
 ({key,label,description,category,metric,target,unit,tier});
/** Unique, immutable keys preserve prior trophy progress as the catalogue grows. */
export const PROMOTER_ACHIEVEMENT_DEFINITIONS:readonly Definition[]=[
 D("FIRST_BELL","First Bell","Finish your first show.","CAREER","shows",1,"shows","FOUNDATION"),
 D("FIVE_SHOWS","Five Alive","Put five completed shows in the record books.","CAREER","shows",5,"shows","FOUNDATION"),
 D("TEN_SHOWS","The Regular","Make ten shows happen, not just promises.","CAREER","shows",10,"shows","SILVER"),
 D("TWENTY_FIVE_SHOWS","Quarter Century","Reach 25 certified broadcasts.","CAREER","shows",25,"shows","SILVER"),
 D("YEAR_OF_SHOWS","Iron Booker","Reach 52 completed shows.","CAREER","shows",52,"shows","GOLD"),
 D("HUNDRED_SHOWS","Centurion","Deliver 100 completed shows.","CAREER","shows",100,"shows","GOLD"),
 D("TWO_HUNDRED_SHOWS","The Institution","Deliver 200 completed shows.","CAREER","shows",200,"shows","ICON"),
 D("FIVE_HUNDRED_SHOWS","Still Running Wild","Five hundred completed shows. The show never ends.","CAREER","shows",500,"shows","ICON"),
 D("FIRST_PREMIUM","First Pay-Per-View","Run a certified premium event.","EVENTS","premiumShows",1,"premium events","FOUNDATION"),
 D("FIVE_PREMIUMS","Big Show Energy","Deliver five premium events.","EVENTS","premiumShows",5,"premium events","SILVER"),
 D("TWELVE_PREMIUMS","PPV Machine","Produce twelve completed premium events.","EVENTS","premiumShows",12,"premium events","GOLD"),
 D("TWENTY_FIVE_PREMIUMS","The Stadium Circuit","Stage 25 premium events.","EVENTS","premiumShows",25,"premium events","ICON"),
 D("FIRST_HOT_SHOW","Crowd Goes Wild","Finish a show with an audience response of at least 80.","EVENTS","hotShows",1,"hot shows","FOUNDATION"),
 D("FIVE_HOT_SHOWS","Hot Streak","Produce five shows with audience response of at least 80.","EVENTS","hotShows",5,"hot shows","SILVER"),
 D("TWENTY_HOT_SHOWS","Certified Crowd-Pleaser","Produce 20 shows with audience response of at least 80.","EVENTS","hotShows",20,"hot shows","GOLD"),
 D("THOUSAND_FANS","Packed House","Bring 1,000 fans through your gates in total.","EVENTS","totalAttendance",1000,"total fans","FOUNDATION"),
 D("TEN_THOUSAND_FANS","Full House","Bring 10,000 fans through your gates in total.","EVENTS","totalAttendance",10000,"total fans","SILVER"),
 D("HUNDRED_THOUSAND_FANS","A Sea Of Signs","Welcome 100,000 fans across completed events.","EVENTS","totalAttendance",100000,"total fans","ICON"),
 D("FIRST_CLASSIC","Matchmaker","Produce a certified match rated at least four stars.","MATCHES","greatMatches",1,"4★ matches","FOUNDATION"),
 D("FIVE_CLASSICS","Show Stealer","Produce five four-star matches.","MATCHES","greatMatches",5,"4★ matches","SILVER"),
 D("TWENTY_FIVE_CLASSICS","Match Legend","Put 25 four-star matches on the record.","MATCHES","greatMatches",25,"4★ matches","GOLD"),
 D("FIFTY_CLASSICS","Banger Factory","Fifty four-star matches. Not a bad night's work.","MATCHES","greatMatches",50,"4★ matches","ICON"),
 D("FIRST_EXCELLENT","Main Event Magic","Deliver a match rated at least four and a half stars.","MATCHES","excellentMatches",1,"4½★ matches","SILVER"),
 D("FIVE_EXCELLENT","Can't Miss Wrestling","Deliver five matches rated at least four and a half stars.","MATCHES","excellentMatches",5,"4½★ matches","GOLD"),
 D("TWENTY_EXCELLENT","Workrate Royalty","Deliver twenty matches rated at least four and a half stars.","MATCHES","excellentMatches",20,"4½★ matches","ICON"),
 D("FIRST_FIVE_STAR","The Five-Star Club","Deliver one five-star match.","MATCHES","fiveStarMatches",1,"5★ matches","GOLD"),
 D("THREE_FIVE_STARS","Wrestling Nirvana","Deliver three five-star matches.","MATCHES","fiveStarMatches",3,"5★ matches","ICON"),
 D("FIRST_ANGLE","Let Them Talk","Complete your first live on-screen segment.","CREATIVE","liveSegments",1,"on-screen segments","FOUNDATION"),
 D("TEN_ANGLES","The Storyteller","Complete ten live on-screen segments.","CREATIVE","liveSegments",10,"on-screen segments","SILVER"),
 D("FIFTY_ANGLES","Television Gold","Complete fifty live on-screen segments.","CREATIVE","liveSegments",50,"on-screen segments","GOLD"),
 D("FIRST_HOT_ANGLE","Pipe Bomb","Deliver an on-screen segment rated at least 80 by the crowd.","CREATIVE","hotSegments",1,"hot segments","SILVER"),
 D("FIVE_HOT_ANGLES","Talk Is Money","Deliver five on-screen segments rated at least 80.","CREATIVE","hotSegments",5,"hot segments","GOLD"),
 D("FIRST_RIVALRY","Bad Blood","Give a rivalry its first recorded chapter.","CREATIVE","rivalriesStarted",1,"rivalries","FOUNDATION"),
 D("FIVE_RIVALRIES","Creative Department","Start five rivalries with recorded activity.","CREATIVE","rivalriesStarted",5,"rivalries","SILVER"),
 D("FIRST_PAYOFF","The Payoff","Bring a recorded rivalry to a documented ending.","CREATIVE","rivalriesConcluded",1,"concluded rivalries","SILVER"),
 D("FIVE_PAYOFFS","Long-Term Booking","Complete five rivalries rather than abandoning them.","CREATIVE","rivalriesConcluded",5,"concluded rivalries","GOLD"),
 D("FIRST_PROFIT","In The Black","Complete one profitable event.","BUSINESS","profitableShows",1,"profitable shows","FOUNDATION"),
 D("FIVE_PROFITS","Money Maker","Complete five profitable events.","BUSINESS","profitableShows",5,"profitable shows","SILVER"),
 D("TWENTY_PROFITS","Business Mogul","Complete twenty profitable events.","BUSINESS","profitableShows",20,"profitable shows","GOLD"),
 D("HUNDRED_PROFITS","The Money Printer","Record a hundred profitable events.","BUSINESS","profitableShows",100,"profitable shows","ICON"),
 D("PREMIUM_PROFIT","Box Office Smash","Turn a profit on a completed premium event.","BUSINESS","profitablePremiumShows",1,"profitable premium events","SILVER"),
 D("FIVE_PREMIUM_PROFITS","PPV Pays The Bills","Make five completed premium events profitable.","BUSINESS","profitablePremiumShows",5,"profitable premium events","GOLD"),
 D("FIRST_DEFENCE","Fighting Champion","Record one championship defence.","TITLES","titleDefences",1,"title defences","FOUNDATION"),
 D("FIVE_DEFENCES","Defend The Gold","Record five championship defences.","TITLES","titleDefences",5,"title defences","SILVER"),
 D("TWENTY_FIVE_DEFENCES","Legacy Of Champions","Record 25 championship defences.","TITLES","titleDefences",25,"title defences","GOLD"),
 D("FIRST_TITLE_ERA","Changing Of The Guard","Complete a documented championship reign.","TITLES","completedTitleReigns",1,"completed title reigns","SILVER"),
 D("FIVE_TITLE_ERAS","The Title Historian","Document the end of five championship reigns.","TITLES","completedTitleReigns",5,"completed title reigns","GOLD"),
 D("FIRST_CHALLENGE","Challenge Accepted","Meet a weekly Booker's Challenge and claim its bonus.","CAREER","bookersChallenges",1,"booker's challenges","FOUNDATION"),
 D("FIVE_CHALLENGES","Rises To The Occasion","Meet five weekly Booker's Challenges.","CAREER","bookersChallenges",5,"booker's challenges","SILVER"),
 D("FIFTEEN_CHALLENGES","The Booker's Booker","Meet fifteen weekly Booker's Challenges.","CAREER","bookersChallenges",15,"booker's challenges","GOLD")
] as const;
export const RIVALRY_TROPHIES=[
 ["FIRST_SHOT","The First Shot","Win a settled, mutually exclusive recruitment contest against a human rival, then reach a week together.","FOUNDATION"],
 ["RATINGS_WAR","Ratings War","Win a comparable regular TV week against a human rival.","FOUNDATION"],
 ["PEOPLES_CHOICE","The People’s Choice","Earn the stronger crowd response on comparable weekly cards against a human rival.","FOUNDATION"],
 ["HOTTER_THAN_YOU","Hotter Than You","Win four consecutive comparable TV weeks against the same human rival. An off-week earns nothing and a draw breaks the streak.","SILVER"],
 ["BOX_OFFICE_BATTLE","Box Office Battle","Outdraw a human rival on the same competitive week’s first PPV for each company. Both gates must be positive.","SILVER"],
 ["ANYTHING_YOU_CAN_DO","Anything You Can Do","Earn a higher regular-card match average in five distinct comparable weeks against the same human rival.","SILVER"],
 ["KING_OF_THE_INDIES","King of the Indies","Lead every participating human independent on published prestige in 13 weeks with at least two independent cards.","GOLD"],
 ["BRAGGING_RIGHTS","Bragging Rights","Finish a full 52-week season above a human rival on published prestige under the same tenures. Every scheduled regular week must be certified.","GOLD"],
 ["THE_COMEBACK","The Comeback","Overtake a human rival on published prestige after trailing in 13 consecutive weeks when both promotions ran a regular card.","GOLD"],
 ["CONQUER_THE_WORLD","Conquer the World","Earn promotion to Global at the end of a season before your human co-founder. Your original founding tenure must still be active.","ICON"],
 ["WAR_OF_WORDS","War of Words","Publish a reply to a human rival’s public statement during competitive play.","FOUNDATION"],
 ["BACK_IT_UP","Back It Up","Deliver a certified public TV, show quality or standings promise against a human rival.","SILVER"],
 ["PUBLIC_ENEMY","Public Enemy No. 1","Publish three different competitive comments directed at the same human rival in a 13-week span, at least six weeks apart from first to last. The rival must engage too.","GOLD"],
 ["SILENCED_THE_CRITICS","Silenced the Critics","Win a comparable weekly crowd response within four competitive weeks of a factual public criticism from that human rival.","SILVER"],
] as const;
export type RivalryTrophyKey=typeof RIVALRY_TROPHIES[number][0];
export type RivalryTrophyProgress=Partial<Record<RivalryTrophyKey,number>>;
export interface PromoterAchievement{
 key:string;label:string;description:string;category:AchievementCategory;
 tier:AchievementTier;metric:AchievementMetric|RivalryTrophyKey;progress:number;target:number;
 recorded?:number;
 earned:boolean;unit:string;percent:number;
}
const singularUnits:Record<string,string>={
 shows:"show",
 "premium events":"premium event",
 "hot shows":"hot show",
 "total fans":"total fan",
 "4★ matches":"4★ match",
 "4½★ matches":"4½★ match",
 "5★ matches":"5★ match",
 "on-screen segments":"on-screen segment",
 "hot segments":"hot segment",
 rivalries:"rivalry",
 "concluded rivalries":"concluded rivalry",
 "profitable shows":"profitable show",
 "profitable premium events":"profitable premium event",
 "title defences":"title defence",
 "completed title reigns":"completed title reign",
 "booker's challenges":"booker's challenge"
};
export function formatAchievementRecorded(a:Pick<PromoterAchievement,"earned"|"category"|"progress"|"target"|"recorded"|"unit">):string{
 if(!a.earned)return a.progress.toLocaleString("en-GB")+" / "+a.target.toLocaleString("en-GB")+" "+a.unit;
 if(a.category==="MULTIPLAYER")return "";
 const actual=typeof a.recorded==="number"&&Number.isFinite(a.recorded)&&a.recorded>=a.target?
  Math.floor(a.recorded):a.progress;
 const unit=actual===1?(singularUnits[a.unit]??a.unit):a.unit;
 return "Recorded: "+actual.toLocaleString("en-GB")+" "+unit;
}
const weights:Record<AchievementTier,number>={FOUNDATION:1,SILVER:2,GOLD:4,ICON:7};
export function derivePromoterAchievements(input:PromoterAchievementCounters,rivalry:RivalryTrophyProgress={}){
 const achievements:PromoterAchievement[]=PROMOTER_ACHIEVEMENT_DEFINITIONS.map(d=>{
  const raw=input[d.metric];
  const value=Number.isFinite(raw)?Math.max(0,Math.floor(raw)):0;
  return {...d,earned:value>=d.target,progress:Math.min(value,d.target),recorded:value,
   percent:Math.min(100,Math.round(value/d.target*100))};
 });
 for(const [key,label,description,tier] of RIVALRY_TROPHIES){
  const earned=rivalry[key]===1;
  achievements.push({key,label,description,tier,category:"MULTIPLAYER",metric:key,
   earned,target:1,progress:earned?1:0,unit:"rivalry trophy",percent:earned?100:0});
 }
 const earnedCount=achievements.filter(a=>a.earned).length;
 // The locked achievement nearest to done. Ties keep the catalogue's order.
 const near=achievements.reduce<PromoterAchievement|null>((best,a)=>
  !a.earned&&(!best||a.progress/a.target>best.progress/best.target)?a:best,null);
 const nextUp=near&&{label:near.label,recorded:near.progress.toLocaleString("en-GB")+" of "+near.target.toLocaleString("en-GB")+" · "+near.unit};
 const prestigeScore=achievements.reduce((sum,a)=>sum+(a.earned?weights[a.tier]:0),0);
 const rank=prestigeScore>=85?"HALL OF FAME":prestigeScore>=45?"MAIN EVENT":
  prestigeScore>=22?"HEADLINER":prestigeScore>=8?"RISING STAR":"ROOKIE BOOKER";
 return {achievements,earnedCount,total:achievements.length,prestigeScore,rank,nextUp};
}
