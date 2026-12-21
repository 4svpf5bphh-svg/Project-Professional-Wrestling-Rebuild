import {blueprintSegmentOptions,type StoryBlueprint} from "../domain/story-blueprints.js";

export const blueprintBeatSpecs=(blueprint:StoryBlueprint)=>blueprint.beats.map((beat,rank)=>({
 blueprint_id:blueprint.id,beat_id:beat.id,act:beat.act,rank,
 options:blueprintSegmentOptions(beat),
 match_intent:beat.type==="MATCH"?beat.intent:null,
 match_stakes:beat.type==="MATCH"?beat.stakes??null:null,
 payoffs:beat.act==="PAYOFF"?blueprint.recommendedFinales:null
}));

export const blueprintMatchStakesSql=(payload:string)=>
 "(CASE WHEN "+payload+" ? 'contenderStakes' THEN 'CONTENDER' ELSE "+payload+"->'matchStakes'->>'kind' END)";

// The workspace and the awards query match the same archived card payload.
export const blueprintSlotMatchesSql=
 "((a.kind='MATCH' AND COALESCE(slot.payload->>'intent','COMPETITIVE')=spec.match_intent "+
 "AND (spec.match_stakes IS NULL OR "+blueprintMatchStakesSql("slot.payload")+"=spec.match_stakes)) "+
 "OR (a.kind='SEGMENT' AND spec.options @> jsonb_build_array(jsonb_build_object("+
 "'kind',slot.payload->>'kind','purpose',slot.payload->'scene'->>'purpose')) AND "+
 "(COALESCE(slot.payload->'scene'->>'purpose','') NOT IN ('SURPRISE_RETURN','REVEAL_ATTACKER') OR EXISTS ("+
 "SELECT FROM ppw_completed_shows show CROSS JOIN LATERAL jsonb_array_elements(show.receipt_json->'segments') scene "+
 "WHERE show.world_id=a.world_id AND show.show_id=a.show_id AND scene->>'slotId'=a.slot_id "+
 "AND scene ? CASE slot.payload->'scene'->>'purpose' WHEN 'SURPRISE_RETURN' THEN 'certifiedReturn' ELSE 'certifiedReveal' END))))";
