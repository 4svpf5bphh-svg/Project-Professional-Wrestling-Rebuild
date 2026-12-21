import {privateMysteryChapterSql} from "./mystery-broadcast-sql.js";
import {describeMatchFinish} from "../domain/show-match-story.js";
import {PROGRAMME_HEAT_BANDS} from "../domain/programme-signals.js";
import type { SqlRows } from "./world-operations.js";
import type { WorldNewsStory } from "./world-news.js";

type PublicChapter = {
 promotion_id: string; promotion_name: string; programme_id: string; show_id: string;
 show_name: string; booking_class: string; kind: "MATCH" | "SEGMENT";
 week_index: number; started_week_index: number | null; payoff: string | null;
 crowd_response: number; actual_finish: string | null; winner_side: "A" | "B" | null;
 blueprint_id: string | null; title_name: string | null; side_a: string[]; side_b: string[];
 purpose: string | null; on_air: string[]; winner_names: string | null; match_sides: string[][] | null;
 human: boolean; prior_crowd: number | null; segment_kind: string | null;
 segment_headline: string | null; segment_summary: string | null; return_preview: boolean;
};

export async function readCertifiedProgrammeNews(tx: SqlRows, worldId: string, year: number, week: number) {
 // Begin with this week's certified shows. The lateral lookups retain the
 // show/key bounds even when PostgreSQL underestimates the historical tables.
 const rows = await tx.query<PublicChapter>(`
  WITH chapters AS (
   SELECT DISTINCT ON (p.promotion_id)
    p.promotion_id,p.programme_id,
    CASE WHEN d.booking_origin='AI' THEN p.started_week_index END started_week_index,
    CASE WHEN d.booking_origin='AI' THEN p.championship_id END championship_id,
    CASE WHEN d.booking_origin='AI' THEN p.creative_intent->>'blueprintId' END blueprint_id,
    d.booking_origin<>'AI' AS human,prior.crowd_response AS prior_crowd,
    played.kind AS segment_kind,coalesce(played.story_json ? 'certifiedReveal',false) AS revealed,
    left(played.story_json->>'headline',180) AS segment_headline,
    left(played.story_json->>'summary',420) AS segment_summary,
    a.show_id,a.slot_id,a.kind,a.week_index,a.crowd_response,a.winner_side,
    f.payoff,d.booking_class,coalesce(d.show_name,
     CASE WHEN d.booking_class='PREMIUM' THEN 'the premium event' ELSE 'television' END) show_name
   FROM ppw_completed_shows s
   JOIN LATERAL (
    SELECT booking_class,show_name,booking_origin FROM ppw_booking_drafts d
    WHERE (d.world_id,d.draft_id)=(s.world_id,s.show_id) LIMIT 1
   ) d ON true
   JOIN LATERAL (
    SELECT promotion_id,programme_id,draft_id,slot_id FROM ppw_programme_match_activities l
    WHERE (l.world_id,l.draft_id)=(s.world_id,s.show_id) OFFSET 0
   ) l ON true
   JOIN LATERAL (
    SELECT show_id,slot_id,kind,week_index,crowd_response,winner_side
    FROM ppw_programme_resolved_activities a
    WHERE (a.world_id,a.promotion_id,a.programme_id,a.show_id,a.slot_id)=
     (s.world_id,l.promotion_id,l.programme_id,l.draft_id,l.slot_id) LIMIT 1
   ) a ON true
   JOIN LATERAL (
    SELECT promotion_id,programme_id,started_week_index,championship_id,creative_intent
    FROM ppw_programmes p WHERE (p.world_id,p.promotion_id,p.programme_id)=
     (s.world_id,l.promotion_id,l.programme_id)
     AND ((d.booking_origin='AI' AND p.ai_authored) OR
      (d.booking_origin<>'AI' AND p.programme_format='RIVALRY')) LIMIT 1
   ) p ON true
   LEFT JOIN ppw_completed_show_segments played
    ON (played.world_id,played.show_id,played.slot_id)=(s.world_id,a.show_id,a.slot_id)
    AND played.authored_outcome='HAPPENS' AND a.kind='SEGMENT'
   LEFT JOIN LATERAL (
    SELECT recent.crowd_response FROM ppw_programme_resolved_activities recent
    WHERE (recent.world_id,recent.promotion_id,recent.programme_id)=(s.world_id,p.promotion_id,p.programme_id)
     AND recent.week_index<a.week_index
    ORDER BY recent.week_index DESC,recent.show_id DESC,recent.slot_id DESC LIMIT 1
   ) prior ON d.booking_origin<>'AI'
   LEFT JOIN LATERAL (
    SELECT payoff FROM ppw_programme_finales f
    WHERE (f.world_id,f.promotion_id,f.programme_id,f.show_id,f.slot_id)=
     (s.world_id,l.promotion_id,l.programme_id,a.show_id,a.slot_id) AND f.resolved_week_index=a.week_index LIMIT 1
   ) f ON true
   WHERE s.world_id=$1 AND s.year=$2 AND s.week=$3
    AND (d.booking_origin='AI' OR a.kind='MATCH' OR played.slot_id IS NOT NULL)
   ORDER BY p.promotion_id,(f.payoff IS NOT NULL) DESC,a.crowd_response DESC,a.show_id,a.slot_id
  ), edition AS (
   SELECT *,row_number() OVER(PARTITION BY human ORDER BY (payoff IS NOT NULL) DESC,
    (booking_class='PREMIUM') DESC,crowd_response DESC,promotion_id) AS desk_position
   FROM chapters
  )
  SELECT c.*,company.name promotion_name,t.name title_name,m.actual_finish,
   CASE WHEN NOT c.human THEN slot.payload#>>'{scene,purpose}' END AS purpose,
   coalesce(names.side_a,ARRAY[]::text[]) AS side_a,coalesce(names.side_b,ARRAY[]::text[]) AS side_b,
   coalesce(c.segment_kind='VIDEO_PACKAGE' AND slot.payload->>'videoPurpose'='RETURN_HYPE',false) AS return_preview,
   coalesce(roles.on_air,ARRAY[]::text[]) AS on_air,actual.winner_names,match_people.match_sides
  FROM edition c
  JOIN ppw_promotions company ON company.world_id=$1 AND company.promotion_id=c.promotion_id
  LEFT JOIN ppw_championships t ON (t.world_id,t.promotion_id,t.championship_id)=
   ($1,c.promotion_id,c.championship_id)
  LEFT JOIN ppw_completed_show_matches m ON (m.world_id,m.show_id,m.match_id)=($1,c.show_id,c.slot_id)
  JOIN ppw_card_slots slot ON (slot.world_id,slot.draft_id,slot.slot_id)=($1,c.show_id,c.slot_id)
  LEFT JOIN LATERAL (
   SELECT array_agg(person.name ORDER BY role.ordinality) on_air
   FROM jsonb_array_elements_text(
    CASE WHEN slot.payload#>>'{scene,purpose}'='MYSTERY_ATTACK' OR
     (slot.payload#>>'{scene,purpose}'='REVEAL_ATTACKER' AND NOT c.revealed) THEN '[]'::jsonb
     ELSE coalesce(slot.payload->'actorIds','[]'::jsonb) END ||
    CASE WHEN slot.payload->>'targetPresence'='MENTIONED' OR
     (c.segment_kind IN ('PROMO','INTERVIEW','CHALLENGE','VIDEO_PACKAGE') AND slot.payload->>'targetPresence' IS DISTINCT FROM 'ON_SCREEN')
     THEN '[]'::jsonb
     ELSE coalesce(slot.payload->'targetIds','[]'::jsonb) END) WITH ORDINALITY role(id,ordinality)
   JOIN ppw_people person ON person.world_id=$1 AND person.person_id=role.id
  ) roles ON c.kind='SEGMENT'
  LEFT JOIN LATERAL (
   SELECT string_agg(person.name,' & ' ORDER BY entry.ordinality) winner_names
   FROM jsonb_array_elements(CASE WHEN jsonb_typeof(slot.payload->'sides')='array' THEN
    coalesce((SELECT side->'participants' FROM jsonb_array_elements(slot.payload->'sides') side
     WHERE side->>'sideId'=m.actual_winner_side LIMIT 1),'[]'::jsonb)
    ELSE jsonb_build_array(slot.payload->'participants'->(CASE WHEN m.actual_winner_side='A' THEN 0 ELSE 1 END))
   END) WITH ORDINALITY entry(person,ordinality)
   JOIN ppw_people person ON person.world_id=$1 AND person.person_id=entry.person->>'personId'
  ) actual ON m.actual_winner_side IS NOT NULL
  LEFT JOIN LATERAL (
   SELECT jsonb_agg(side.names ORDER BY side.n) AS match_sides
   FROM (
    SELECT s.n,jsonb_agg(person.name ORDER BY entry.n) AS names
    FROM jsonb_array_elements(CASE WHEN jsonb_typeof(slot.payload->'sides')='array' THEN slot.payload->'sides'
     ELSE (SELECT coalesce(jsonb_agg(jsonb_build_object('participants',jsonb_build_array(p))),'[]'::jsonb)
      FROM jsonb_array_elements(coalesce(slot.payload->'participants','[]'::jsonb)) p) END)
     WITH ORDINALITY s(value,n)
    CROSS JOIN LATERAL jsonb_array_elements(s.value->'participants') WITH ORDINALITY entry(value,n)
    JOIN ppw_people person ON person.world_id=$1 AND person.person_id=entry.value->>'personId'
    GROUP BY s.n
   ) side
  ) match_people ON c.kind='MATCH'
  LEFT JOIN LATERAL (
   SELECT array_agg(person.name ORDER BY ref.position) FILTER(WHERE ref.side='A') side_a,
    coalesce(array_agg(person.name ORDER BY ref.position) FILTER(WHERE ref.side='B'),ARRAY[]::text[]) side_b
   FROM ppw_programme_side_refs ref
   JOIN ppw_people person ON person.world_id=ref.world_id AND person.person_id=ref.ref_id
   WHERE (ref.world_id,ref.promotion_id,ref.programme_id)=($1,c.promotion_id,c.programme_id)
  ) names ON NOT c.human
   AND CASE slot.payload#>>'{scene,purpose}'
    WHEN 'MYSTERY_ATTACK' THEN false
    WHEN 'REVEAL_ATTACKER' THEN c.revealed
    ELSE true END
   AND NOT ${privateMysteryChapterSql({world:"$1",promotion:"c.promotion_id",
    programme:"c.programme_id",show:"c.show_id",slot:"c.slot_id",week:"c.week_index"})}
  ORDER BY c.desk_position,(c.payoff IS NOT NULL) DESC,(c.booking_class='PREMIUM') DESC,c.crowd_response DESC,c.promotion_id
  LIMIT 6
 `, [worldId, year, week]);
 const official = rows.map(chapter=>chapter.human||!chapter.side_a.length?
  composeHumanRivalryChapter(chapter):composeChapter(chapter));
 const talk = rows.find(chapter => !chapter.human&&chapter.side_a.length>0&&(chapter.actual_finish === "PROTECTED_FINISH" ||
  chapter.purpose === "TEASE_BETRAYAL" || !chapter.payoff && chapter.crowd_response < 43));
 const dirt: WorldNewsStory[] = talk ? [{
  ...composeChapter(talk), key: "programme:dirt:" + talk.programme_id,
  desk: "DIRT", certainty: "SPECULATION",
  title: (talk.actual_finish === "PROTECTED_FINISH" ? "Unfinished business at " :
   talk.purpose === "TEASE_BETRAYAL" ? "How solid is the partnership at " :
   "Can the crowd be won over at ") + talk.promotion_name + "?",
  summary: talk.actual_finish === "PROTECTED_FINISH" ?
   "The first encounter ended without a clean decision. The sheets are asking how long the two sides can be kept apart." :
   talk.purpose === "TEASE_BETRAYAL" ?
    "After the interview aired, the sheets picked up on the friction between the partners. Whether it costs them in the ring is open to speculation." :
    "This week's chapter drew a muted response. The sheets are speculating about whether the rivalry needs a change of direction.",
 }] : [];
 return [...official, ...dirt];
}

/** Wire copy describes the story in words. Internal blueprint labels such as
 * "A test of respect" read as menu items when dropped into a headline. */
const STORY_PHRASES: Record<string, { one: string; many: string; noun: string }> = {
 BETRAYAL: { one: "shows the first cracks in a partnership", many: "show the first cracks in their partnership", noun: "the fraying partnership" },
 UNEASY_ALLIANCE: { one: "strikes an uneasy alliance", many: "strike an uneasy alliance", noun: "the uneasy alliance" },
 FACTION_CIVIL_WAR: { one: "exposes a rift inside the faction", many: "expose a rift inside their faction", noun: "the faction's civil war" },
 JEALOUSY: { one: "starts a fight for the spotlight", many: "start fighting over the spotlight", noun: "the fight for the spotlight" },
 GENERATIONS: { one: "takes on the old guard", many: "begin a battle between generations", noun: "the generational clash" },
 UNDERDOG: { one: "sets out to prove the doubters wrong", many: "set up an underdog story", noun: "the underdog's fight" },
 RESPECT: { one: "demands respect", many: "begin a fight for respect", noun: "the fight for respect" },
 MENTOR: { one: "takes on a protégé", many: "begin a mentor-and-protégé story", noun: "the mentor-and-protégé story" },
 TITLE_CHASE: { one: "begins the road to the championship", many: "begin the road to the championship", noun: "the road to the championship" },
 REDEMPTION: { one: "begins a road to redemption", many: "begin a redemption story", noun: "the redemption story" },
 LOSING_STREAK: { one: "sets out to end a losing run", many: "begin a comeback story", noun: "the comeback" },
 SLOW_BURN_VILLAIN: { one: "shows a darker side", many: "begin a slow-burning feud", noun: "the slow-burning feud" },
 CORRUPTED_CHAMPION: { one: "starts bending the rules", many: "begin a fight over a corrupted reign", noun: "the corrupted reign" },
 DESCENT: { one: "starts down a darker path", many: "begin a darker story", noun: "the descent into darkness" },
 VENDETTA: { one: "starts a personal vendetta", many: "begin a personal vendetta", noun: "the personal vendetta" },
 POWER_STRUGGLE: { one: "makes a play for power", many: "begin a power struggle", noun: "the power struggle" },
};
const DEFAULT_STORY = { one: "starts a new rivalry", many: "start a new rivalry", noun: "the rivalry" };
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const plural = (names: string) => / & | and /.test(names);

export function composeHumanRivalryChapter(c:Pick<PublicChapter,
 "promotion_id"|"promotion_name"|"programme_id"|"show_id"|"show_name"|"kind"|"payoff"|
 "crowd_response"|"prior_crowd"|"actual_finish"|"winner_side"|"winner_names"|"match_sides"|
 "on_air"|"segment_kind"|"segment_headline"|"segment_summary"|"return_preview">):WorldNewsStory{
 const matchup=c.match_sides?.length?c.match_sides.map(side=>side.join(" & ")).join(" vs "):"";
 const people=[...new Set(c.on_air)].join(" and ");
 const cast=matchup||people||c.promotion_name;
 const event=c.show_name;
 const hot=c.crowd_response>=PROGRAMME_HEAT_BANDS.hot;
 const cooling=c.prior_crowd!==null&&c.prior_crowd>=PROGRAMME_HEAT_BANDS.hot&&
  c.crowd_response<PROGRAMME_HEAT_BANDS.building;
 const method=c.actual_finish?describeMatchFinish({actualFinish:c.actual_finish,actualWinnerSide:c.winner_side,
  winnerNames:c.winner_names?.split(" & ")??[],participants:c.match_sides?.flat()??[]}).summary:"";
 const scene=c.segment_summary?.trim()||
  (people?people+" appeared in a rivalry scene at "+event+".":"A rivalry scene aired at "+event+".");
 const report=c.kind==="MATCH"?(matchup?matchup+" met at "+event+". ":"A rivalry match took place at "+event+". ")+method:scene;
 const standout=hot&&["ATTACK","POST_MATCH_ASSAULT","TURN"].includes(c.segment_kind??"");
 const title=c.payoff?"A rivalry reaches its payoff at "+event:
  c.return_preview?"A return preview moves the rivalry forward at "+event:
  standout&&c.segment_headline?c.segment_headline+" at "+event:
  c.prior_crowd===null?cast+(matchup||plural(people)?" open":" opens")+" a rivalry at "+event:
  cooling?"A quieter rivalry chapter at "+event:
  hot?"The rivalry draws a strong reaction at "+event:
  "Another rivalry chapter at "+event;
 const recap=c.payoff?"That was the final chapter of the rivalry.":
  cooling?"The crowd was quieter than it was for the previous chapter.":
  hot?"The chapter drew a strong crowd reaction.":"";
 return {key:"programme:official:"+c.programme_id,desk:"OFFICIAL",certainty:"CONFIRMED",
  promotionId:c.promotion_id,promotionName:c.promotion_name,showId:c.show_id,
  title:title.slice(0,240),summary:[report.trim(),recap].filter(Boolean).join(" ").slice(0,600),
  sourceKind:c.kind==="MATCH"?"MATCH":"ANGLE"};
}

function composeChapter(c: PublicChapter): WorldNewsStory {
 const first = c.side_a[0] ?? c.promotion_name;
 const opponent = c.side_b.join(" & ") || c.side_a.slice(1).join(" & ");
 const firstSide = c.side_a.join(" & ") || first;
 const cast = opponent ? (c.side_b.length ? firstSide : first) + " and " + opponent : first;
 const story = (c.blueprint_id?STORY_PHRASES[c.blueprint_id]:null) ?? DEFAULT_STORY;
 const format = story.noun;
 const event = c.show_name;
 const result = c.winner_names;
 const matchup=c.match_sides?.length?c.match_sides.map(side=>side.join(" & ")).join(" vs "):"";
 const method=c.actual_finish?describeMatchFinish({actualFinish:c.actual_finish,actualWinnerSide:c.winner_side,
  winnerNames:result?.split(" & ")??[],participants:c.match_sides?.flat()??[]}).summary:"";
 const matchContext=matchup?matchup+" at "+event+". ":"";
 let headline: string, summary: string;
 if (c.payoff === "TITLE_SHOWDOWN") {
  headline = (matchup||cast) + " settle the " + (c.title_name ?? "championship") + " chase";
  summary = "The title pursuit reached its showdown at " + event + ". " +
   (matchContext+method||"The deciding match closed the pursuit.");
 } else if (c.payoff) {
  headline = c.payoff === "BETRAYAL" ? first + " turns on " + opponent : cast + (opponent ? " bring " : " brings ") + format + " to a close";
  summary = c.payoff === "BETRAYAL" ? "The partnership broke down in an on-air attack at " + event + "." :
   capital(format) + " reached its final chapter at " + event + "." + (result ? " " + result + " won the deciding match." : "");
 } else if (c.actual_finish === "INJURY_STOPPAGE") {
  headline = cast + " cut short by a referee stoppage";
  summary = (matchContext||"At "+event+", the match was stopped. ")+method;
 } else if (c.actual_finish === "PROTECTED_FINISH") {
  headline = matchup?matchup+" ends without a clean decision":first+" has unfinished business at "+event;
  summary = (matchup||"The match")+" at "+event+" ended without a clean decision."+
   (result?" "+result+(plural(result)?" were":" was")+" awarded the win.":"");
 } else if (c.purpose === "TARGET_CHAMPIONSHIP") {
  headline = first + " sets sights on " + (c.title_name ?? "the championship");
  summary = "On " + event + ", " + first + (opponent && c.started_week_index!==null && c.week_index>c.started_week_index ? " challenged " + opponent + " for a title opportunity." :
   " made the title pursuit public.");
 } else if (c.purpose === "BUILD_ANTICIPATION") {
  headline = c.promotion_name + " puts the spotlight on " + c.on_air.join(" and ");
  summary = "A video on " + event + " retraced " + format + " for the audience.";
 } else if (c.week_index === c.started_week_index) {
  headline = (c.on_air[0] ?? first) +
   (c.on_air.length > 1 ? " and " + c.on_air.slice(1).join(" and ") + " " + story.many : " " + story.one);
  summary = "An opening scene on " + event + " gave the promotion's audience its first look at the story.";
 } else if (c.kind === "MATCH") {
  headline = result ? result + (plural(result) ? " win at " : " wins at ") + event : cast + " meet at " + event;
  summary = matchContext+(method||"The bout took place at "+event+".")+" It was part of "+format+".";
 } else {
  const performers = c.on_air.join(" and ") || cast;
  headline = c.purpose === "TEASE_BETRAYAL" ? "Cracks show between " + performers :
   performers + (plural(performers) ? " add" : " adds") + " a chapter to " + format + " at " + event;
  summary = c.purpose === "TEASE_BETRAYAL" ?
   "The scene at " + event + " put the partnership under strain on screen." :
   performers + " appeared in the latest chapter of " + format + " at " + event + ".";

 }
 return { key: "programme:official:" + c.programme_id, desk: "OFFICIAL", certainty: "CONFIRMED",
  promotionId: c.promotion_id, promotionName: c.promotion_name, showId: c.show_id,
  title: headline.slice(0, 240), summary: summary.slice(0, 600),
  sourceKind: c.kind === "MATCH" ? "MATCH" : "ANGLE" };
}
