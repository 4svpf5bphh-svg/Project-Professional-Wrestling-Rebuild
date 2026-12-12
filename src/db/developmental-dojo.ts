import {applyWorldCommand} from "./world-commands.js";
import {withSqlClient} from "./postgres.js";
import {staffAlumnusSql,worldStaffWithAlumni} from "../domain/alumni-staff-catalog.js";
import type {TransactionPool} from "./transaction.js";
import type {SqlRows} from "./world-operations.js";

export const DOJO_CAPACITY=3,DOJO_STIPEND=300,DOJO_LESSONS=8,DOJO_MATCH_WEEKS=2;
const dojoPlacementWeeks=16;
type Scope={worldId:string;promotionId:string;playerId:string};
type DojoAction="ENROL"|"GRADUATE"|"RELEASE";
type DojoPlace={personId:string;name:string;status:"TRAINING"|"READY"|"GRADUATED"|"ENDED";
 lessons:number;matchWeeks:number;openedWeek:number};

async function dojoOwner(tx:SqlRows,scope:Scope){
 const [row]=await tx.query<{revision:string|number;week_index:number;book_open:boolean;
  trainer:{id:string;alias:string|null;alumnus:unknown;legacy:boolean}|null;seed:string;cash:string;places:DojoPlace[]}>(`
  SELECT w.revision,(w.year-1)*52+w.week-1 AS week_index,p.cash::text,
   w.phase='OPEN' AND w.next_lock_at>clock_timestamp() AS book_open,
   w.seed::text AS seed,
   (SELECT jsonb_build_object('id',e.staff_id,'alias',alias.alias,'alumnus',${staffAlumnusSql("e")},'legacy',legacy.staff_id IS NOT NULL)
    FROM ppw_staff_employments e
    LEFT JOIN ppw_staff_legacy_identities legacy ON legacy.world_id=e.world_id AND legacy.staff_id=e.staff_id
    LEFT JOIN ppw_kp_staff_aliases alias ON alias.world_id=e.world_id AND alias.promotion_id=e.promotion_id
     AND alias.staff_id=e.staff_id AND alias.player_id=$3
    WHERE
    (e.world_id,e.promotion_id)=(p.world_id,p.promotion_id) AND e.role='TRAINER' AND e.status='ACTIVE'
    AND (w.year-1)*52+w.week-1 BETWEEN e.start_week_index AND e.expires_week_index ORDER BY e.staff_id LIMIT 1) AS trainer,
   coalesce((SELECT jsonb_agg(to_jsonb(placed)) FROM (
    SELECT d.person_id AS "personId",person.name,d.status,d.lessons,d.match_weeks AS "matchWeeks",
     d.opened_week_index AS "openedWeek"
    FROM ppw_dojo_enrolments d JOIN ppw_people person USING(world_id,person_id)
    WHERE (d.world_id,d.promotion_id)=(p.world_id,p.promotion_id)
     AND (d.status IN ('TRAINING','READY') OR d.closed_week_index>=(w.year-1)*52+w.week-14)
    ORDER BY (d.status IN ('TRAINING','READY')) DESC,d.opened_week_index DESC,d.person_id LIMIT 12
   ) placed),'[]'::jsonb) AS places
  FROM ppw_worlds w JOIN ppw_promotion_controls c
   ON (c.world_id,c.promotion_id,c.player_id)=(w.world_id,$2,$3) AND c.active
  JOIN ppw_memberships m ON (m.world_id,m.player_id)=(c.world_id,c.player_id) AND m.status='ACTIVE'
  JOIN ppw_promotions p ON (p.world_id,p.promotion_id)=(c.world_id,c.promotion_id) AND p.lifecycle='ACTIVE'
  WHERE w.world_id=$1`,[scope.worldId,scope.promotionId,scope.playerId]);
 if(!row)throw new Error("Developmental Dojo access denied");
 return row;
}

const prospectRightsSql=`
 FROM ppw_people p JOIN ppw_contracts c ON (p.world_id,p.person_id)=(c.world_id,c.person_id)
 WHERE (c.world_id,c.promotion_id)=($1,$2) AND c.status='SIGNED' AND c.family='EXCLUSIVE'
  AND $3::integer BETWEEN c.start_week_index AND c.expires_week_index
  AND p.status='ACTIVE' AND NOT p.manager_only AND p.career_stage='PROSPECT' AND p.career_experience IS NOT NULL
  AND NOT EXISTS(SELECT FROM ppw_dojo_enrolments d WHERE (d.world_id,d.person_id)=(p.world_id,p.person_id)
   AND (d.status IN ('TRAINING','READY','GRADUATED') OR d.closed_week_index>$3::integer-13))
`;
export function readDevelopmentalDojo(pool:TransactionPool,scope:Scope){
 return withSqlClient(pool,async tx=>{
  const owner=await dojoOwner(tx,scope);
  const prospects=owner.trainer&&owner.book_open?await tx.query<{personId:string;name:string}>(`
   SELECT DISTINCT p.person_id AS "personId",p.name ${prospectRightsSql}
   ORDER BY p.name,p.person_id LIMIT 40`,[scope.worldId,scope.promotionId,owner.week_index]):[];
  const trainer=owner.trainer;
  const name=trainer&&(trainer.alias??worldStaffWithAlumni(owner.seed,trainer.legacy?[trainer.id]:[],
   trainer.alumnus?[trainer.alumnus]:[]).find(x=>x.staffId===trainer.id)?.name);
  return {revision:Number(owner.revision),canEdit:owner.book_open,trainer:!!trainer,...(name?{trainerName:name}:{}),
   stipend:DOJO_STIPEND,capacity:DOJO_CAPACITY,lessonsNeeded:DOJO_LESSONS,matchWeeksNeeded:DOJO_MATCH_WEEKS,
   places:owner.places,prospects};
 });
}

export function changeDojoPlace(pool:TransactionPool,input:Scope&{
 requestId:string;expectedRevision:number;personId:string;action:DojoAction;
}){
 if(!["ENROL","GRADUATE","RELEASE"].includes(input.action))throw new Error("Choose a Dojo action");
 return applyWorldCommand(pool,{...input,commandType:"DOJO_"+input.action,requiresOpenWeek:true,
  execute:async tx=>{
   const owner=await dojoOwner(tx,input);
   const args=[input.worldId,input.promotionId,owner.week_index,input.personId] as const;
   const active=owner.places.filter(p=>p.status==="TRAINING"||p.status==="READY");
   if(input.action==="ENROL"){
    if(!owner.trainer||active.length>=DOJO_CAPACITY||Number(owner.cash)<(active.length+1)*DOJO_STIPEND*4)
     throw new Error("Enrolment requires an employed trainer, a free place and four weeks of stipends");
    const enrolled=await tx.query(`
     INSERT INTO ppw_dojo_enrolments(world_id,promotion_id,person_id,opened_week_index,status)
     SELECT DISTINCT $1::text,$2::text,p.person_id,$3::integer,'TRAINING' ${prospectRightsSql}
     AND p.person_id=$4 RETURNING person_id`,args);
    if(enrolled.length!==1)throw new Error("Choose a prospect with current exclusive rights and no recent Dojo placement");
   }else{
    const graduate=input.action==="GRADUATE";
    const updated=await tx.query(`
     WITH completed AS (
      UPDATE ppw_dojo_enrolments d SET status=CASE WHEN $5 THEN 'GRADUATED' ELSE 'ENDED' END,
       closed_week_index=$3
      WHERE (d.world_id,d.promotion_id,d.person_id)=($1,$2,$4) AND d.status IN ('TRAINING','READY')
       AND (NOT $5 OR (d.status='READY' AND EXISTS(
        SELECT FROM ppw_contracts c JOIN ppw_people p USING(world_id,person_id)
        WHERE (c.world_id,c.promotion_id,c.person_id)=(d.world_id,d.promotion_id,d.person_id)
         AND c.status='SIGNED' AND c.family='EXCLUSIVE'
         AND $3::integer BETWEEN c.start_week_index AND c.expires_week_index AND p.status='ACTIVE' AND NOT p.manager_only)))
      RETURNING d.person_id
     ), credited AS (
      UPDATE ppw_people p SET career_experience=least(100,p.career_experience+2)
      FROM completed WHERE $5 AND (p.world_id,p.person_id)=($1,completed.person_id) AND p.career_experience IS NOT NULL
     )
     SELECT person_id FROM completed`,[...args,graduate]);
    if(updated.length!==1)throw new Error(graduate?"Graduate an eligible prospect who finished training":"This placement is already closed");
   }
   return {action:input.action,personId:input.personId};
  }});
}

/** Paid sessions are indexed, scoped and consumed once by the weekly
 * transaction. Prospects already count against the signed roster's size. */
export async function settleDevelopmentalDojoWithTrainers(tx:SqlRows,worldId:string,year:number,week:number){
 const index=(year-1)*52+week-1;
 const trained=await tx.query<{person_id:string;trainer_staff_id:string|null;trainer_alumnus:unknown}>(`
  WITH state AS (
   SELECT d.*,p.cash,
    EXISTS(SELECT FROM ppw_contracts c WHERE
     (c.world_id,c.promotion_id,c.person_id)=(d.world_id,d.promotion_id,d.person_id)
     AND c.status='SIGNED' AND c.family='EXCLUSIVE' AND $4 BETWEEN c.start_week_index AND c.expires_week_index)
     AND person.status='ACTIVE' AS eligible,
    trainer.staff_id AS trainer_staff_id,
    trainer.alumnus AS trainer_alumnus,
    (trainer.staff_id IS NOT NULL) AS supervised,
    EXISTS(SELECT FROM ppw_booking_drafts card JOIN ppw_completed_show_matches m
     ON (m.world_id,m.show_id)=(card.world_id,card.draft_id)
     JOIN ppw_card_slots s ON (s.world_id,s.draft_id,s.slot_id)=(m.world_id,m.show_id,m.match_id)
     WHERE (card.world_id,card.promotion_id,card.year,card.week)=(d.world_id,d.promotion_id,$2,$3)
      AND m.actual_finish<>'INJURY_STOPPAGE' AND
       s.payload->'participants' @> jsonb_build_array(jsonb_build_object('personId',d.person_id))) AS wrestled
   FROM ppw_dojo_enrolments d JOIN ppw_promotions p USING(world_id,promotion_id)
   JOIN ppw_people person USING(world_id,person_id)
   LEFT JOIN LATERAL (
    SELECT e.staff_id,${staffAlumnusSql("e")} AS alumnus
    FROM ppw_staff_employments e
    WHERE (e.world_id,e.promotion_id)=(d.world_id,d.promotion_id) AND e.role='TRAINER'
     AND e.status='ACTIVE' AND $4 BETWEEN e.start_week_index AND e.expires_week_index
    ORDER BY e.role_slot LIMIT 1
   ) trainer ON true
   WHERE d.world_id=$1 AND d.status IN ('TRAINING','READY') AND d.opened_week_index<=$4
    AND coalesce(d.last_training_week,-1)<$4
  ), eligible AS (
   SELECT s.*,s.status='TRAINING' AND eligible AND supervised AND cash>=${DOJO_CAPACITY*DOJO_STIPEND}
     AND $4-s.opened_week_index<${dojoPlacementWeeks} AS train,
    NOT eligible OR (s.status='TRAINING' AND $4-s.opened_week_index>=${dojoPlacementWeeks}) AS close
   FROM state s
  ), changed AS (
   UPDATE ppw_dojo_enrolments d SET
    status=CASE WHEN e.close THEN 'ENDED'
     WHEN d.lessons+1>=${DOJO_LESSONS} AND d.match_weeks+e.wrestled::int>=${DOJO_MATCH_WEEKS} THEN 'READY'
     ELSE 'TRAINING' END,
    last_training_week=CASE WHEN e.train THEN $4 ELSE d.last_training_week END,
    lessons=d.lessons+e.train::int,match_weeks=d.match_weeks+(e.train AND e.wrestled)::int,
    closed_week_index=CASE WHEN e.close THEN $4 END
   FROM eligible e WHERE
    (d.world_id,d.promotion_id,d.person_id,d.opened_week_index)=
    (e.world_id,e.promotion_id,e.person_id,e.opened_week_index) AND (e.train OR e.close)
   RETURNING d.world_id,d.promotion_id,d.person_id,e.train,e.trainer_staff_id,e.trainer_alumnus
  ), payroll AS (
   SELECT world_id,promotion_id,count(*)*${DOJO_STIPEND} AS amount FROM changed WHERE train
   GROUP BY world_id,promotion_id
  ), charged AS (
   UPDATE ppw_promotions p SET cash=p.cash-payroll.amount FROM payroll
   WHERE (p.world_id,p.promotion_id)=(payroll.world_id,payroll.promotion_id)
   RETURNING p.promotion_id,payroll.amount
  ), receipts AS (
   INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
   SELECT $1,$2,$3,'DOJO_STIPEND_PAID',jsonb_build_object('promotionId',promotion_id,'amount',amount)
   FROM charged
  )
  SELECT person_id,trainer_staff_id,trainer_alumnus FROM changed WHERE train`,[worldId,year,week,index]);
 return {
  trained:trained.map(row=>row.person_id),
  trainersByPerson:new Map(trained.flatMap(row=>row.trainer_staff_id?
   [[row.person_id,{staffId:row.trainer_staff_id,alumnus:row.trainer_alumnus}]]:[])),
 };
}

export async function settleDevelopmentalDojo(tx:SqlRows,worldId:string,year:number,week:number){
 return (await settleDevelopmentalDojoWithTrainers(tx,worldId,year,week)).trained;
}
