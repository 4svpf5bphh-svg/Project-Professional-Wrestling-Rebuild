import {createHash,randomBytes,randomUUID} from "node:crypto";
import {withSqlClient} from "./postgres.js";
import {activeManagerCountSql,AdmissionError,assertSafeAdmission,worldCapacitySql}
 from "./world-admission.js";
import {applyWorldCommand} from "./world-commands.js";
import {withWorldTransaction,type TransactionPool} from "./transaction.js";
import {lockAccessAccount,readAccessState,requireCurrentAccess,type AccessSession} from "./world-access-authorization.js";
import {tryPendingHandovers} from "./promotion-handover.js";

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
 return withWorldTransaction(pool,async tx=>{
  const activationHash=digest(activation);
  const [invitation]=await tx.query<Identity>(`
   SELECT player_id,generation FROM ppw_world_access
   WHERE world_id=$1 AND activation_hash=$2 AND status='INVITED'`,[worldId,activationHash]);
  if(!invitation)return null;
  await lockAccessAccount(tx,{worldId,playerId:invitation.player_id});
  const [access]=await tx.query<Identity>(`
   UPDATE ppw_world_access SET status='ACTIVE',activation_hash=NULL,activation_expires_at=NULL,access_hash=$3
   WHERE world_id=$1 AND activation_hash=$2 AND status='INVITED' AND generation=$4
    AND activation_expires_at>clock_timestamp()
    AND NOT EXISTS(SELECT FROM ppw_account_suspensions suspended
     WHERE (suspended.world_id,suspended.player_id)=(ppw_world_access.world_id,ppw_world_access.player_id)
      AND suspended.transfer_pending)
   RETURNING player_id,generation`,[worldId,activationHash,digest(accessKey),invitation.generation]);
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
 return withSqlClient(pool,async tx=>(await readAccessState(tx,{...scope,generation,configured}))?.valid===true);
}

export function readInvitationAdministration(pool:TransactionPool,worldId:string,ownerId:string,configuredIds:readonly string[]=[]){
 return withSqlClient(pool,async tx=>{
  const [position]=await tx.query<{revision:string;capacity:number;managers:number;eligible:number}>(`
   SELECT revision,${worldCapacitySql("$1")} AS capacity,${activeManagerCountSql("$1")} AS managers,
    (SELECT count(*)::integer FROM ppw_promotions WHERE world_id=$1 AND lifecycle='ACTIVE'
     AND takeover_eligibility='STANDARD') AS eligible
   FROM ppw_worlds WHERE world_id=$1`,[worldId]);
  if(!position)throw new AdmissionError("The World is unavailable.");
  const entries=await tx.query<{id:string;label:string;status:string;promotion:string|null;generation:number}>(`
   WITH accounts AS (
    SELECT a.player_id,a.access_id::text AS id,a.label,a.generation,
     CASE WHEN a.status='INVITED' AND a.activation_expires_at<=clock_timestamp()
      THEN 'EXPIRED' ELSE a.status END AS status
    FROM ppw_world_access a WHERE a.world_id=$1
    UNION ALL
    SELECT configured.player_id,'account:'||configured.player_id,
     coalesce(profile.display_name,p.name,'Configured manager'),0,'ACTIVE'
    FROM unnest($3::text[]) configured(player_id)
    LEFT JOIN ppw_player_profiles profile USING(player_id)
    LEFT JOIN ppw_promotion_controls control ON control.world_id=$1 AND control.player_id=configured.player_id AND control.active
    LEFT JOIN ppw_promotions p ON (p.world_id,p.promotion_id)=(control.world_id,control.promotion_id)
    WHERE NOT EXISTS(SELECT FROM ppw_world_access a WHERE a.world_id=$1 AND a.player_id=configured.player_id)
   )
   SELECT account.id,account.label,account.generation,
    CASE WHEN coalesce(s.transfer_pending,false) THEN 'SUSPENDED' ELSE account.status END AS status,p.name AS promotion
   FROM accounts account
   LEFT JOIN ppw_account_suspensions s ON s.world_id=$1 AND s.player_id=account.player_id
   LEFT JOIN ppw_promotion_controls c ON c.world_id=$1 AND c.player_id=account.player_id AND c.active
   LEFT JOIN ppw_promotions p ON (p.world_id,p.promotion_id)=(c.world_id,c.promotion_id)
   WHERE account.player_id<>$2 ORDER BY label,id`,[worldId,ownerId,configuredIds]);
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
    const [account]=await tx.query<Identity>("SELECT player_id,generation FROM ppw_world_access WHERE world_id=$1 AND access_id=$2",[input.worldId,recipient.id]);
    if(!account)throw new AdmissionError("The invitation is unavailable.");
    await lockAccessAccount(tx,{worldId:input.worldId,playerId:account.player_id});
    const changed=await tx.query(`UPDATE ppw_world_access a SET status='INVITED',generation=generation+1,
     activation_hash=$3,activation_expires_at=clock_timestamp()+interval '24 hours',access_hash=NULL
     WHERE world_id=$1 AND access_id=$2 AND generation=$4 AND status IN ('INVITED','REVOKED')
      AND NOT EXISTS(SELECT FROM ppw_account_suspensions s
       WHERE (s.world_id,s.player_id)=(a.world_id,a.player_id) AND s.transfer_pending)
     RETURNING access_id`,[input.worldId,recipient.id,digest(activation),account.generation]);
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

type SuspensionTarget=({id:string}|{accountId:string}|{self:true})&{expectedGeneration:number};

export async function revokeWorldAccess(pool:TransactionPool,input:Scope,target:SuspensionTarget,actor?:AccessSession){
 const {worldId}=input;
 const account=await withWorldTransaction(pool,async tx=>{
  const [world]=await tx.query<{revision:string;owner_id:string|null}>(`
   SELECT w.revision,policy.owner_id FROM ppw_worlds w LEFT JOIN ppw_world_lifecycle policy USING(world_id)
   WHERE w.world_id=$1`,[worldId]);
  if(!world)throw new AdmissionError("The World is unavailable.");
  if(actor&&(!world.owner_id||(!("self" in target)&&world.owner_id!==actor.playerId)))
   throw new AdmissionError("Owner access required");
  const [entry]="id" in target?await tx.query<Identity>(
   "SELECT player_id,generation FROM ppw_world_access WHERE world_id=$1 AND access_id=$2",[worldId,target.id]
  ):[{player_id:"self" in target?input.playerId:target.accountId}];
  if(!entry||entry.player_id===world.owner_id)
   throw new AdmissionError("This account cannot be suspended.");
  const playerId=entry.player_id;
  await lockAccessAccount(tx,{worldId,playerId});
  const [current]=await tx.query<{generation:number;status:string;prior:number|null;promotion_id:string|null}>(`
   SELECT coalesce(a.generation,0) AS generation,coalesce(a.status,'ACTIVE') AS status,
    s.suspended_generation AS prior,c.promotion_id
   FROM ppw_worlds w
   LEFT JOIN ppw_world_access a ON a.world_id=w.world_id AND a.player_id=$2
   LEFT JOIN ppw_account_suspensions s ON s.world_id=w.world_id AND s.player_id=$2
   LEFT JOIN ppw_promotion_controls c ON c.world_id=w.world_id AND c.player_id=$2 AND c.active
   WHERE w.world_id=$1`,[worldId,playerId]);
  if(!current)throw new AdmissionError("The account is unavailable.");
  if(current.prior===target.expectedGeneration&&(current.status==="REVOKED"||current.generation===0))
   return {playerId,revision:Number(world.revision),status:"REPLAYED" as const};
  if(actor)await requireCurrentAccess(tx,actor);
  if(current.generation!==target.expectedGeneration||current.status==="REVOKED")
   throw new AdmissionError("The account changed. Refresh the invitation register.");
  await tx.query(`INSERT INTO ppw_account_suspensions
   (world_id,player_id,suspended_generation,reserved_promotion_id)
   VALUES($1,$2,$3,$4) ON CONFLICT(world_id,player_id) DO UPDATE
   SET suspended_generation=excluded.suspended_generation,reserved_promotion_id=excluded.reserved_promotion_id,
    suspended_at=clock_timestamp(),transfer_pending=true`,[worldId,playerId,current.generation,current.promotion_id]);
  await tx.query(`UPDATE ppw_world_access SET status='REVOKED',generation=generation+1,
   activation_hash=NULL,activation_expires_at=NULL,access_hash=NULL
   WHERE world_id=$1 AND player_id=$2`,[worldId,playerId]);
  return {playerId,revision:Number(world.revision),status:"APPLIED" as const};
 });
 // The denial is already durable. A blocked or failed cleanup remains
 // visible as a reservation and can be retried without restoring access.
 try{await tryPendingHandovers(pool,worldId);}catch{
  console.warn("PPW suspended account handover is pending");
 }
 const [state]=await withSqlClient(pool,tx=>tx.query<{transfer_pending:boolean;revision:string}>(`
  SELECT s.transfer_pending,w.revision FROM ppw_account_suspensions s JOIN ppw_worlds w USING(world_id)
  WHERE s.world_id=$1 AND s.player_id=$2`,[worldId,account.playerId]));
 return {status:account.status,revision:Number(state?.revision??account.revision),
  result:{revoked:true,transferPending:state?.transfer_pending??true}};
}
