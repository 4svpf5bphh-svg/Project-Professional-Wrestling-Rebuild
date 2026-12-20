import type {TransactionPool} from "./transaction.js";
import {applyWorldCommand} from "./world-commands.js";
import {isHeadBookerTone,type HeadBookerTone} from "../domain/booker-note.js";

export interface SetStaffContinuityInput {
  worldId:string;playerId:string;promotionId:string;
  requestId:string;expectedRevision:number;allowUnfinishedFallback:boolean;
  allowLogisticsFallback?:boolean;permittedDays?:number[];permittedVenueIds?:string[];
  autoRenewSameTerms?:boolean;aiHeadBooker?:boolean;aiHeadBookerProgrammes?:boolean;
  /** MPR12.1: standing approach for World Lock cards; null clears it. */
  aiHeadBookerTone?:HeadBookerTone|null;
}
/** Player-authored BEFORE Lock; actor ID comes from verified middleware.
 * Staff cannot rewrite existing card scripts, negotiate or create authority
 * beyond this very narrow missing/incomplete show delegation.
 */
export async function setStaffContinuity(pool:TransactionPool,input:SetStaffContinuityInput){
  if(!input.promotionId||input.promotionId.length>200 ||
      typeof input.allowUnfinishedFallback!=="boolean")throw new Error("Invalid staff continuity setting");
  if(input.aiHeadBooker!==undefined&&typeof input.aiHeadBooker!=="boolean")throw Error("Invalid Head Booker consent");
  if(input.aiHeadBookerProgrammes!==undefined&&typeof input.aiHeadBookerProgrammes!=="boolean")
   throw Error("Invalid programme management consent");
  if(input.aiHeadBookerTone!==undefined&&input.aiHeadBookerTone!==null&&!isHeadBookerTone(input.aiHeadBookerTone))
   throw Error("Invalid Head Booker approach");
  if(input.autoRenewSameTerms!==undefined&&typeof input.autoRenewSameTerms!=="boolean")
   throw new Error("Invalid Talent Manager consent");
  const days=input.permittedDays??[],venues=input.permittedVenueIds??[];
  const changeLogistics=input.allowLogisticsFallback!==undefined||input.permittedDays!==undefined||input.permittedVenueIds!==undefined;
  if(input.allowLogisticsFallback!==undefined&&typeof input.allowLogisticsFallback!=="boolean"||
     days.length>7||new Set(days).size!==days.length||days.some(d=>!Number.isInteger(d)||d<1||d>7)||
     venues.length>32||new Set(venues).size!==venues.length||venues.some(v=>typeof v!=="string"||!v||v.length>200))
    throw new Error("Invalid logistics delegation");
  if(input.allowLogisticsFallback===true&&(!days.length||!venues.length))
    throw new Error("Logistics delegation requires allowed days and venues");
  return applyWorldCommand(pool,{
    worldId:input.worldId,playerId:input.playerId,
    requestId:input.requestId,expectedRevision:input.expectedRevision,
    commandType:"SET_STAFF_CONTINUITY",requiresOpenWeek:true,
    execute:async tx=>{
      const authorized=await tx.query<{promotion_id:string;ai_head_booker:boolean}>(
        `SELECT c.promotion_id,c.ai_head_booker FROM ppw_promotion_controls c
          JOIN ppw_memberships m ON m.world_id=c.world_id AND m.player_id=c.player_id
          JOIN ppw_promotions p ON p.world_id=c.world_id AND p.promotion_id=c.promotion_id
         WHERE c.world_id=$1 AND c.promotion_id=$2 AND c.player_id=$3
           AND c.active AND m.status='ACTIVE' AND p.lifecycle='ACTIVE'`,
        [input.worldId,input.promotionId,input.playerId],
      );
      if(authorized.length!==1)throw new Error("Only the active promotion controller may delegate staff continuity");
      if(input.aiHeadBookerProgrammes&&!(input.aiHeadBooker??authorized[0]!.ai_head_booker))
       throw new Error("Let your Right Hand book missing shows before delegating programme management");
      if(input.autoRenewSameTerms===true){
        const employed=await tx.query<{employment_id:string}>([
          "SELECT employment_id FROM ppw_staff_employments",
          "WHERE world_id=$1 AND promotion_id=$2 AND role='TALENT_MANAGER' AND status='ACTIVE' LIMIT 1"
        ].join(" "),[input.worldId,input.promotionId]);
        if(employed.length!==1)throw new Error("Hire a Talent Manager before enabling delegated renewals");
      }
      await tx.query(
        `WITH policy AS (
           UPDATE ppw_promotion_controls SET ai_head_booker=coalesce($11,ai_head_booker),
            ai_head_booker_programmes=coalesce($12,ai_head_booker_programmes),
            ai_head_booker_tone=CASE WHEN $14::boolean THEN $13::text ELSE ai_head_booker_tone END
           WHERE world_id=$1 AND promotion_id=$2 AND player_id=$3 AND active
            AND (($11::boolean IS NOT NULL AND ai_head_booker IS DISTINCT FROM $11)
              OR ($12::boolean IS NOT NULL AND ai_head_booker_programmes IS DISTINCT FROM $12)
              OR ($14::boolean AND ai_head_booker_tone IS DISTINCT FROM $13::text))
         )
         INSERT INTO ppw_staff_continuity_settings
           (world_id,promotion_id,owner_player_id,allow_unfinished_fallback,
            allow_logistics_fallback,permitted_days,permitted_venue_ids,
            auto_renew_same_terms)
         VALUES($1,$2,$3,$4,$5,$6::smallint[],$7::text[],$9)
         ON CONFLICT(world_id,promotion_id) DO UPDATE
           SET owner_player_id=EXCLUDED.owner_player_id,
               allow_unfinished_fallback=EXCLUDED.allow_unfinished_fallback,
               allow_logistics_fallback=CASE WHEN $8::boolean THEN EXCLUDED.allow_logistics_fallback ELSE ppw_staff_continuity_settings.allow_logistics_fallback END,
               permitted_days=CASE WHEN $8::boolean THEN EXCLUDED.permitted_days ELSE ppw_staff_continuity_settings.permitted_days END,
               permitted_venue_ids=CASE WHEN $8::boolean THEN EXCLUDED.permitted_venue_ids ELSE ppw_staff_continuity_settings.permitted_venue_ids END,
               auto_renew_same_terms=CASE
                 WHEN ppw_staff_continuity_settings.owner_player_id<>EXCLUDED.owner_player_id
                  THEN EXCLUDED.auto_renew_same_terms
                 WHEN $10::boolean THEN EXCLUDED.auto_renew_same_terms
                 ELSE ppw_staff_continuity_settings.auto_renew_same_terms END`,
        [input.worldId,input.promotionId,input.playerId,input.allowUnfinishedFallback,
         input.allowLogisticsFallback??false,days,venues,changeLogistics,
         input.autoRenewSameTerms??false,input.autoRenewSameTerms!==undefined,input.aiHeadBooker??null,input.aiHeadBookerProgrammes??null,
         input.aiHeadBookerTone??null,input.aiHeadBookerTone!==undefined],
      );
      return {promotionId:input.promotionId,allowUnfinishedFallback:input.allowUnfinishedFallback};
    },
  });
}
