import {blueprintSegmentOptions,type StoryBlueprint} from "../domain/story-blueprints.js";

export const blueprintBeatSpecs=(blueprint:StoryBlueprint)=>blueprint.beats.map((beat,rank)=>({
 blueprint_id:blueprint.id,beat_id:beat.id,act:beat.act,rank,
 options:beat.type==="SEGMENT"?blueprintSegmentOptions(beat):null,
 match_intent:beat.type==="MATCH"?beat.intent:null,
 payoffs:beat.act==="PAYOFF"?blueprint.recommendedFinales:null
}));

// The workspace and the awards query match the same archived card payload.
export const blueprintSlotMatchesSql=
 "((a.kind='MATCH' AND COALESCE(slot.payload->>'intent','COMPETITIVE')=spec.match_intent) "+
 "OR (a.kind='SEGMENT' AND spec.options @> jsonb_build_array(jsonb_build_object("+
 "'kind',slot.payload->>'kind','purpose',slot.payload->'scene'->>'purpose'))))";
