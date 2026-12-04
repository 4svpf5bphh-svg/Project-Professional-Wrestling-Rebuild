import type {TransactionPool} from "./transaction.js";
import {applyWorldCommand} from "./world-commands.js";
import {withSqlClient} from "./postgres.js";
import {incidentRestrictedSql} from "./backstage-incident-availability.js";

export const maxManagerClients=3;
export const managerCapabilitySql=(person:string)=>`(${person}.wrestling_manager_skill IS NOT NULL OR
 (${person}.presentation IS NOT NULL AND ${person}.match_craft IS NOT NULL))`;

export function characterManagerRights(person:string,promotion:string,week:string,needsDate:boolean){
 return `EXISTS(SELECT 1 FROM ppw_contracts manager_contract
  WHERE (manager_contract.world_id,manager_contract.promotion_id,manager_contract.person_id)
   =(${person}.world_id,${promotion},${person}.person_id) AND manager_contract.status='SIGNED'
   AND ${week} BETWEEN manager_contract.start_week_index AND manager_contract.expires_week_index
   ${needsDate?"AND (manager_contract.family='EXCLUSIVE' OR manager_contract.remaining_dates>0)":""})`;
}

export async function readCharacterManagerOptions(pool:TransactionPool,scope:{
 worldId:string;promotionId:string;playerId:string;personId:string;
}){
 return withSqlClient(pool,async tx=>{
  const week="((w.year-1)*52+w.week-1)";
  const rows=await tx.query<{person_id:string;name:string;manager_only:boolean}>(`
   SELECT guide.person_id,guide.name,guide.manager_only FROM ppw_promotion_controls control
   JOIN ppw_worlds w ON w.world_id=control.world_id
   JOIN ppw_memberships member ON (member.world_id,member.player_id)=(control.world_id,control.player_id)
    AND member.status='ACTIVE'
   JOIN ppw_promotions company ON (company.world_id,company.promotion_id)=(control.world_id,control.promotion_id)
    AND company.lifecycle='ACTIVE'
   JOIN ppw_people client ON client.world_id=w.world_id AND client.person_id=$4
    AND NOT client.manager_only AND ${characterManagerRights("client","$2",week,false)}
   JOIN ppw_people guide ON guide.world_id=w.world_id AND guide.person_id<>client.person_id
    AND guide.status='ACTIVE' AND ${managerCapabilitySql("guide")}
    AND ${characterManagerRights("guide","$2",week,true)}
    AND NOT ${incidentRestrictedSql("guide.world_id","guide.person_id",week)}
   WHERE (control.world_id,control.promotion_id,control.player_id)=($1,$2,$3) AND control.active
    AND (SELECT count(*) FROM ppw_character_managers pair WHERE pair.world_id=$1 AND pair.promotion_id=$2
     AND pair.manager_id=guide.person_id AND pair.client_id<>client.person_id)<$5
    AND NOT EXISTS(SELECT 1 FROM ppw_character_managers pair WHERE pair.world_id=$1 AND pair.promotion_id=$2
     AND pair.manager_id=client.person_id AND pair.client_id=guide.person_id)
   ORDER BY guide.manager_only DESC,guide.name,guide.person_id LIMIT 257`,
   [scope.worldId,scope.promotionId,scope.playerId,scope.personId,maxManagerClients]);
  if(rows.length>256)throw new Error("Manager choices exceed roster bounds");
  return rows.map(row=>({personId:row.person_id,name:row.name,...(row.manager_only?{managerOnly:true}:{})}));
 });
}

/** The assignment records a creative association. Existing booking checks
 * still authorize and charge every actual appearance. */
export async function assignCharacterManager(pool:TransactionPool,input:{
 worldId:string;promotionId:string;playerId:string;personId:string;managerId:string|null;
 requestId:string;expectedRevision:number;
}){
 if(![input.worldId,input.promotionId,input.playerId,input.personId,...(input.managerId===null?[]:[input.managerId])]
  .every(id=>typeof id==="string"&&id.trim()&&id.length<=200)||input.personId===input.managerId)
  throw new Error("Choose a different contracted performer as the manager");
 return applyWorldCommand(pool,{worldId:input.worldId,playerId:input.playerId,requestId:input.requestId,
  expectedRevision:input.expectedRevision,commandType:"ASSIGN_CHARACTER_MANAGER",requiresOpenWeek:true,
  execute:async tx=>{
   const weekIndex="((w.year-1)*52+w.week-1)";
   const eligible=await tx.query<{person_id:string;manager_eligible:boolean;manager_only:boolean;clients:number;reciprocal:boolean;week_index:number}>(`
    SELECT p.person_id,p.manager_only,${weekIndex} AS week_index,p.status='ACTIVE' AND ${managerCapabilitySql("p")}
     AND ${characterManagerRights("p","$2",weekIndex,true)}
     AND NOT ${incidentRestrictedSql("p.world_id","p.person_id",weekIndex)} AS manager_eligible,
     (SELECT count(*)::integer FROM ppw_character_managers pair
      WHERE pair.world_id=p.world_id AND pair.promotion_id=$2 AND pair.manager_id=p.person_id
       AND pair.client_id<>$4) AS clients,
     EXISTS(SELECT 1 FROM ppw_character_managers reverse_pair WHERE reverse_pair.world_id=p.world_id
      AND reverse_pair.promotion_id=$2 AND reverse_pair.client_id=p.person_id AND reverse_pair.manager_id=$4) AS reciprocal
    FROM ppw_promotion_controls control
    JOIN ppw_worlds w ON w.world_id=control.world_id
    JOIN ppw_memberships member ON (member.world_id,member.player_id)=(control.world_id,control.player_id)
     AND member.status='ACTIVE'
    JOIN ppw_promotions company ON (company.world_id,company.promotion_id)=(control.world_id,control.promotion_id)
     AND company.lifecycle='ACTIVE'
    JOIN ppw_people p ON p.world_id=control.world_id AND p.person_id IN ($4,$5)
    WHERE (control.world_id,control.promotion_id,control.player_id)=($1,$2,$3) AND control.active
     AND ${characterManagerRights("p","$2",weekIndex,false)}`,
    [input.worldId,input.promotionId,input.playerId,input.personId,input.managerId]);
   if(!eligible.some(p=>p.person_id===input.personId&&!p.manager_only))throw new Error("Character management requires an active owned roster contract");
   if(input.managerId===null){
    await tx.query("DELETE FROM ppw_character_managers WHERE (world_id,promotion_id,client_id)=($1,$2,$3)",
     [input.worldId,input.promotionId,input.personId]);
   }else{
    const manager=eligible.find(p=>p.person_id===input.managerId);
    if(!manager?.manager_eligible)throw new Error("Choose an available contracted manager from this promotion");
    if(manager.reciprocal||manager.clients>=maxManagerClients)throw new Error("That performer cannot take another client");
    await tx.query(`INSERT INTO ppw_character_managers(world_id,promotion_id,client_id,manager_id,assigned_week_index)
     VALUES($1,$2,$3,$4,$5) ON CONFLICT(world_id,promotion_id,client_id) DO UPDATE SET
      manager_id=excluded.manager_id,assigned_week_index=excluded.assigned_week_index`,
     [input.worldId,input.promotionId,input.personId,input.managerId,manager.week_index]);
   }
   return {personId:input.personId,managerId:input.managerId};
  }});
}
