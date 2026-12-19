import type {RivalryTrophyProgress} from "../domain/promoter-achievements.js";
/** Account-scoped earned Kayfabe Points. Never modifies game outcomes or talent stats.
 * A created wrestler enters the ordinary shared free-agent market, never the buyer's roster.
 */
import {createHash,randomUUID} from "node:crypto";
import {EVENT_POSTER_SKINS,EVENT_POSTER_KP_PRICE,eventPosterBySku,eventPosterByStyle,type EventPosterSku} from "../domain/event-poster-skins.js";
import {STAFF_OFFICE_THEMES,STAFF_OFFICE_THEME_KP_PRICE,staffOfficeThemeBySku,staffOfficeThemeByStyle,type StaffOfficeThemeSku} from "../domain/staff-office-themes.js";
import {BROADCAST_PACKAGES,BROADCAST_PACKAGE_KP_PRICE,broadcastPackageBySku,broadcastPackageByStyle,type BroadcastPackageSku} from "../domain/broadcast-packages.js";
import {withWorldTransaction,type TransactionPool} from "./transaction.js";
import {SPECIAL_MOMENTS} from "../domain/special-moments.js";
import {withSqlClient} from "./postgres.js";
import {worldStaff} from "../domain/world-staff.js";
import type {SqlRows} from "./world-operations.js";
import {createKpWrestlerPersona,validateKpCreatedIdentity,kpWrestlerCreateOptions,
 type KpCreatedIdentity} from "../domain/kp-create-wrestler.js";
import {findLegend,LEGEND_TIER_PRICES} from "../domain/legends-catalogue.js";
import {promoterAchievementCountersSql} from "./promoter-achievement-sql.js";
import {bookersChallengeMetSql} from "./bookers-challenge.js";
import {BOOKERS_CHALLENGE_BONUS,bookersChallenge} from "../domain/bookers-challenge.js";
import {derivePromoterAchievements,EMPTY_PROMOTER_COUNTERS,
 type PromoterAchievementCounters,type AchievementMetric}
 from "../domain/promoter-achievements.js";

export const kpPublicationEligibleSql=(issue:string,player:string)=>`NOT EXISTS(
 SELECT FROM ppw_kp_account_resets reset WHERE reset.player_id=${player}
  AND coalesce(${issue}.published_at,'-infinity'::timestamptz)<=reset.completed_at)`;

/** Certified shows by this promotion, after the player's beta KP reset, not yet credited. */
export const kpUnclaimedWeeksSql=(world:string,promotion:string,player:string)=>`
 SELECT n.year,n.week FROM ppw_world_news_weeks n
 WHERE n.world_id=${world} AND ${kpPublicationEligibleSql("n",player)}
  AND EXISTS(SELECT 1 FROM ppw_completed_shows c WHERE c.world_id=n.world_id
   AND c.promotion_id=${promotion} AND c.year=n.year AND c.week=n.week)
  AND NOT EXISTS(SELECT 1 FROM ppw_kp_week_grants g WHERE g.player_id=${player}
   AND g.world_id=n.world_id AND g.year=n.year AND g.week=n.week)`;

export const KP_WEEKLY_AWARD=100;
export const KP_STAFF_ALIAS_COST=350;
export const KP_CREATE_TALENT_COST=3000;
export const KP_CATALOGUE=[
 {sku:"BRAND_CHROME",label:"Chrome promotion crest",price:200,kind:"BRAND"},
 {sku:"BRAND_NEON",label:"Neon promotion crest",price:350,kind:"BRAND"},
 {sku:"BRAND_GOLD",label:"Gold promotion crest",price:600,kind:"BRAND"},
 {sku:"BADGE_GOLD",label:"Gold achievement display",price:350,kind:"BADGE"},
 {sku:"BADGE_PLATINUM",label:"Platinum achievement display",price:650,kind:"BADGE"},
 {sku:"RESULTS_TERRITORY_TV",label:"Territory TV · vintage show results",price:1000,kind:"RESULTS_SKIN"},
 {sku:"RESULTS_FIGHT_NIGHT",label:"Fight Night · professional match reports",price:1000,kind:"RESULTS_SKIN"},
 {sku:"RESULTS_UNDERGROUND_ZINE",label:"Underground Zine · indie wrestling fanzine",price:1000,kind:"RESULTS_SKIN"},
 {sku:"RESULTS_RETRO_BOOKER_02",label:"Retro Booker ’02 · classic PC wrestling results",price:1000,kind:"RESULTS_SKIN"},
 ...EVENT_POSTER_SKINS.map(p=>({...p,price:EVENT_POSTER_KP_PRICE,kind:"EVENT_POSTER" as const})),
 ...STAFF_OFFICE_THEMES.map(t=>({...t,price:STAFF_OFFICE_THEME_KP_PRICE,kind:"STAFF_OFFICE_THEME" as const})),
 ...BROADCAST_PACKAGES.map(p=>({...p,price:BROADCAST_PACKAGE_KP_PRICE,kind:"BROADCAST_PACKAGE" as const})),
 ...SPECIAL_MOMENTS.map(p=>({...p,kind:"SPECIAL_MOMENT" as const}))
] as const;
type BrandSku="BRAND_CHROME"|"BRAND_NEON"|"BRAND_GOLD";
type BadgeSku="BADGE_GOLD"|"BADGE_PLATINUM";
type ResultsSkinSku="RESULTS_TERRITORY_TV"|"RESULTS_FIGHT_NIGHT"|"RESULTS_UNDERGROUND_ZINE"|"RESULTS_RETRO_BOOKER_02";
const resultsStyle=(sku:ResultsSkinSku):"TERRITORY_TV"|"FIGHT_NIGHT"|"UNDERGROUND_ZINE"|"RETRO_BOOKER_02"=>
 sku==="RESULTS_FIGHT_NIGHT"?"FIGHT_NIGHT":
 sku==="RESULTS_UNDERGROUND_ZINE"?"UNDERGROUND_ZINE":
 sku==="RESULTS_RETRO_BOOKER_02"?"RETRO_BOOKER_02":"TERRITORY_TV";
export type KpSku=typeof KP_CATALOGUE[number]["sku"];
export type KpScope={worldId:string;promotionId:string;playerId:string};
export type KpAction=
 |{kind:"BUY";sku:KpSku;requestId:string}
 |{kind:"APPLY_BRAND";sku:BrandSku;requestId:string}
 |{kind:"APPLY_BADGE";sku:BadgeSku;requestId:string}
 |{kind:"CLEAR_BADGE";requestId:string}
 |{kind:"APPLY_RESULTS_SKIN";sku:ResultsSkinSku;requestId:string}
 |{kind:"CLEAR_RESULTS_SKIN";requestId:string}
 |{kind:"APPLY_EVENT_POSTER";sku:EventPosterSku;requestId:string}
 |{kind:"CLEAR_EVENT_POSTER";requestId:string}
 |{kind:"SET_SERIES_EVENT_POSTER";seriesId:string;sku:EventPosterSku;requestId:string}
 |{kind:"CLEAR_SERIES_EVENT_POSTER";seriesId:string;requestId:string}
 |{kind:"APPLY_STAFF_OFFICE_THEME";sku:StaffOfficeThemeSku;requestId:string}
 |{kind:"CLEAR_STAFF_OFFICE_THEME";requestId:string}
 |{kind:"APPLY_BROADCAST_PACKAGE";sku:BroadcastPackageSku;requestId:string}
 |{kind:"CLEAR_BROADCAST_PACKAGE";requestId:string}
 |{kind:"RENAME_STAFF";staffId:string;name:string;requestId:string}
 |({kind:"CREATE_WRESTLER";requestId:string}&KpCreatedIdentity)
 |{kind:"COLLECT_LEGEND";legendId:string;requestId:string};
const validId=(v:string)=>typeof v==="string"&&v.length>0&&v.length<=200;
function cleanName(value:string){
 if(typeof value!=="string")throw new Error("A name is required");
 const name=value.trim().replace(/\s+/g," ");
 if(name.length<3||name.length>48||!/^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u.test(name))
  throw new Error("Use a 3–48 character name with letters and ordinary punctuation");
 return name;
}
export const catalogueItem=(sku:string)=>KP_CATALOGUE.find(p=>p.sku===sku)??null;
export function validateKpAction(action:KpAction){
 if(!action||!validId(action.requestId))throw new Error("Invalid Kayfabe request");
 if(action.kind==="BUY"||action.kind==="APPLY_BRAND"||action.kind==="APPLY_BADGE"||action.kind==="APPLY_RESULTS_SKIN"||action.kind==="APPLY_EVENT_POSTER"||action.kind==="APPLY_STAFF_OFFICE_THEME"||action.kind==="APPLY_BROADCAST_PACKAGE"){
  const item=catalogueItem(action.sku);
  if(!item||(action.kind==="APPLY_BRAND"&&item.kind!=="BRAND")||
   (action.kind==="APPLY_BADGE"&&item.kind!=="BADGE")||
   (action.kind==="APPLY_RESULTS_SKIN"&&item.kind!=="RESULTS_SKIN")||
    (action.kind==="APPLY_EVENT_POSTER"&&item.kind!=="EVENT_POSTER")||
   (action.kind==="APPLY_STAFF_OFFICE_THEME"&&item.kind!=="STAFF_OFFICE_THEME")||
    (action.kind==="APPLY_BROADCAST_PACKAGE"&&item.kind!=="BROADCAST_PACKAGE"))
   throw new Error("Unknown Kayfabe Points item");
 }else if(action.kind==="CLEAR_BADGE"||action.kind==="CLEAR_RESULTS_SKIN"||action.kind==="CLEAR_EVENT_POSTER"||action.kind==="CLEAR_STAFF_OFFICE_THEME"||action.kind==="CLEAR_BROADCAST_PACKAGE"){
  // The standard look is always available and costs nothing.
 }else if(action.kind==="SET_SERIES_EVENT_POSTER"||
  action.kind==="CLEAR_SERIES_EVENT_POSTER"){
  if(!validId(action.seriesId))throw new Error("Unknown premium event");
  if(action.kind==="SET_SERIES_EVENT_POSTER"&&!eventPosterBySku(action.sku))
   throw new Error("Unknown animated event poster");
 }else if(action.kind==="RENAME_STAFF"){
  if(!validId(action.staffId))throw new Error("Unknown staff member");
  cleanName(action.name);
 }else if(action.kind==="CREATE_WRESTLER"){
  validateKpCreatedIdentity(action);
 }else if(action.kind==="COLLECT_LEGEND"){
  if(!findLegend(action.legendId))throw new Error("Unknown collectible legend");
 }else throw new Error("Unknown Kayfabe Points action");
 return action;
}
async function assertOwner(tx:SqlRows,s:KpScope){
 const rows=await tx.query<{year:number;week:number;can_edit:boolean;name:string}>(`
 SELECT w.year,w.week,p.name,
  (w.phase='OPEN' AND w.next_lock_at>clock_timestamp()) AS can_edit
 FROM ppw_worlds w JOIN ppw_promotion_controls c ON c.world_id=w.world_id
  AND c.player_id=$2 AND c.promotion_id=$3 AND c.active
 JOIN ppw_memberships m ON m.world_id=c.world_id AND m.player_id=c.player_id
  AND m.status='ACTIVE'
 JOIN ppw_promotions p ON p.world_id=c.world_id AND p.promotion_id=c.promotion_id
  AND p.lifecycle='ACTIVE'
 WHERE w.world_id=$1 LIMIT 1`,[s.worldId,s.playerId,s.promotionId]);
 if(rows.length!==1)throw new Error("Only your active promotion may use Kayfabe Points");
 return rows[0]!;
}
async function lockWallet(tx:SqlRows,id:string){
 await tx.query("INSERT INTO ppw_kp_wallets(player_id) VALUES($1) ON CONFLICT DO NOTHING",[id]);
 const r=await tx.query<{balance:string}>(`
  SELECT balance::text FROM ppw_kp_wallets WHERE player_id=$1 FOR UPDATE`,[id]);
 if(r.length!==1)throw new Error("Kayfabe wallet unavailable");
 return Number(r[0]!.balance);
}
/** One request over certified records, shared by the KP preview and full
 *  Trophy Room. Indexes remain World/promotion scoped; no per-card queries. */
async function queryPromoterCounters(tx:SqlRows,s:KpScope){
 const result=await tx.query<Record<AchievementMetric,string>&{badge_style:string|null;kp_balance:string|null;rivalry:RivalryTrophyProgress|null}>(
  promoterAchievementCountersSql("$1","$2",
   "(SELECT style FROM ppw_kp_badge_styles WHERE player_id=$3) AS badge_style, (SELECT balance::text FROM ppw_kp_wallets WHERE player_id=$3) AS kp_balance","$3"),
  [s.worldId,s.promotionId,s.playerId]);
 const stats={...EMPTY_PROMOTER_COUNTERS};
 const row=result[0];
 for(const key of Object.keys(stats) as AchievementMetric[]){
  const value=Number(row?.[key]??0);
  stats[key]=Number.isFinite(value)&&value>=0?value:0;
 }
 return {stats,rivalry:row?.rivalry??{},activeBadge:row?.badge_style??null,kpBalance:Number(row?.kp_balance??0)};
}
/** Only executed when Trophy Room is deliberately opened. Never polls. */
export async function readPromoterAchievementWorkspace(pool:TransactionPool,s:KpScope){
 if(!Object.values(s).every(validId))throw new Error("Invalid achievements identity");
 return withSqlClient(pool,async tx=>{
  const world=await assertOwner(tx,s);
  const {stats,rivalry,activeBadge,kpBalance}=await queryPromoterCounters(tx,s);
  return {...derivePromoterAchievements(stats,rivalry),activeBadge,kpBalance,
   worldYear:world.year,week:world.week,promotionName:world.name};
 });
}

export async function readKayfabeWorkspace(pool:TransactionPool,s:KpScope){
 if(!Object.values(s).every(validId))throw new Error("Invalid Kayfabe identity");
 return withSqlClient(pool,async tx=>{
  const world=await assertOwner(tx,s);
  const balances=await tx.query<{balance:string;lifetime_earned:string;lifetime_spent:string;results_skin:string|null;event_poster:string|null;staff_office_theme:string|null;broadcast_package:string|null}>(`
   SELECT balance::text,lifetime_earned::text,lifetime_spent::text,
    (SELECT style FROM ppw_kp_results_skins WHERE player_id=$1) AS results_skin,
    (SELECT style FROM ppw_kp_event_poster_styles WHERE player_id=$1) AS event_poster,
    (SELECT style FROM ppw_kp_staff_office_themes WHERE player_id=$1) AS staff_office_theme,
    (SELECT style FROM ppw_kp_broadcast_packages WHERE player_id=$1) AS broadcast_package
   FROM ppw_kp_wallets WHERE player_id=$1`,[s.playerId]);
  const items=await tx.query<{sku:string}>(`
   SELECT sku FROM ppw_kp_entitlements WHERE player_id=$1 ORDER BY sku LIMIT 64`,[s.playerId]);
  const eventSeries=await tx.query<{series_id:string;name:string;poster_style:string|null}>(`
   SELECT s.series_id,s.name,p.style AS poster_style FROM ppw_show_series s
   LEFT JOIN ppw_kp_series_posters p ON p.world_id=s.world_id
    AND p.promotion_id=s.promotion_id AND p.series_id=s.series_id AND p.player_id=$3
   WHERE s.world_id=$1 AND s.promotion_id=$2 AND s.event_type='MAJOR' AND s.active
   ORDER BY s.series_id LIMIT 25`,[s.worldId,s.promotionId,s.playerId]);
  const style=await tx.query<{style:string}>(`
   SELECT style FROM ppw_kp_promotion_styles WHERE world_id=$1 AND promotion_id=$2
   AND player_id=$3`,[s.worldId,s.promotionId,s.playerId]);
  // MPR11.9: resolve each employee's real name in the same read. Alumni come
  // from their retired wrestler; generated staff from the World seed.
  const staff=await tx.query<{staff_id:string;alias:string|null;alumni_name:string|null;seed:string;legacy:string[]}>(`
   SELECT e.staff_id,a.alias,
    (SELECT p.name FROM ppw_staff_alumni sa JOIN ppw_people p ON p.world_id=sa.world_id
      AND p.person_id=sa.person_id WHERE sa.world_id=e.world_id AND sa.staff_id=e.staff_id LIMIT 1) AS alumni_name,
    w.seed::text AS seed,
    ARRAY(SELECT staff_id FROM ppw_staff_legacy_identities l WHERE l.world_id=e.world_id) AS legacy
   FROM ppw_staff_employments e JOIN ppw_worlds w ON w.world_id=e.world_id
   LEFT JOIN ppw_kp_staff_aliases a ON a.world_id=e.world_id
    AND a.promotion_id=e.promotion_id AND a.staff_id=e.staff_id
    AND a.player_id=$3
   WHERE e.world_id=$1 AND e.promotion_id=$2 AND e.status='ACTIVE'
   ORDER BY e.role LIMIT 8`,[s.worldId,s.promotionId,s.playerId]);
  const generated=staff.length?worldStaff(staff[0]!.seed,staff[0]!.legacy??[]):[];
  const staffName=(x:{staff_id:string;alumni_name:string|null})=>
   x.alumni_name??generated.find(m=>m.staffId===x.staff_id)?.name??null;
  const achievementData=await queryPromoterCounters(tx,s);
  // MPR11.8: certified show rewards accrue until claimed. Report the latest
  // waiting show and how many wait; fall back to the latest World week.
  const weeks=await tx.query<{year:number;week:number;played:boolean;claimed:boolean;daily_claimed:boolean;eligible:boolean;waiting:number}>(`
   WITH waiting AS (${kpUnclaimedWeeksSql("$1","$2","$3")}),
   latest AS (SELECT n.year,n.week FROM ppw_world_news_weeks n WHERE n.world_id=$1
    ORDER BY n.year DESC,n.week DESC LIMIT 1),
   pick AS (SELECT year,week FROM waiting ORDER BY year DESC,week DESC LIMIT 1)
   SELECT n.year,n.week,${kpPublicationEligibleSql("n","$3")} AS eligible,
    EXISTS(SELECT 1 FROM ppw_completed_shows c
     WHERE c.world_id=n.world_id AND c.promotion_id=$2
      AND c.year=n.year AND c.week=n.week) AS played,
    EXISTS(SELECT 1 FROM ppw_kp_week_grants g
     WHERE g.player_id=$3 AND g.world_id=n.world_id
      AND g.year=n.year AND g.week=n.week) AS claimed,
    EXISTS(SELECT 1 FROM ppw_kp_week_grants g
     WHERE g.player_id=$3 AND g.credited_on=timezone('utc',now())::date) AS daily_claimed,
    (SELECT count(*)::integer FROM waiting) AS waiting
   FROM ppw_world_news_weeks n WHERE n.world_id=$1
    AND (EXISTS(SELECT 1 FROM pick p WHERE p.year=n.year AND p.week=n.week)
     OR NOT EXISTS(SELECT 1 FROM pick) AND EXISTS(SELECT 1 FROM latest l WHERE l.year=n.year AND l.week=n.week))
   LIMIT 1`,[s.worldId,s.promotionId,s.playerId]);
  const created=await tx.query<{person_id:string;name:string;created_year:number}>(`
   SELECT c.person_id,p.name,c.created_year FROM ppw_kp_created_talent c
   JOIN ppw_people p ON p.world_id=c.world_id AND p.person_id=c.person_id
   WHERE c.world_id=$1 AND c.creator_player_id=$2
   ORDER BY c.created_year DESC LIMIT 10`,[s.worldId,s.playerId]);
  // MPR12 4.2: this week's Booker's Challenge, and how every human manager
  // fared on the latest published week (certified results only).
  const [challenge]=await tx.query<{year:number;week:number;played:boolean;met:boolean;
   rivals:{name:string;played:boolean;met:boolean}[]|null}>(`
   WITH l AS (SELECT year,week FROM ppw_world_news_weeks WHERE world_id=$1 ORDER BY year DESC,week DESC LIMIT 1)
   SELECT l.year,l.week,
    EXISTS(SELECT 1 FROM ppw_completed_shows c WHERE c.world_id=$1 AND c.promotion_id=$2
     AND c.year=l.year AND c.week=l.week) AS played,
    ${bookersChallengeMetSql("$1::text","$2::text","l.year","l.week")} AS met,
    (SELECT jsonb_agg(jsonb_build_object('name',p.name,
      'played',EXISTS(SELECT 1 FROM ppw_completed_shows c WHERE c.world_id=$1 AND c.promotion_id=rc.promotion_id
       AND c.year=l.year AND c.week=l.week),
      'met',${bookersChallengeMetSql("$1::text","rc.promotion_id","l.year","l.week")}) ORDER BY p.name)
     FROM ppw_promotion_controls rc
     JOIN ppw_memberships rm ON rm.world_id=rc.world_id AND rm.player_id=rc.player_id AND rm.status='ACTIVE'
     JOIN ppw_promotions p ON p.world_id=rc.world_id AND p.promotion_id=rc.promotion_id AND p.lifecycle='ACTIVE'
     WHERE rc.world_id=$1 AND rc.active AND rc.player_id<>$3) AS rivals
   FROM l`,[s.worldId,s.promotionId,s.playerId]);
  const current=bookersChallenge(world.year,world.week);
  const last=weeks[0],money=balances[0];
  return {balance:Number(money?.balance??0),lifetimeEarned:Number(money?.lifetime_earned??0),
   lifetimeSpent:Number(money?.lifetime_spent??0),worldYear:world.year,week:world.week,
   promotionName:world.name,weeklyAward:KP_WEEKLY_AWARD,
   bookersChallenge:{title:current.title,line:current.line,bonus:BOOKERS_CHALLENGE_BONUS,
    last:challenge?{year:challenge.year,week:challenge.week,title:bookersChallenge(challenge.year,challenge.week).title,
     played:challenge.played,met:challenge.played&&challenge.met,
     rivals:(challenge.rivals??[]).slice(0,3).map(r=>({name:r.name,played:r.played,met:r.played&&r.met}))}:null},
   claim:last?{year:last.year,week:last.week,played:last.played,
    eligible:Number(last.waiting??0)>0&&!last.daily_claimed,
    alreadyClaimed:last.claimed,dailyCapReached:last.daily_claimed,waiting:Number(last.waiting??0),
    ...(!last.eligible?{beforeBetaReset:true as const}:{})}:null,
   entitlements:items.map(i=>i.sku),activeBrand:style[0]?.style??null,
   activeBadge:achievementData.activeBadge,
   activeEventPoster:eventPosterByStyle(money?.event_poster)?.style??null,
   premiumEventPosters:eventSeries.map(e=>({seriesId:e.series_id,name:e.name,style:e.poster_style})),
   activeStaffOfficeTheme:staffOfficeThemeByStyle(money?.staff_office_theme)?.style??null,
   activeBroadcastPackage:broadcastPackageByStyle(money?.broadcast_package)?.style??null,
   activeResultsSkin:money?.results_skin==="TERRITORY_TV"||money?.results_skin==="FIGHT_NIGHT"||money?.results_skin==="UNDERGROUND_ZINE"||money?.results_skin==="RETRO_BOOKER_02"?money.results_skin:null,
   staff:staff.map(x=>({staffId:x.staff_id,alias:x.alias,name:staffName(x)})),
   achievements:derivePromoterAchievements(achievementData.stats,achievementData.rivalry).achievements,
   createdTalent:created.map(c=>({personId:c.person_id,name:c.name,year:c.created_year})),
   catalogue:KP_CATALOGUE,staffAliasPrice:KP_STAFF_ALIAS_COST,
   createTalentPrice:KP_CREATE_TALENT_COST,createOptions:kpWrestlerCreateOptions};
 });
}
export async function claimKayfabeWeek(pool:TransactionPool,s:KpScope){
 if(!Object.values(s).every(validId))throw new Error("Invalid Kayfabe identity");
 return withWorldTransaction(pool,async tx=>{
  await assertOwner(tx,s);
  const balance=await lockWallet(tx,s.playerId);
  // MPR11.8: certified show rewards accrue until claimed; one claim collects
  // every waiting show. The account-wide limit is one claim per UTC day.
  const waiting=await tx.query<{year:number;week:number}>(`
   ${kpUnclaimedWeeksSql("$1","$2","$3")} ORDER BY n.year,n.week`,[s.worldId,s.promotionId,s.playerId]);
  if(!waiting.length)return {awarded:0,balance,shows:0,reason:"No certified show reward is waiting"};
  const today=await tx.query(`SELECT 1 FROM ppw_kp_week_grants
   WHERE player_id=$1 AND credited_on=timezone('utc',now())::date LIMIT 1`,[s.playerId]);
  if(today.length)return {awarded:0,balance,shows:waiting.length,
   reason:"You have already claimed today. Your waiting rewards are kept for tomorrow"};
  // MPR12 4.2: a met Booker's Challenge adds its bonus to that week's grant.
  const grants=await tx.query<{amount:number;challenge_bonus:number}>(`
   INSERT INTO ppw_kp_week_grants(player_id,world_id,year,week,amount,challenge_bonus)
   SELECT $1,$2,w.year,w.week,$5,
    CASE WHEN ${bookersChallengeMetSql("$2::text","$6::text","w.year","w.week")} THEN $7::integer ELSE 0 END
   FROM unnest($3::int[],$4::int[]) AS w(year,week)
   ON CONFLICT DO NOTHING RETURNING amount,challenge_bonus`,
   [s.playerId,s.worldId,waiting.map(w=>w.year),waiting.map(w=>w.week),KP_WEEKLY_AWARD,
    s.promotionId,BOOKERS_CHALLENGE_BONUS]);
  const challenges=grants.filter(g=>Number(g.challenge_bonus)>0).length;
  const awarded=grants.reduce((total,g)=>total+Number(g.amount)+Number(g.challenge_bonus),0);
  if(!awarded)return {awarded:0,balance,shows:0,reason:"These rewards have already been claimed"};
  await tx.query(`
   UPDATE ppw_kp_wallets SET balance=balance+$2,lifetime_earned=lifetime_earned+$2
   WHERE player_id=$1`,[s.playerId,awarded]);
  const latest=waiting[waiting.length-1]!;
  return {awarded,balance:balance+awarded,shows:grants.length,challenges,year:latest.year,week:latest.week};
 });
}
export async function applyKayfabeAction(pool:TransactionPool,s:KpScope,action:KpAction){
 if(!Object.values(s).every(validId))throw new Error("Invalid Kayfabe identity");
 validateKpAction(action);
 return withWorldTransaction(pool,async tx=>{
  const owner=await assertOwner(tx,s),balance=await lockWallet(tx,s.playerId);
  const hash=createHash("sha256").update(JSON.stringify(action)).digest("hex");
  const old=await tx.query<{kind:string;payload_hash:string;outcome:Record<string,unknown>;retired_by_reset:string|null}>(`
   SELECT kind,payload_hash,outcome,retired_by_reset FROM ppw_kp_receipts
   WHERE player_id=$1 AND request_id=$2`,[s.playerId,action.requestId]);
  if(old.length){
   if(old[0]!.kind!==action.kind||old[0]!.payload_hash!==hash)
    throw new Error("Kayfabe request ID was used for a different action");
   if(old[0]!.retired_by_reset)throw new Error("Kayfabe receipt was retired by the beta KP reset");
   return {replayed:true,...old[0]!.outcome};
  }
  let price=0,outcome:Record<string,unknown>={};
  if(action.kind==="BUY"){
   const item=catalogueItem(action.sku)!;
   const exists=await tx.query<{sku:string}>(`
    SELECT sku FROM ppw_kp_entitlements WHERE player_id=$1 AND sku=$2`,
    [s.playerId,action.sku]);
   if(exists.length)throw new Error("You already own this unlock");
   price=item.price;
   await tx.query(`INSERT INTO ppw_kp_entitlements(player_id,sku) VALUES($1,$2)`,
    [s.playerId,action.sku]);
   if(item.kind==="BRAND")await tx.query(`
    INSERT INTO ppw_kp_promotion_styles(world_id,promotion_id,player_id,style)
    VALUES($1,$2,$3,$4) ON CONFLICT(world_id,promotion_id) DO UPDATE
    SET style=excluded.style,player_id=excluded.player_id`,
    [s.worldId,s.promotionId,s.playerId,action.sku.replace("BRAND_","")]);
   if(item.kind==="BROADCAST_PACKAGE")await tx.query(`
    INSERT INTO ppw_kp_broadcast_packages(player_id,style) VALUES($1,$2)
    ON CONFLICT(player_id) DO UPDATE SET style=excluded.style`,
    [s.playerId,broadcastPackageBySku(action.sku)!.style]);
   if(item.kind==="STAFF_OFFICE_THEME")await tx.query(`
    INSERT INTO ppw_kp_staff_office_themes(player_id,style) VALUES($1,$2)
    ON CONFLICT(player_id) DO UPDATE SET style=excluded.style`,
    [s.playerId,staffOfficeThemeBySku(action.sku)!.style]);
   if(item.kind==="EVENT_POSTER")await tx.query(`
    INSERT INTO ppw_kp_event_poster_styles(player_id,style) VALUES($1,$2)
    ON CONFLICT(player_id) DO UPDATE SET style=excluded.style`,
    [s.playerId,eventPosterBySku(action.sku)!.style]);
   if(item.kind==="RESULTS_SKIN")await tx.query(`
    INSERT INTO ppw_kp_results_skins(player_id,style) VALUES($1,$2)
    ON CONFLICT(player_id) DO UPDATE SET style=excluded.style`,
    [s.playerId,resultsStyle(action.sku as ResultsSkinSku)]);
   if(item.kind==="BADGE")await tx.query(`
    INSERT INTO ppw_kp_badge_styles(player_id,style) VALUES($1,$2)
    ON CONFLICT(player_id) DO UPDATE SET style=excluded.style`,
    [s.playerId,action.sku.replace("BADGE_","")]);
   outcome={sku:action.sku,label:item.label};
  }else if(action.kind==="APPLY_BRAND"){
   const exists=await tx.query<{sku:string}>(`
    SELECT sku FROM ppw_kp_entitlements WHERE player_id=$1 AND sku=$2`,
    [s.playerId,action.sku]);
   if(!exists.length)throw new Error("Unlock this crest before applying it");
   await tx.query(`
    INSERT INTO ppw_kp_promotion_styles(world_id,promotion_id,player_id,style)
    VALUES($1,$2,$3,$4) ON CONFLICT(world_id,promotion_id) DO UPDATE
    SET style=excluded.style,player_id=excluded.player_id`,
    [s.worldId,s.promotionId,s.playerId,action.sku.replace("BRAND_","")]);
   outcome={style:action.sku};
  }else if(action.kind==="APPLY_BADGE"){
   const exists=await tx.query<{sku:string}>(
    "SELECT sku FROM ppw_kp_entitlements WHERE player_id=$1 AND sku=$2",
    [s.playerId,action.sku]);
   if(!exists.length)throw new Error("Unlock this badge frame before using it");
   await tx.query(`
    INSERT INTO ppw_kp_badge_styles(player_id,style) VALUES($1,$2)
    ON CONFLICT(player_id) DO UPDATE SET style=excluded.style`,
    [s.playerId,action.sku.replace("BADGE_","")]);
   outcome={style:action.sku};
  }else if(action.kind==="APPLY_RESULTS_SKIN"){
   const owns=await tx.query<{sku:string}>(
    "SELECT sku FROM ppw_kp_entitlements WHERE player_id=$1 AND sku=$2",
    [s.playerId,action.sku]);
   if(!owns.length)throw new Error("Unlock this results skin before applying it");
   await tx.query(`INSERT INTO ppw_kp_results_skins(player_id,style) VALUES($1,$2)
    ON CONFLICT(player_id) DO UPDATE SET style=excluded.style`,
    [s.playerId,resultsStyle(action.sku)]);
   outcome={style:resultsStyle(action.sku)};
  }else if(action.kind==="APPLY_EVENT_POSTER"){
   const owns=await tx.query<{sku:string}>(
    "SELECT sku FROM ppw_kp_entitlements WHERE player_id=$1 AND sku=$2",
    [s.playerId,action.sku]);
   if(!owns.length)throw new Error("Unlock this poster before applying it");
   const style=eventPosterBySku(action.sku)!.style;
   await tx.query(`INSERT INTO ppw_kp_event_poster_styles(player_id,style) VALUES($1,$2)
    ON CONFLICT(player_id) DO UPDATE SET style=excluded.style`,[s.playerId,style]);
   outcome={style};
  }else if(action.kind==="SET_SERIES_EVENT_POSTER"){
   const owns=await tx.query<{sku:string}>(
    "SELECT sku FROM ppw_kp_entitlements WHERE player_id=$1 AND sku=$2",
    [s.playerId,action.sku]);
   if(!owns.length)throw new Error("Unlock this poster before assigning it to a PPV");
   const series=await tx.query<{series_id:string}>(`
    SELECT series_id FROM ppw_show_series WHERE world_id=$1 AND promotion_id=$2
     AND series_id=$3 AND event_type='MAJOR' AND active LIMIT 1`,
    [s.worldId,s.promotionId,action.seriesId]);
   if(!series.length)throw new Error("This premium event does not exist in your promotion");
   const style=eventPosterBySku(action.sku)!.style;
   await tx.query(`INSERT INTO ppw_kp_series_posters(
    world_id,promotion_id,series_id,player_id,style) VALUES($1,$2,$3,$4,$5)
    ON CONFLICT(world_id,promotion_id,series_id)
    DO UPDATE SET style=excluded.style,player_id=excluded.player_id`,
    [s.worldId,s.promotionId,action.seriesId,s.playerId,style]);
   outcome={seriesId:action.seriesId,style};
  }else if(action.kind==="CLEAR_SERIES_EVENT_POSTER"){
   await tx.query(`DELETE FROM ppw_kp_series_posters
    WHERE world_id=$1 AND promotion_id=$2 AND series_id=$3 AND player_id=$4`,
    [s.worldId,s.promotionId,action.seriesId,s.playerId]);
   outcome={seriesId:action.seriesId,style:null};
  }else if(action.kind==="APPLY_STAFF_OFFICE_THEME"){
   const owns=await tx.query<{sku:string}>(
    "SELECT sku FROM ppw_kp_entitlements WHERE player_id=$1 AND sku=$2",
    [s.playerId,action.sku]);
   if(!owns.length)throw new Error("Unlock this Staff Office theme before applying it");
   const style=staffOfficeThemeBySku(action.sku)!.style;
   await tx.query(`INSERT INTO ppw_kp_staff_office_themes(player_id,style) VALUES($1,$2)
    ON CONFLICT(player_id) DO UPDATE SET style=excluded.style`,[s.playerId,style]);
   outcome={style};
  }else if(action.kind==="APPLY_BROADCAST_PACKAGE"){
   const owns=await tx.query<{sku:string}>(
    "SELECT sku FROM ppw_kp_entitlements WHERE player_id=$1 AND sku=$2",
    [s.playerId,action.sku]);
   if(!owns.length)throw new Error("Unlock this broadcast package before applying it");
   const style=broadcastPackageBySku(action.sku)!.style;
   await tx.query(`INSERT INTO ppw_kp_broadcast_packages(player_id,style) VALUES($1,$2)
    ON CONFLICT(player_id) DO UPDATE SET style=excluded.style`,[s.playerId,style]);
   outcome={style};
  }else if(action.kind==="CLEAR_BROADCAST_PACKAGE"){
   await tx.query("DELETE FROM ppw_kp_broadcast_packages WHERE player_id=$1",[s.playerId]);
   outcome={style:null};
  }else if(action.kind==="CLEAR_STAFF_OFFICE_THEME"){
   await tx.query("DELETE FROM ppw_kp_staff_office_themes WHERE player_id=$1",[s.playerId]);
   outcome={style:null};
  }else if(action.kind==="CLEAR_EVENT_POSTER"){
   await tx.query("DELETE FROM ppw_kp_event_poster_styles WHERE player_id=$1",[s.playerId]);
   outcome={style:null};
  }else if(action.kind==="CLEAR_RESULTS_SKIN"){
   await tx.query("DELETE FROM ppw_kp_results_skins WHERE player_id=$1",[s.playerId]);
   outcome={style:null};
  }else if(action.kind==="CLEAR_BADGE"){
   await tx.query("DELETE FROM ppw_kp_badge_styles WHERE player_id=$1",[s.playerId]);
   outcome={style:null};
  }else if(action.kind==="RENAME_STAFF"){
   const name=cleanName(action.name);
   const hired=await tx.query<{staff_id:string}>(`
    SELECT staff_id FROM ppw_staff_employments
    WHERE world_id=$1 AND promotion_id=$2 AND staff_id=$3 AND status='ACTIVE' LIMIT 1`,
    [s.worldId,s.promotionId,action.staffId]);
   if(!hired.length)throw new Error("Only employed staff may be renamed");
   price=KP_STAFF_ALIAS_COST;
   await tx.query(`
    INSERT INTO ppw_kp_staff_aliases(world_id,promotion_id,staff_id,player_id,alias)
    VALUES($1,$2,$3,$4,$5) ON CONFLICT(world_id,promotion_id,staff_id) DO UPDATE
    SET alias=excluded.alias,player_id=excluded.player_id`,
    [s.worldId,s.promotionId,action.staffId,s.playerId,name]);
   outcome={staffId:action.staffId,name};
  }else if(action.kind==="COLLECT_LEGEND"){
   const legend=findLegend(action.legendId)!;
   if(legend.status!=="ACTIVE"||!legend.cardAsset)
    throw new Error("This card is not yet available. Premium artwork must be cleared first.");
   const announced=await tx.query<{legend_id:string}>(`
    SELECT legend_id FROM ppw_world_legend_unlocks
    WHERE world_id=$1 AND legend_id=$2
   `,[s.worldId,legend.id]);
   if(!announced.length)throw new Error("Legend must enter your World before the card can be collected");
   const owned=await tx.query<{legend_id:string}>(`
    SELECT legend_id FROM ppw_kp_legend_cards WHERE player_id=$1 AND legend_id=$2
   `,[s.playerId,legend.id]);
   if(owned.length)throw new Error("You already own this legend card");
   price=LEGEND_TIER_PRICES[legend.tier];
   await tx.query(`
    INSERT INTO ppw_kp_legend_cards(player_id,legend_id,first_unlocked_world_id)
    VALUES($1,$2,$3)
   `,[s.playerId,legend.id,s.worldId]);
   outcome={legendId:legend.id,name:legend.name,collected:true};
  }else if(action.kind==="CREATE_WRESTLER"){
   if(!owner.can_edit)throw new Error("The World must be open to introduce a wrestler");
   const locked=await tx.query<{year:number;week:number;can_edit:boolean}>(
    "SELECT year,week,(phase='OPEN' AND next_lock_at>clock_timestamp()) AS can_edit "+
    "FROM ppw_worlds WHERE world_id=$1 FOR UPDATE",[s.worldId]);
   if(locked.length!==1||!locked[0]!.can_edit||locked[0]!.year!==owner.year||
    locked[0]!.week!==owner.week)throw new Error("World booking deadline passed");
   const created=validateKpCreatedIdentity(action);
   const name=created.name;
   const persona=createKpWrestlerPersona(created);
   const same=await tx.query<{person_id:string}>(`
    SELECT person_id FROM ppw_people WHERE world_id=$1 AND lower(name)=lower($2)
    LIMIT 1`,[s.worldId,name]);
   if(same.length)throw new Error("That wrestler name already exists in this World");
   const quota=await tx.query<{person_id:string}>(`
    SELECT person_id FROM ppw_kp_created_talent WHERE world_id=$1
     AND creator_player_id=$2 AND created_year=$3 LIMIT 1`,
    [s.worldId,s.playerId,owner.year]);
   if(quota.length)throw new Error("One created wrestler per player per World year");
   price=KP_CREATE_TALENT_COST;
   const personId="kp-talent-"+randomUUID(),weekIndex=(owner.year-1)*52+owner.week-1;
   await tx.query(`
    INSERT INTO ppw_people(world_id,person_id,name,status,career_stage,
     recognition,popularity,momentum,fatigue,wear,morale,in_ring_quality,
     match_craft,presentation,stamina,safety,contract_priorities,
     biological_age,career_experience,development_aptitude,generated_talent,
     debut_week_index,booking_division,default_alignment,portable_gimmick_id)
    VALUES($1,$2,$3,'ACTIVE','PROSPECT',15,12,25,0,0,72,52,49,50,66,65,
     '{"money":65,"role":70,"prestige":50,"schedule":45,"loyalty":40,"exposure":60}'::jsonb,
     24,2,60,true,$4,$5,$6,$7)`,
    [s.worldId,personId,name,weekIndex,created.division,created.alignment,created.gimmickId]);
   await tx.query(`
    INSERT INTO ppw_portable_personas(world_id,person_id,revision,persona,provenance,introduced_week_index)
    VALUES($1,$2,1,$3::jsonb,'GAME_AUTHORED',$4)`,
    [s.worldId,personId,JSON.stringify(persona),weekIndex]);
   await tx.query(`
    INSERT INTO ppw_kp_created_talent(world_id,person_id,creator_player_id,created_year)
    VALUES($1,$2,$3,$4)`,[s.worldId,personId,s.playerId,owner.year]);
   outcome={personId,name,division:created.division,market:"FREE_AGENT"};
  }
  if(balance<price)throw new Error("Not enough Kayfabe Points");
  if(price)await tx.query(`
   UPDATE ppw_kp_wallets SET balance=balance-$2,lifetime_spent=lifetime_spent+$2
   WHERE player_id=$1 AND balance >=$2`,[s.playerId,price]);
  const receipt={...outcome,price,balance:balance-price};
  await tx.query(`
   INSERT INTO ppw_kp_receipts(player_id,request_id,kind,payload_hash,outcome)
   VALUES($1,$2,$3,$4,$5::jsonb)`,
   [s.playerId,action.requestId,action.kind,hash,JSON.stringify(receipt)]);
  return {replayed:false,...receipt};
 });
}
