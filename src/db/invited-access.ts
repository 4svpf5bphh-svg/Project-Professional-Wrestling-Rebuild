import {createHash,randomBytes,randomUUID} from "node:crypto";
import {withSqlClient} from "./postgres.js";
import {activeManagerCountSql,AdmissionError,assertSafeAdmission,invalidateMembershipVotes,worldCapacitySql}
 from "./world-admission.js";
import {applyWorldCommand} from "./world-commands.js";
import type {TransactionPool} from "./transaction.js";
import type {SqlRows} from "./world-operations.js";

type Identity={player_id:string;generation:number};
type Scope={worldId:string;playerId:string};
type Mutation=Scope&{requestId:string;expectedRevision:number};
const key=()=>randomBytes(32).toString("hex");
const digest=(value:string)=>createHash("sha256").update(value).digest("hex");
export const validAccessKey=(value:unknown):value is string=>
 typeof value==="string"&&/^[a-f0-9]{64}$/.test(value);

export function redeemWorldInvitation(pool:TransactionPool,worldId:string,activation:string,accessKey:string){
 // A single conditional UPDATE consumes the invitation across all workers.
 // Activation signs in but does not reserve a manager seat.
 if(!validAccessKey(activation)||!validAccessKey(accessKey)||activation===accessKey)return Promise.resolve(null);
 return withSqlClient(pool,async tx=>{
  const [access]=await tx.query<Identity>(`
   UPDATE ppw_world_access SET status='ACTIVE',activation_hash=NULL,activation_expires_at=NULL,access_hash=$3
   WHERE world_id=$1 AND activation_hash=$2 AND status='INVITED'
    AND activation_expires_at>clock_timestamp()
   RETURNING player_id,generation`,[worldId,digest(activation),digest(accessKey)]);
  return access??null;
 });
}

export function authenticateWorldAccess(pool:TransactionPool,worldId:string,accessKey:string){
 if(!validAccessKey(accessKey))return Promise.resolve(null);
 return withSqlClient(pool,async tx=>{
  const [access]=await tx.query<Identity>(`
   SELECT player_id,generation FROM ppw_world_access
   WHERE world_id=$1 AND access_hash=$2 AND status='ACTIVE'`,[worldId,digest(accessKey)]);
  return access??null;
 });
}

export function verifyWorldAccess(pool:TransactionPool,scope:Scope,generation:number,configured:boolean){
 return withSqlClient(pool,async tx=>{
  const [access]=await tx.query<{valid:boolean}>(`
   SELECT CASE WHEN $3=0 AND $4::boolean THEN a.status IS NULL AND m.status IS DISTINCT FROM 'INACTIVE'
    ELSE a.status='ACTIVE' AND a.generation=$3 END AS valid
   FROM (VALUES($1::text,$2::text)) actor(world_id,player_id)
   LEFT JOIN ppw_world_access a USING(world_id,player_id)
   LEFT JOIN ppw_memberships m USING(world_id,player_id)`,
   [scope.worldId,scope.playerId,generation,configured]);
  return access?.valid===true;
 });
}

export function readInvitationAdministration(pool:TransactionPool,worldId:string,ownerId:string){
 return withSqlClient(pool,async tx=>{
  const [position]=await tx.query<{revision:string;capacity:number;managers:number;eligible:number}>(`
   SELECT revision,${worldCapacitySql("$1")} AS capacity,${activeManagerCountSql("$1")} AS managers,
    (SELECT count(*)::integer FROM ppw_promotions WHERE world_id=$1 AND lifecycle='ACTIVE'
     AND takeover_eligibility='STANDARD') AS eligible
   FROM ppw_worlds WHERE world_id=$1`,[worldId]);
  if(!position)throw new AdmissionError("The World is unavailable.");
  const entries=await tx.query<{id:string;label:string;status:string;promotion:string|null}>(`
   SELECT a.access_id::text AS id,a.label,CASE WHEN a.status='INVITED' AND a.activation_expires_at<=clock_timestamp()
    THEN 'EXPIRED' ELSE a.status END AS status,p.name AS promotion
   FROM ppw_world_access a
   LEFT JOIN ppw_promotion_controls c ON (c.world_id,c.player_id)=(a.world_id,a.player_id) AND c.active
   LEFT JOIN ppw_promotions p ON (p.world_id,p.promotion_id)=(c.world_id,c.promotion_id)
   WHERE a.world_id=$1 AND a.player_id<>$2
   UNION ALL
   SELECT 'promotion:'||c.promotion_id,p.name,'ACTIVE',p.name
   FROM ppw_promotion_controls c JOIN ppw_promotions p USING(world_id,promotion_id)
   JOIN ppw_memberships m ON (m.world_id,m.player_id)=(c.world_id,c.player_id) AND m.status='ACTIVE'
   WHERE c.world_id=$1 AND c.active AND c.player_id<>$2 AND NOT EXISTS(
    SELECT FROM ppw_world_access a WHERE (a.world_id,a.player_id)=(c.world_id,c.player_id))
   ORDER BY label,id LIMIT 70`,[worldId,ownerId]);
  return {...position,revision:Number(position.revision),invitations:entries};
 });
}

export function setWorldCapacity(pool:TransactionPool,input:Mutation,capacity:number){
 if(!Number.isInteger(capacity)||capacity<2||capacity>5)throw new AdmissionError("Choose a limit from two to five managers.");
 return applyWorldCommand(pool,{...input,commandType:"SET_INVITED_CAPACITY",requiresOpenWeek:true,
  requestFingerprint:String(capacity),
  execute:async tx=>{
   await assertSafeAdmission(tx,input.worldId);
   const [seats]=await tx.query<{managers:number;eligible:number}>(`
    SELECT ${activeManagerCountSql("$1")} AS managers,
     (SELECT count(*)::integer FROM ppw_promotions WHERE world_id=$1 AND lifecycle='ACTIVE'
      AND takeover_eligibility='STANDARD') AS eligible`,[input.worldId]);
   if(!seats||capacity<seats.managers||capacity>seats.eligible)
    throw new AdmissionError("The limit must cover current managers and fit the eligible promotions.");
   await tx.query(`INSERT INTO ppw_world_admission_policy(world_id,capacity) VALUES($1,$2)
    ON CONFLICT (world_id) DO UPDATE SET capacity=excluded.capacity`,[input.worldId,capacity]);
   return {capacity};
  }
 });
}

export async function issueWorldInvitation(pool:TransactionPool,input:Mutation,recipient:{label:string}|{id:string}){
 const label="label" in recipient?recipient.label.trim():null;
 if(label!==null&&(!label||label.length>48||/[\u0000-\u001f\u007f]/.test(label)))
  throw new AdmissionError("Enter a private label up to 48 characters.");
 const activation=key();
 const result=await applyWorldCommand(pool,{...input,commandType:"ISSUE_WORLD_INVITATION",requiresOpenWeek:true,
  requestFingerprint:"id" in recipient?recipient.id:digest(label!),
  execute:async tx=>{
   await assertSafeAdmission(tx,input.worldId);
   if("id" in recipient){
    const changed=await tx.query(`UPDATE ppw_world_access SET status='INVITED',generation=generation+1,
     activation_hash=$3,activation_expires_at=clock_timestamp()+interval '24 hours',access_hash=NULL
     WHERE world_id=$1 AND access_id=$2 AND (status IN ('INVITED','REVOKED'))
     RETURNING access_id`,[input.worldId,recipient.id,digest(activation)]);
    if(!changed.length)throw new AdmissionError("Only a pending or revoked account can receive a fresh invitation.");
   }else{
    const created=await tx.query(`INSERT INTO ppw_world_access(world_id,player_id,label,status,activation_hash,activation_expires_at)
     SELECT $1,$2,$3,'INVITED',$4,clock_timestamp()+interval '24 hours'
     WHERE (SELECT count(*) FROM ppw_world_access WHERE world_id=$1)<64
     RETURNING access_id`,[input.worldId,randomUUID(),label,digest(activation)]);
    if(!created.length)throw new AdmissionError("The invitation register has reached its beta limit.");
   }
   return {issued:true};
  }
 });
 // Receipts contain no retrievable credential. The owner can rotate a lost
 // invitation explicitly. A network retry never returns a different token.
 return result.status==="APPLIED"?{...result,activation}:result;
}

async function returnPromotionToAi(tx:SqlRows,input:Scope,promotionId:string,year:number,week:number){
 const {worldId,playerId}=input;
 const [obligations]=await tx.query<{confirmed:boolean}>(`
   SELECT EXISTS(SELECT FROM ppw_booking_drafts
    WHERE world_id=$1 AND promotion_id=$2 AND (year,week)>=($3,$4)
     AND (status='SUBMITTED' OR (status='DRAFT' AND lock_ready_fingerprint IS NOT NULL))) AS confirmed`,
   [worldId,promotionId,year,week]);
 if(obligations?.confirmed)throw new AdmissionError("A confirmed card is due. Complete it before handing over the promotion.");
 // The successor inherits signed obligations and certified facts. The draft
 // IDs and private content disappear together, including draft poster keys
 // (the existing draft trigger queues their removal).
 await tx.query(`DELETE FROM ppw_booking_drafts WHERE world_id=$1 AND promotion_id=$2
  AND status IN ('DRAFT','CANCELLED')
  AND NOT EXISTS (SELECT FROM ppw_show_resolutions r
   WHERE r.world_id=ppw_booking_drafts.world_id AND r.show_id=ppw_booking_drafts.draft_id)
  AND NOT EXISTS (SELECT FROM ppw_completed_shows s
   WHERE s.world_id=ppw_booking_drafts.world_id AND s.show_id=ppw_booking_drafts.draft_id)`,[worldId,promotionId]);
 // Company obligations that are already signed or agreed survive. Open
 // discretionary bids are never inherited or executed by the successor.
 await tx.query("SELECT ppw_clear_handover_workspace($1,$2,$3,$4)",[worldId,promotionId,playerId,(year-1)*52+week-1]);
 await tx.query(`UPDATE ppw_promotion_controls SET active=false,ai_head_booker=false,ai_head_booker_programmes=false
  WHERE world_id=$1 AND promotion_id=$2 AND player_id=$3 AND active`,[worldId,promotionId,playerId]);
 await tx.query(`UPDATE ppw_promotions SET management_mode='AI'
  WHERE world_id=$1 AND promotion_id=$2`,[worldId,promotionId]);
 await invalidateMembershipVotes(tx,worldId,year,week);
}

export function revokeWorldAccess(pool:TransactionPool,input:Mutation,target:{id:string}|{promotionId:string}|{self:true}){
 return applyWorldCommand(pool,{...input,commandType:"REVOKE_WORLD_ACCESS",requiresOpenWeek:true,
  requestFingerprint:JSON.stringify(target),
  execute:async tx=>{
   const {worldId}=input;
   const {year,week}=await assertSafeAdmission(tx,worldId);
   const lookup="id" in target?{query:"SELECT player_id FROM ppw_world_access WHERE world_id=$1 AND access_id=$2",key:target.id}:
    "promotionId" in target?{query:"SELECT player_id FROM ppw_promotion_controls WHERE world_id=$1 AND promotion_id=$2 AND active",key:target.promotionId}:
     {query:"SELECT $2::text AS player_id",key:input.playerId};
   const [account]=await tx.query<{player_id:string;promotion_id:string|null}>(`
    SELECT actor.player_id,c.promotion_id FROM (${lookup.query}) actor
    LEFT JOIN ppw_promotion_controls c ON c.world_id=$1 AND c.player_id=actor.player_id AND c.active`,
    [worldId,lookup.key]);
   if(account?.player_id===input.playerId&&!("self" in target))throw new AdmissionError("Use your own account settings to leave.");
   if(!account)throw new AdmissionError("This manager invitation is unavailable.");
   const playerId=account.player_id;
   if(account.promotion_id)await returnPromotionToAi(tx,{worldId,playerId},account.promotion_id,year,week);
   await tx.query(`UPDATE ppw_memberships SET status='INACTIVE' WHERE world_id=$1 AND player_id=$2`,[worldId,playerId]);
   await tx.query(`INSERT INTO ppw_world_access(world_id,player_id,label,status)
    VALUES($1,$2,coalesce((SELECT left(display_name,48) FROM ppw_player_profiles WHERE player_id=$2),'Former manager'),'REVOKED')
    ON CONFLICT (world_id,player_id) DO UPDATE SET status='REVOKED',generation=ppw_world_access.generation+1,
     activation_hash=NULL,activation_expires_at=NULL,access_hash=NULL`,[worldId,playerId]);
   return {revoked:true};
  }
 });
}
