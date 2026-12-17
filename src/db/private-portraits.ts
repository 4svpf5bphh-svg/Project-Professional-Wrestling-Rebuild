import {applyWorldCommand,canonicalCommandFingerprint} from "./world-commands.js";
import {withSqlClient} from "./postgres.js";
import {unsuspendedSql} from "./world-access-authorization.js";
import type {TransactionPool} from "./transaction.js";

export const portraitProvenanceSql=(person:string)=>`(${person}.generated_talent OR EXISTS(
 SELECT FROM ppw_kp_created_talent created WHERE (created.world_id,created.person_id)=
  (${person}.world_id,${person}.person_id)))`;

type Scope={worldId:string;promotionId:string;playerId:string;personId:string};
const rights=`
 FROM ppw_promotion_controls c JOIN ppw_memberships m USING(world_id,player_id)
 JOIN ppw_promotions p USING(world_id,promotion_id) JOIN ppw_worlds w USING(world_id)
 JOIN ppw_people person ON person.world_id=c.world_id AND person.person_id=$4
  AND ${portraitProvenanceSql("person")}
 WHERE c.world_id=$1 AND c.promotion_id=$2 AND c.player_id=$3 AND c.active
  AND m.status='ACTIVE' AND p.lifecycle='ACTIVE' AND ${unsuspendedSql("c.world_id","c.player_id")}
  AND EXISTS(SELECT FROM ppw_contracts contract WHERE contract.world_id=c.world_id
   AND contract.promotion_id=c.promotion_id AND contract.person_id=$4 AND contract.status='SIGNED'
   AND (w.year-1)*52+w.week-1 BETWEEN contract.start_week_index AND contract.expires_week_index)`;
const args=(s:Scope)=>[s.worldId,s.promotionId,s.playerId,s.personId];

export function readPrivatePortrait(pool:TransactionPool,s:Scope){
 return withSqlClient(pool,async tx=>{
  const [row]=await tx.query<{image:Buffer}>(`SELECT image FROM ppw_private_portraits
   WHERE world_id=$1 AND promotion_id=$2 AND person_id=$4 AND tenure_id=(SELECT c.tenure_id ${rights})`,args(s));
  return row?.image;
 });
}

export function savePrivatePortrait(pool:TransactionPool,s:Scope&{requestId:string;expectedRevision:number},
 image:Buffer|null){
 return applyWorldCommand(pool,{...s,requiresOpenWeek:true,commandType:"SET_PRIVATE_PORTRAIT",
  requestFingerprint:canonicalCommandFingerprint([s.promotionId,s.personId,image?.toString("base64")??null]),
  async execute(tx){
   const [owner]=await tx.query<{tenure_id:string}>(`SELECT c.tenure_id ${rights}`,args(s));
   if(!owner)throw Error("Portrait access denied");
   if(!image){
    await tx.query(`DELETE FROM ppw_private_portraits WHERE world_id=$1 AND promotion_id=$2
     AND person_id=$3 AND tenure_id=$4`,[s.worldId,s.promotionId,s.personId,owner.tenure_id]);
   }else{
    // Reuse the same slot for a replacement. Vacated roster slots and old
    // tenures can be reclaimed without exposing their images to a successor.
    const saved=await tx.query(`
     INSERT INTO ppw_private_portraits(world_id,promotion_id,slot,person_id,tenure_id,image)
     SELECT $1,$2,n,$3,$4,$5 FROM generate_series(1,16) n
     LEFT JOIN ppw_private_portraits old ON old.world_id=$1 AND old.promotion_id=$2 AND old.slot=n
     WHERE old.person_id=$3 OR old.slot IS NULL OR old.tenure_id<>$4 OR NOT EXISTS(
      SELECT FROM ppw_contracts rights JOIN ppw_people person USING(world_id,person_id)
      JOIN ppw_worlds w USING(world_id)
      WHERE rights.world_id=$1 AND rights.promotion_id=$2 AND rights.person_id=old.person_id
       AND rights.status='SIGNED' AND ${portraitProvenanceSql("person")}
       AND (w.year-1)*52+w.week-1 BETWEEN rights.start_week_index AND rights.expires_week_index)
     ORDER BY (old.person_id=$3) DESC NULLS LAST,n LIMIT 1
     ON CONFLICT (world_id,promotion_id,slot) DO UPDATE SET person_id=excluded.person_id,
      tenure_id=excluded.tenure_id,image=excluded.image RETURNING slot`,
     [s.worldId,s.promotionId,s.personId,owner.tenure_id,image]);
    if(!saved.length)throw Error("Portrait slots full");
   }
   return {personId:s.personId,stored:!!image};
  }
 });
}
