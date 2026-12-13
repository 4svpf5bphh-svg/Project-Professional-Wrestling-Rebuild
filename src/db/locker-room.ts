import {workingChangeSql,type WorkingChange} from "./career-episodes.js";
import {withSqlClient} from "./postgres.js";
import type {TransactionPool} from "./transaction.js";
import {rightHandColumn,rightHandView,type RightHandRow} from "./right-hand.js";

// Only opened by the private Room tab. Both ends of each tie must be
// current signings. Read the relationship summary, never match history.
export async function readLockerRoom(pool:TransactionPool,scope:{worldId:string;promotionId:string;playerId:string}){
 const [row]=await withSqlClient(pool,tx=>tx.query<{
  revision:string;right_hand:RightHandRow|null;
  ties:{change?:WorkingChange|null;a:string;b:string;trust:number;familiarity:number}[];
  projects:{person:string;mentor:string|null;paused:boolean;approach:string}[];
 }>(`
 WITH roster AS MATERIALIZED (
  SELECT DISTINCT d.person_id FROM ppw_contracts d JOIN ppw_worlds clock USING(world_id)
  WHERE d.world_id=$1 AND d.promotion_id=$2 AND d.status='SIGNED'
   AND (clock.year-1)*52+clock.week-1 BETWEEN d.start_week_index AND d.expires_week_index
  ORDER BY d.person_id LIMIT 550
 )
 SELECT w.revision,${rightHandColumn("w","p.promotion_id","$3","'MEDICAL','CONTRACT'")},
  COALESCE((SELECT jsonb_agg(t) FROM (
   SELECT ${workingChangeSql("$2","((w.year-1)*52+w.week-1)")} AS change,r.person_a_id a,r.person_b_id b,r.professional_trust trust,r.familiarity
   FROM ppw_wrestler_relationships r JOIN roster a ON r.person_a_id=a.person_id
    JOIN roster b ON r.person_b_id=b.person_id
   WHERE r.world_id=w.world_id AND r.familiarity>0
   ORDER BY r.familiarity DESC,r.professional_trust DESC,r.person_a_id,r.person_b_id LIMIT 6
  ) t),'[]') AS ties,
  COALESCE((SELECT jsonb_agg(jsonb_build_object('person',d.person_id,'mentor',d.mentor_id,
   'paused',d.paused,'approach',d.approach) ORDER BY d.slot)
   FROM ppw_career_projects d WHERE d.world_id=w.world_id AND d.promotion_id=p.promotion_id),'[]') AS projects
 FROM ppw_worlds w JOIN ppw_promotion_controls c ON c.world_id=w.world_id AND c.active
 JOIN ppw_memberships m ON m.world_id=w.world_id AND m.player_id=c.player_id AND m.status='ACTIVE'
 JOIN ppw_promotions p ON p.world_id=w.world_id AND p.promotion_id=c.promotion_id AND p.lifecycle='ACTIVE'
 WHERE w.world_id=$1 AND c.promotion_id=$2 AND c.player_id=$3 AND w.phase='OPEN'
 `,[scope.worldId,scope.promotionId,scope.playerId]));
 if(!row)throw Error("Locker Room is unavailable for this promotion or week.");
 return {revision:Number(row.revision),ties:row.ties,projects:row.projects,...rightHandView(row.right_hand)};
}
