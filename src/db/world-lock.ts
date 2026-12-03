import {assertWorldIncidentCards,worldIncidentExistsSql} from "./backstage-incident-availability.js";
import {advanceTalentPactAtLock} from "./talent-sharing.js";
import type { TransactionPool } from "./transaction.js";
import {prepareManualWeekContinuity} from "./shared-dark-week.js";
import { applyWorldCommand } from "./world-commands.js";
import {validateConfirmedFactionWars} from "./faction-development.js";

export interface LockWorldWeekInput {
  worldId:string; requestId:string; expectedRevision:number;
  /** Restricted to the authenticated private-preview World operator. */
  manualPreview?:boolean;
  checkPlayerReadiness?:boolean;
}

/** The ONE weekly deadline. Only server scheduler code invokes this.
 * Every player booking mutation must separately enforce phase OPEN and
 * next_lock_at > now(), even when a scheduler worker is delayed.
 */
export async function lockWorldWeek(pool:TransactionPool,input:LockWorldWeekInput) {
  return applyWorldCommand(pool,{
    worldId:input.worldId,playerId:"system",requestId:input.requestId,
    expectedRevision:input.expectedRevision,commandType:"LOCK_WORLD_WEEK",
    execute:async tx=>{
      const clocks=await tx.query<{year:number;week:number;phase:string;due:boolean;talent_pact:boolean;has_faction_wars:boolean;has_incidents:boolean}>(
        `SELECT year,week,phase,(next_lock_at<=clock_timestamp()) AS due,EXISTS(
         SELECT 1 FROM ppw_talent_pacts p WHERE p.world_id=w.world_id AND status IN ('PROPOSED','AGREED','ACTIVE')
        ) AS talent_pact, EXISTS(
         SELECT 1 FROM ppw_booking_drafts d JOIN ppw_card_slots slot
          ON slot.world_id=d.world_id AND slot.draft_id=d.draft_id
         WHERE d.world_id=w.world_id AND d.year=w.year AND d.week=w.week AND slot.kind='MATCH'
          AND slot.payload->>'stipulation'='FACTION_WAR'
          AND d.status IN ('DRAFT','SUBMITTED')
        ) AS has_faction_wars, ${worldIncidentExistsSql("w.world_id","(w.year-1)*52+w.week-1")} AS has_incidents FROM ppw_worlds w WHERE world_id=$1`,
        [input.worldId],
      );
      if(clocks.length!==1) throw new Error("World not found");
      const {year,week,phase,due,talent_pact}=clocks[0]!;
      if(phase!=="OPEN") throw new Error("World is not open");
      if(!due&&!input.manualPreview) throw new Error("World deadline not reached");
      if(!Number.isSafeInteger(year)||year<1||!Number.isSafeInteger(week)||week<1||week>52) throw new Error("Invalid World clock");
      const weekIndex=(year-1)*52+week-1;
      if(!Number.isSafeInteger(weekIndex)) throw new Error("Invalid World week");
      if(input.manualPreview&&input.checkPlayerReadiness)
        await prepareManualWeekContinuity(tx,input.worldId,year,week);
      if(clocks[0]!.has_faction_wars)await validateConfirmedFactionWars(tx,input.worldId,year,week);
      if(clocks[0]!.has_incidents)await assertWorldIncidentCards(tx,input.worldId,year,week);
      const locked=await tx.query<{world_id:string}>(
        "UPDATE ppw_worlds SET phase='LOCKED',"+
        " next_lock_at=CASE WHEN $2::boolean THEN clock_timestamp()-interval '1 second'"+
        " ELSE next_lock_at END WHERE world_id=$1 AND phase='OPEN'"+
        " AND ($2::boolean OR next_lock_at<=clock_timestamp()) RETURNING world_id",
        [input.worldId,input.manualPreview===true],
      );
      if(locked.length!==1) throw new Error("World lock failed");
      if(talent_pact)await advanceTalentPactAtLock(tx,input.worldId,weekIndex);
      return {year,week,weekIndex};
    },
  });
}

export interface BeginWorldResolutionInput {
  worldId:string; requestId:string; expectedRevision:number;
}

/** Internal processing after the single World Lock; NOT a second deadline.
 * Date consumption is separately gated on RESOLVING.
 */
export async function beginWorldResolution(pool:TransactionPool,input:BeginWorldResolutionInput) {
  return applyWorldCommand(pool,{
    worldId:input.worldId,playerId:"system",requestId:input.requestId,
    expectedRevision:input.expectedRevision,commandType:"BEGIN_WORLD_RESOLUTION",
    execute:async tx=>{
      const clocks=await tx.query<{year:number;week:number;phase:string}>(
        "SELECT year,week,phase FROM ppw_worlds WHERE world_id=$1",
        [input.worldId],
      );
      if(clocks.length!==1 || clocks[0]!.phase!=="LOCKED") throw new Error("World must be locked before resolution");
      const {year,week}=clocks[0]!;
      if(!Number.isSafeInteger(year)||year<1||!Number.isSafeInteger(week)||week<1||week>52) throw new Error("Invalid World clock");
      const weekIndex=(year-1)*52+week-1;
      if(!Number.isSafeInteger(weekIndex)) throw new Error("Invalid World week");
      const updated=await tx.query<{world_id:string}>(
        "UPDATE ppw_worlds SET phase='RESOLVING' WHERE world_id=$1 AND phase='LOCKED' RETURNING world_id",
        [input.worldId],
      );
      if(updated.length!==1) throw new Error("World phase changed");
      return {year,week,weekIndex};
    },
  });
}
