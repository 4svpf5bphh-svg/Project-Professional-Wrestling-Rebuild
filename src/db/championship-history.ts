/** The original championship directory/lineage, rebuilt as two-query
 * bounded reads. World title history is shared; contracts and finances are not.
 * Neither endpoint loads a World snapshot or reads unbounded reign histories.
 */
import type {HeritageRule} from "../domain/championship-heritage-rule.js";
import {activeInterimJoin,qualifyingInjurySql} from "./interim-championships.js";
import type {TransactionPool} from "./transaction.js";
import {withSqlClient} from "./postgres.js";
import {readEarnedTitleContendersInTransaction} from "./earned-title-contenders.js";
import type {EarnedContender} from "../domain/earned-contenders.js";

type ChampionPortrait={personId:string;name:string};
export interface ChampionshipCard {
 promotionId:string;championshipId:string;promotionName:string;name:string;
 division:"SINGLES"|"TAG";bookingDivision?:"MEN"|"WOMEN"|null;
 status:"ACTIVE"|"INACTIVE";prestige:number;
 /** Explicit primary/secondary hierarchy; old client fixtures may omit it. */
 titleRole?:"PRIMARY"|"SECONDARY";lastPrestigeChange?:number;
 lastContestWeekIndex?:number|null;defenceExemptWeeks?:number;
 currentReignId:string|null;holderId:string|null;holderType:"PERSON"|"TEAM"|null;
 holderName:string|null;defenses:number;holderMembers?:ChampionPortrait[];
 interim?:{holderName:string|null;holderMembers?:ChampionPortrait[];defenses:number;unifyByWeekIndex:number|null};
 interimEligible?:boolean;heritageRule?:HeritageRule;
}
export interface ChampionshipDirectory {
 worldName:string;year:number;week:number;worldRevision:number;canEdit:boolean;
 viewerPromotionId:string;
 titles:ChampionshipCard[];
 /** Private promotion-only 26-week form; World titles reveal no rival plans. */
 contenders?:Record<string,EarnedContender[]>;
}
export interface ReignCursor {startWeekIndex:number;reignId:string}
export interface ChampionshipReign {
 reignId:string;holderId:string;holderType:"PERSON"|"TEAM";holderName:string;
 status:"ACTIVE"|"ENDED";startWeekIndex:number;endedWeekIndex:number|null;
 defenses:number;isCurrent:boolean;endReason?:string;reignKind?:"LINEAL"|"INTERIM";
}
export interface ChampionshipHistory {
 championship:ChampionshipCard;reigns:ChampionshipReign[];
 nextCursor:ReignCursor|null;
}
const validId=(s:string)=>typeof s==="string"&&s.length>0&&s.length<=200;
const requireId=(s:string)=>{if(!validId(s))throw new Error("Invalid championship scope");};
const teamPortraits=(alias:string)=>`(
 SELECT jsonb_agg(jsonb_build_object('personId',member.person_id,'name',member.name) ORDER BY member.person_id)
 FROM ppw_tag_team_members partner JOIN ppw_people member USING(world_id,person_id)
 WHERE (partner.world_id,partner.team_id)=(${alias}.world_id,${alias}.team_id) AND partner.active
)`;
const baseSelect=(includeEligibility=false)=>`
 SELECT c.promotion_id,c.championship_id,p.name AS promotion_name,
 c.name,c.division,c.status,c.prestige,c.current_reign_id,c.heritage_rule,
 c.title_role,c.last_prestige_change,c.last_contest_week_index,c.defence_exempt_weeks,c.booking_division,
 r.holder_type,COALESCE(r.person_id,r.team_id) AS holder_id,
 COALESCE(person.name,team.name) AS holder_name,
 CASE WHEN r.team_id IS NOT NULL THEN ${teamPortraits("r")} END AS holder_members,
 COALESCE(r.defenses,0)::integer AS defenses,
 (cycle.opened_week_index IS NOT NULL) AS cycle_open,cycle.unify_by_week_index,
 coalesce(interim_person.name,interim_team.name) AS interim_holder_name,
 CASE WHEN interim.person_id IS NOT NULL THEN jsonb_build_array(
  jsonb_build_object('personId',interim.person_id,'name',interim_person.name))
  WHEN interim.team_id IS NOT NULL THEN ${teamPortraits("interim")} END AS interim_holder_members,
 coalesce(interim.defenses,0) AS interim_defenses
 ${includeEligibility?`,CASE WHEN c.promotion_id=$2 AND c.status='ACTIVE' AND cycle.opened_week_index IS NULL
  AND ($3::integer>0) THEN EXISTS(SELECT FROM (${qualifyingInjurySql("$3")}) AS injury(week_index)
   WHERE injury.week_index IS NOT NULL AND NOT EXISTS(
    SELECT FROM ppw_interim_title_cycles old WHERE
    (old.world_id,old.promotion_id,old.championship_id,old.lineal_reign_id,old.injury_week_index)=
    (c.world_id,c.promotion_id,c.championship_id,r.reign_id,injury.week_index)))
  ELSE false END AS interim_eligible`:""}
 FROM ppw_championships c
 JOIN ppw_promotions p ON p.world_id=c.world_id AND p.promotion_id=c.promotion_id
 LEFT JOIN ppw_championship_reigns r ON r.world_id=c.world_id
  AND r.promotion_id=c.promotion_id AND r.championship_id=c.championship_id
  AND r.reign_id=c.current_reign_id AND r.status='ACTIVE'
 LEFT JOIN ppw_people person ON person.world_id=r.world_id AND person.person_id=r.person_id
 LEFT JOIN ppw_tag_teams team ON team.world_id=r.world_id AND team.team_id=r.team_id
 ${activeInterimJoin}
 LEFT JOIN ppw_people interim_person ON (interim_person.world_id,interim_person.person_id)=(interim.world_id,interim.person_id)
 LEFT JOIN ppw_tag_teams interim_team ON (interim_team.world_id,interim_team.team_id)=(interim.world_id,interim.team_id)
`;
type TitleRow={
 promotion_id:string;championship_id:string;promotion_name:string;name:string;
 division:"SINGLES"|"TAG";booking_division:"MEN"|"WOMEN"|null;
 status:"ACTIVE"|"INACTIVE";prestige:number;
 title_role:"PRIMARY"|"SECONDARY";last_prestige_change:number;
 last_contest_week_index:number|null;defence_exempt_weeks:number;
 current_reign_id:string|null;holder_type:"PERSON"|"TEAM"|null;
 holder_id:string|null;holder_name:string|null;defenses:number;
 holder_members:ChampionPortrait[]|null;interim_holder_members:ChampionPortrait[]|null;
 cycle_open:boolean;unify_by_week_index:number|null;
 heritage_rule:HeritageRule|null;interim_holder_name:string|null;interim_defenses:number;interim_eligible?:boolean;
};
const card=(r:TitleRow):ChampionshipCard=>({
 promotionId:r.promotion_id,championshipId:r.championship_id,promotionName:r.promotion_name,
 name:r.name,division:r.division,bookingDivision:r.booking_division,
 status:r.status,prestige:r.prestige,
 titleRole:r.title_role,lastPrestigeChange:r.last_prestige_change,
 lastContestWeekIndex:r.last_contest_week_index,
 ...(r.defence_exempt_weeks>0?{defenceExemptWeeks:r.defence_exempt_weeks}:{}),
 currentReignId:r.current_reign_id,
 holderId:r.holder_id,holderType:r.holder_type,holderName:r.holder_name,
 defenses:r.defenses,
 ...(r.holder_members?.length?{holderMembers:r.holder_members}:{}),
 ...(r.cycle_open?{interim:{holderName:r.interim_holder_name,defenses:r.interim_defenses,
  ...(r.interim_holder_members?.length?{holderMembers:r.interim_holder_members}:{}),
  unifyByWeekIndex:r.unify_by_week_index}}:{}),
 ...(r.interim_eligible?{interimEligible:true}:{}),
 ...(r.heritage_rule?{heritageRule:r.heritage_rule}:{}),
});
/** Verify active control once; the response contains only public World history. */
async function assertController(tx:{query<T extends Record<string,unknown>>(sql:string,
 params:readonly unknown[]):Promise<readonly T[]>},
 worldId:string,playerId:string,viewerPromotionId:string){
 const owner=await tx.query<{world_name:string;year:number;week:number;
  revision:string|number;can_edit:boolean}>(`
 SELECT w.name AS world_name,w.year,w.week,w.revision,
 (w.phase='OPEN' AND w.next_lock_at>clock_timestamp()) AS can_edit
 FROM ppw_worlds w
 JOIN ppw_memberships m ON m.world_id=w.world_id
 JOIN ppw_promotion_controls pc ON pc.world_id=w.world_id AND pc.player_id=m.player_id
 JOIN ppw_promotions p ON p.world_id=pc.world_id AND p.promotion_id=pc.promotion_id
 WHERE w.world_id=$1 AND m.player_id=$2 AND m.status='ACTIVE'
 AND pc.promotion_id=$3 AND pc.active AND p.lifecycle='ACTIVE'`,
 [worldId,playerId,viewerPromotionId]);
 if(owner.length!==1)throw new Error("Championship history access denied");
 return owner[0]!;
}
export async function readChampionshipDirectory(pool:TransactionPool,
 worldId:string,playerId:string,viewerPromotionId:string):Promise<ChampionshipDirectory>{
 [worldId,playerId,viewerPromotionId].forEach(requireId);
 return withSqlClient(pool,async tx=>{
  const owner=await assertController(tx,worldId,playerId,viewerPromotionId);
  const rows=await tx.query<TitleRow>(baseSelect(true)+`
 WHERE c.world_id=$1
 ORDER BY CASE WHEN c.status='ACTIVE' THEN 0 ELSE 1 END,
 c.prestige DESC,p.name,c.name,c.championship_id LIMIT 201`,[worldId,viewerPromotionId,(owner.year-1)*52+owner.week-1]);
  if(rows.length>200)throw new Error("World championship directory exceeds safe page limit");
  const titles=rows.map(card);
  const contenders=await readEarnedTitleContendersInTransaction(
   tx,worldId,viewerPromotionId,(owner.year-1)*52+owner.week-1,
   titles.filter(t=>t.promotionId===viewerPromotionId));
  return {worldName:owner.world_name,year:owner.year,week:owner.week,
   worldRevision:Number(owner.revision),canEdit:owner.can_edit,
   viewerPromotionId,titles,contenders};
 });
}
export async function readChampionshipHistory(pool:TransactionPool,
 worldId:string,playerId:string,viewerPromotionId:string,
 titlePromotionId:string,championshipId:string,cursor:ReignCursor|null=null,
):Promise<ChampionshipHistory>{
 [worldId,playerId,viewerPromotionId,titlePromotionId,championshipId].forEach(requireId);
 if(cursor&&(!Number.isSafeInteger(cursor.startWeekIndex)||cursor.startWeekIndex<0||
   !validId(cursor.reignId)))throw new Error("Invalid championship lineage cursor");
 return withSqlClient(pool,async tx=>{
  await assertController(tx,worldId,playerId,viewerPromotionId);
  const title=await tx.query<TitleRow>(baseSelect()+`
 WHERE c.world_id=$1 AND c.promotion_id=$2 AND c.championship_id=$3`,
 [worldId,titlePromotionId,championshipId]);
  if(title.length!==1)throw new Error("Championship not found");
  const rows=await tx.query<{
   reign_id:string;holder_type:"PERSON"|"TEAM";holder_id:string;holder_name:string;
   status:"ACTIVE"|"ENDED";start_week_index:number;ended_week_index:number|null;end_reason?:string|null;defenses:number;reign_kind:"LINEAL"|"INTERIM";
  }>(`
 SELECT r.reign_id,r.holder_type,COALESCE(r.person_id,r.team_id) AS holder_id,
 COALESCE(person.name,team.name,'Unknown wrestler or team') AS holder_name,
 r.status,r.start_week_index,r.ended_week_index,r.end_reason,r.defenses,r.reign_kind
 FROM ppw_championship_reigns r
 LEFT JOIN ppw_people person ON person.world_id=r.world_id AND person.person_id=r.person_id
 LEFT JOIN ppw_tag_teams team ON team.world_id=r.world_id AND team.team_id=r.team_id
 WHERE r.world_id=$1 AND r.promotion_id=$2 AND r.championship_id=$3
 AND ($4::integer IS NULL OR
    (r.start_week_index,r.reign_id)<($4::integer,$5::text))
 ORDER BY r.start_week_index DESC,r.reign_id DESC LIMIT 16`,
 [worldId,titlePromotionId,championshipId,cursor?.startWeekIndex??null,cursor?.reignId??null]);
  const page=rows.slice(0,15);
  const last=page.at(-1);
  return {championship:card(title[0]!),reigns:page.map(r=>({
    reignId:r.reign_id,holderId:r.holder_id,holderType:r.holder_type,
    holderName:r.holder_name,status:r.status,startWeekIndex:r.start_week_index,
    endedWeekIndex:r.ended_week_index,defenses:r.defenses,
    ...(r.end_reason?{endReason:r.end_reason}:{}),
    ...(r.reign_kind==="INTERIM"?{reignKind:r.reign_kind}:{}),
    isCurrent:r.reign_id===title[0]!.current_reign_id&&r.status==="ACTIVE"
  })),nextCursor:rows.length>15&&last?
    {startWeekIndex:last.start_week_index,reignId:last.reign_id}:null};
 });
}
