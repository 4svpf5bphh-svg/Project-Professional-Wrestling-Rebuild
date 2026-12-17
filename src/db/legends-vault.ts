/** Player-authenticated, on-demand Legends Vault.
 * An unloaded Vault produces zero queries and no hidden progress polling.
 */
import {withSqlClient} from "./postgres.js";
import {withWorldTransaction,type TransactionPool} from "./transaction.js";
import {LEGENDS_CATALOGUE,LEGEND_TIER_PRICES} from "../domain/legends-catalogue.js";
import type {SqlRows} from "./world-operations.js";

export type LegendVaultScope={worldId:string;promotionId:string;playerId:string};
const valid=(s:string)=>typeof s==="string"&&s.length>0&&s.length<=200;
async function assertVaultMember(tx:SqlRows,s:LegendVaultScope){
 const rows=await tx.query<{year:number;week:number;founding:boolean}>(`
  SELECT w.year,w.week,EXISTS(SELECT FROM ppw_founding_promotions f
   WHERE f.world_id=w.world_id) AS founding FROM ppw_worlds w
  JOIN ppw_promotion_controls c ON c.world_id=w.world_id
   AND c.player_id=$2 AND c.promotion_id=$3 AND c.active
  JOIN ppw_memberships m ON m.world_id=w.world_id AND m.player_id=c.player_id
   AND m.status='ACTIVE'
  JOIN ppw_promotions p ON p.world_id=w.world_id AND p.promotion_id=c.promotion_id
   AND p.lifecycle='ACTIVE'
  WHERE w.world_id=$1
 `,[s.worldId,s.playerId,s.promotionId]);
 if(rows.length!==1)throw new Error("Legends Vault access denied");
 return rows[0]!;
}
export async function readLegendsVault(pool:TransactionPool,scope:LegendVaultScope){
 if(!Object.values(scope).every(valid))throw new Error("Invalid Vault identity");
 return withSqlClient(pool,async tx=>{
  const world=await assertVaultMember(tx,scope);
  const arrived=await tx.query<{legend_id:string;year:number;week:number;person_ids:string[];
    metric:string;seen:boolean}>(`
    SELECT u.legend_id,u.year,u.week,u.person_ids,u.metric,
     (s.legend_id IS NOT NULL) AS seen
    FROM ppw_world_legend_unlocks u
    LEFT JOIN ppw_legend_reveals_seen s ON s.world_id=u.world_id
     AND s.legend_id=u.legend_id AND s.player_id=$2
    WHERE u.world_id=$1 ORDER BY u.year DESC,u.week DESC,u.legend_id LIMIT 256
   `,[scope.worldId,scope.playerId]);
  const cards=await tx.query<{legend_id:string}>(`
    SELECT legend_id FROM ppw_kp_legend_cards WHERE player_id=$1
   `,[scope.playerId]);
  const wallet=await tx.query<{balance:string}>(`
    SELECT balance::text FROM ppw_kp_wallets WHERE player_id=$1
   `,[scope.playerId]);
  const unlocked=new Map(arrived.map(x=>[x.legend_id,x]));
  const collected=new Set(cards.map(x=>x.legend_id));
  return {worldYear:world.year,worldWeek:world.week,
   balance:Number(wallet[0]?.balance??0),
   curated:LEGENDS_CATALOGUE.length,
   entries:LEGENDS_CATALOGUE.filter(d=>d.status==="ACTIVE").map((d,index)=>{
    const record=unlocked.get(d.id),isUnlocked=Boolean(record);
    const isSpecialTrial=record?.metric==="PILOT_WEEKLY_SHOW";
    const managerOnly=d.roster.every(person=>person.managerOnly===true);
    // An account may own a card from another World. Keep a secret manager's
    // local identity shrouded until this World certifies the debut.
    const inCollection=collected.has(d.id)&&(isUnlocked||!managerOnly||d.visibility!=="SECRET");
    const identified=isUnlocked||inCollection||(!world.founding&&d.visibility==="KNOWN");
    // Settlement owns milestone eligibility. A locked catalogue entry remains
    // identical when its hidden metric crosses the debut threshold.
    return {
     id:identified?d.id:"mystery-"+(index+1),tier:d.tier,division:d.division,
     name:identified?d.name:null,tradition:isUnlocked?d.tradition:null,
     visibility:d.visibility,clue:d.clue,
     achievement:isSpecialTrial?
      "The lights went out after your latest weekly show. The Deadman has entered the World.":
      isUnlocked?d.achievement:null,
     unlocked:isUnlocked,year:record?.year??null,week:record?.week??null,
     personIds:record?.person_ids??[],
     revealSeen:record?.seen??false,
     collected:inCollection,
     collectibleReady:(isUnlocked||inCollection)&&Boolean(d.cardAsset),
     cardAsset:isUnlocked||inCollection?d.cardAsset:null,
     ...(isUnlocked&&managerOnly?{managerOnly:true as const}:{}),
     price:LEGEND_TIER_PRICES[d.tier],
    };
   })}
 });
}
export async function markLegendRevealSeen(
 pool:TransactionPool,scope:LegendVaultScope,legendId:string,
){
 if(!Object.values(scope).every(valid)||!valid(legendId))
  throw new Error("Invalid reveal");
 return withWorldTransaction(pool,async tx=>{
  await assertVaultMember(tx,scope);
  const row=await tx.query<{legend_id:string}>(`
   INSERT INTO ppw_legend_reveals_seen(world_id,legend_id,player_id)
   SELECT u.world_id,u.legend_id,$3 FROM ppw_world_legend_unlocks u
   WHERE u.world_id=$1 AND u.legend_id=$2
   ON CONFLICT DO NOTHING RETURNING legend_id
  `,[scope.worldId,legendId,scope.playerId]);
  if(!row.length){
   const existing=await tx.query<{legend_id:string}>(`
    SELECT legend_id FROM ppw_legend_reveals_seen
    WHERE world_id=$1 AND legend_id=$2 AND player_id=$3
   `,[scope.worldId,legendId,scope.playerId]);
   if(!existing.length)throw new Error("Legend not unlocked in this World");
  }
  return {seen:true,legendId};
 });
}
