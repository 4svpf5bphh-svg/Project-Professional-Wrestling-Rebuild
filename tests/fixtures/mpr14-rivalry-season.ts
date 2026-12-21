import assert from "node:assert/strict";
import {
 markPreparedShowReadyAsActor,programmeCreativeIntentAsActor,programmeFinaleAsActor,
 saveCardEditorAsActor,showCardEditorAsActor,startProgrammeAsActor,
 type WorldApiContext,
} from "../../src/api/world-service.js";
import {withWorldTransaction,type TransactionPool} from "../../src/db/transaction.js";
import type {SaveCardEditorInput} from "../../src/db/show-card-editor.js";
import type {MatchStakes} from "../../src/domain/match-stakes.js";
import {STORY_BLUEPRINTS} from "../../src/domain/story-blueprints.js";
import {assignPerformer,buildBookedMatch,newEditorMatch} from "../../src/ui/card-editor-model.js";
import {addSegmentPerson,buildEditorSegment,newEditorSegment} from "../../src/ui/card-segment-model.js";
import {startBlueprintBeatBooking} from "../../src/ui/story-blueprint-starter.js";

const entrant=(index:number)=>({personId:"sweep-"+index,contractId:"sweep-deal-"+index});
const reference=(index:number)=>({kind:"PERSON" as const,refId:entrant(index).personId});
const promotionId="promotion-7";
const purposes=new Set(["MYSTERY_ATTACK","REVEAL_ATTACKER","SURPRISE_RETURN","AUTHORITY_MAKES_MATCH",
 "RESPECT_HANDSHAKE","REFUSED_HANDSHAKE"]);
const types=new Set(["PROMO","INTERVIEW","CHALLENGE","CONFRONTATION","ATTACK","INTERRUPTION","VIDEO_PACKAGE","CELEBRATION"]);

export async function prepareRivalrySweep(pool:TransactionPool,worldId:string){
 await withWorldTransaction(pool,async tx=>{
  await tx.query(`INSERT INTO ppw_people(world_id,person_id,name,booking_division,career_stage,
   biological_age,career_experience,weekly_service_capacity,in_ring_quality,match_craft,presentation,
   stamina,safety,fatigue,wear,popularity,recognition,momentum,morale,default_alignment,portable_gimmick_id)
   SELECT $1,'sweep-'||n,'Rivalry Wrestler '||(n+1),'MEN','VETERAN',39,17,3,83,85,80,
    95,99,0,0,76,73,60,70,'FACE',CASE WHEN n BETWEEN 60 AND 63 THEN 'MONSTER_LUCHADOR' ELSE 'TECHNICIAN' END
   FROM generate_series(0,77) n`,[worldId]);
  await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,family,status,expires_week_index)
   SELECT $1,'sweep-deal-'||n,'sweep-'||n,$2,'EXCLUSIVE','SIGNED',51 FROM generate_series(0,77) n`,[worldId,promotionId]);
  for(const [i,champion] of [76,77].entries()){
   const title="sweep-title-"+i;
   await tx.query(`INSERT INTO ppw_championships(world_id,promotion_id,championship_id,name,division,booking_division,prestige,status)
    VALUES($1,$2,$3,$4,'SINGLES','MEN',64,'ACTIVE')`,[worldId,promotionId,title,"Sweep Championship "+(i+1)]);
   await tx.query(`INSERT INTO ppw_championship_reigns(world_id,promotion_id,championship_id,reign_id,holder_type,person_id,status,start_week_index)
    VALUES($1,$2,$3,$3,'PERSON',$4,'ACTIVE',0)`,[worldId,promotionId,title,entrant(champion).personId]);
   await tx.query(`UPDATE ppw_championships SET current_reign_id=$3 WHERE world_id=$1 AND promotion_id=$2 AND championship_id=$3`,
    [worldId,promotionId,title]);
  }
 });
}

type Scene=Parameters<typeof newEditorSegment>[1];
type Purpose=NonNullable<ReturnType<typeof newEditorSegment>["scene"]>["purpose"];

export async function authorRivalrySweep(
 context:WorldApiContext,worldId:string,showId:string,index:number,
){
 const scope={worldId,promotionId,showId};
 const card=()=>showCardEditorAsActor(context,worldId,promotionId,showId);
 const matches:Array<SaveCardEditorInput["matches"][number]>=[];
 const segments:Array<NonNullable<SaveCardEditorInput["segments"]>[number]>=[];
 const runningOrder:string[]=[];
 const finalePlans:{showId:string;programmeId:string;slotId:string;payoff:"FINAL_CHAPTER"|"DECISIVE_MATCH"}[]=[];
 const premiumShows:string[]=[];

 const start=async(a:number,b:number,blueprintId?:string)=>{
  const started=await startProgrammeAsActor(context,{...scope,requestId:`sweep-rivalry-${a}-${b}`,
   expectedRevision:(await card()).worldRevision,sideA:[reference(a)],sideB:[reference(b)]});
  assert.equal(started.status,"APPLIED");
  if(blueprintId){
   const blueprint=STORY_BLUEPRINTS.find(item=>item.id===blueprintId)!;
   const intent=await programmeCreativeIntentAsActor(context,{...scope,programmeId:started.result.programmeId,
    requestId:"sweep-blueprint-"+blueprint.id,expectedRevision:started.revision,
    creativeIntent:{blueprintId:blueprint.id,motivation:blueprint.motivation,audienceGoal:blueprint.desiredFeeling,
     destination:"A deciding chapter"}});
   assert.equal(intent.status,"APPLIED");
  }
  return started.result.programmeId;
 };
 const bout=(slotId:string,a:number,b:number,options?:{stakes?:MatchStakes;contender?:string})=>{
  const match=assignPerformer(assignPerformer(newEditorMatch(slotId,"SINGLES"),0,0,entrant(a)),1,0,entrant(b));
  match.winnerSide=0;
  if(options?.stakes)match.matchStakes=options.stakes;
  if(options?.contender)match.contenderStakes={championshipId:options.contender,weeks:4};
  const payload=buildBookedMatch(match);
  matches.push({slotId,payload});
  runningOrder.push(slotId);
 };
 const scene=(slotId:string,kind:Scene,purpose:Purpose,a:number,b:number,
  programmeId?:string,sourceMatchSlotId?:string)=>{
  let angle=newEditorSegment(slotId,kind);
  angle=addSegmentPerson(addSegmentPerson(angle,"actors",entrant(a)),"targets",entrant(b));
  angle.scene={...angle.scene!,purpose};
  if(sourceMatchSlotId)angle.sourceMatchSlotId=sourceMatchSlotId;
  segments.push({slotId,payload:buildEditorSegment(angle),programmeId:programmeId??null});
  runningOrder.push(slotId);
 };

 for(const [i,blueprint] of STORY_BLUEPRINTS.entries()){
  if(index!==i%20)continue;
  const programmeId=await start(2*i,2*i+1,blueprint.id);
  const story=(await card()).programmes.find(p=>p.programmeId===programmeId);
  assert.ok(story);
  const beat=blueprint.beats.find(beat=>beat.type==="SEGMENT"&&types.has(beat.kind)&&!purposes.has(beat.purpose));
  assert.ok(beat);
  const slotId="blueprint-"+i;
  const booking=startBlueprintBeatBooking(slotId,{blueprintId:blueprint.id,beatId:beat.id},story);
  assert.ok(booking?.type==="SEGMENT");
  segments.push({slotId,payload:buildEditorSegment(booking.angle),programmeId});
  runningOrder.push(slotId);
 }

 // The pairs are separate from the Blueprint fixtures so a retirement,
 // unmasking, exile or title promise cannot invalidate a later card.
 for(const run of [0,1]){
  const a=44+2*run,b=a+1;
  if(index===run+2){
   const programmeId=await start(a,b);
   scene("mystery","ATTACK","MYSTERY_ATTACK",a,b,programmeId);
  }
  if(index===run+4){
   const programmeId=(await card()).programmes.find(p=>p.cast?.some(person=>person.personId===entrant(a).personId))?.programmeId;
   assert.ok(programmeId);
   scene("reveal","CONFRONTATION","REVEAL_ATTACKER",a,b,programmeId);
  }
  const exiler=48+2*run,exiled=exiler+1;
  if(index===run+4){
   const programmeId=await start(exiler,exiled);
   scene("ruling","CONFRONTATION","AUTHORITY_MAKES_MATCH",exiler,exiled,programmeId);
   bout("exile",exiler,exiled,{stakes:{kind:"LOSER_LEAVES_TOWN"}});
  }
  if(index===run+7)scene("return","INTERRUPTION","SURPRISE_RETURN",exiled,exiler);
  if(index===6+5*run){
   const first=52+2*run,second=first+1;
   const programmeId=await start(first,second);
   scene("go-home","CONFRONTATION","BUILD_RIVALRY",first,second,programmeId);
   const premium="mpr14-premium-"+run,slotId="premium-decision";
   await withWorldTransaction(context.pool,tx=>tx.query(`INSERT INTO ppw_booking_drafts(
    world_id,draft_id,promotion_id,year,week,status,show_day,venue_id,market_id,booking_class,event_type,event_importance,show_name,ticket_strategy)
    VALUES($1,$2,$3,1,$4,'DRAFT',7,'venue-3','market-3','PREMIUM','MAJOR',84,'Rivalry Special','STANDARD')`,
    [worldId,premium,promotionId,index+1]));
   const draft=assignPerformer(assignPerformer(newEditorMatch(slotId,"SINGLES"),0,0,entrant(first)),1,0,entrant(second));
   draft.winnerSide=0;
   const saved=await saveCardEditorAsActor(context,{...scope,showId:premium,requestId:premium+"-card",
    expectedRevision:(await card()).worldRevision,matches:[{slotId,payload:buildBookedMatch(draft)}],segments:[],runningOrder:[slotId]});
   assert.equal(saved.status,"APPLIED");
   finalePlans.push({showId:premium,programmeId,slotId,payoff:"DECISIVE_MATCH"});
   premiumShows.push(premium);
  }
  if(index===run+8)bout("career",56+2*run,57+2*run,{stakes:{kind:"CAREER_ON_THE_LINE",atRiskSide:"B",confirmed:true}});
  if(index===run+10)bout("mask",60+2*run,61+2*run,{stakes:{kind:"MASK_VS_MASK"}});
  if(index===run+12)bout("hair",64+2*run,65+2*run,{stakes:{kind:"HAIR_VS_HAIR"}});
  if(index===run+14)bout("contender",68+2*run,69+2*run,{contender:"sweep-title-"+run});
  const handA=72+2*run,handB=handA+1;
  if(index===16+2*run){
   const programmeId=await start(handA,handB);
   bout("respect-bout",handA,handB);
   scene("handshake-refused","CONFRONTATION","REFUSED_HANDSHAKE",handA,handB,programmeId,"respect-bout");
  }
  if(index===17+2*run){
   const programmeId=(await card()).programmes.find(p=>p.cast?.some(person=>person.personId===entrant(handA).personId))?.programmeId;
   assert.ok(programmeId);
   bout("respect-rematch",handA,handB);
   scene("handshake-accepted","CELEBRATION","RESPECT_HANDSHAKE",handA,handB,programmeId,"respect-rematch");
   finalePlans.push({showId,programmeId,slotId:"handshake-accepted",payoff:"FINAL_CHAPTER"});
  }
 }
 return {matches,segments,runningOrder,async planFinales(){
  for(const finale of finalePlans){
   const planned=await programmeFinaleAsActor(context,{...scope,...finale,
    expectedRevision:(await card()).worldRevision,requestId:"sweep-finale-"+index});
   assert.equal(planned.status,"APPLIED");
  }
  for(const premium of premiumShows){
   const ready=await markPreparedShowReadyAsActor(context,{...scope,showId:premium,requestId:premium+"-ready",
    expectedRevision:(await card()).worldRevision,confirmReadyToRun:true});
   assert.equal(ready.status,"APPLIED");
  }
 }};
}

export async function verifyRivalrySweep(pool:TransactionPool,worldId:string){
 return withWorldTransaction(pool,async tx=>{
  const [counts]=await tx.query<{weeks:number;blueprints:number;chapters:number;stakes:number;returns:number;reveals:number;commitments:number;handshakes:number;authority:number;goHome:number}>(`
   SELECT
    (SELECT count(*)::int FROM ppw_completed_shows WHERE world_id=$1 AND promotion_id=$2 AND show_id LIKE 'manager-tv-%') AS weeks,
    (SELECT count(DISTINCT p.creative_intent->>'blueprintId')::int
     FROM ppw_programmes p JOIN ppw_programme_resolved_activities a USING(world_id,promotion_id,programme_id)
     WHERE p.world_id=$1 AND p.promotion_id=$2) AS blueprints,
    (SELECT count(*)::int FROM ppw_programme_resolved_activities WHERE world_id=$1 AND promotion_id=$2) AS chapters,
    (SELECT count(*)::int FROM ppw_wrestler_stake_outcomes WHERE world_id=$1 AND promotion_id=$2) AS stakes,
    (SELECT count(*)::int FROM ppw_rivalry_exiles WHERE world_id=$1 AND promotion_id=$2 AND early_return) AS returns,
    (SELECT count(*)::int FROM ppw_rivalry_mystery_attacks WHERE world_id=$1 AND promotion_id=$2 AND revealed_show_id IS NOT NULL) AS reveals,
    (SELECT count(*)::int FROM ppw_story_commitments WHERE world_id=$1 AND promotion_id=$2 AND kind='NUMBER_ONE_CONTENDER') AS commitments,
    (SELECT count(*)::int FROM ppw_completed_show_segments WHERE world_id=$1 AND slot_id LIKE 'handshake-%' AND authored_outcome='HAPPENS') AS handshakes,
    (SELECT count(*)::int FROM ppw_completed_show_segments WHERE world_id=$1 AND slot_id='ruling' AND authored_outcome='HAPPENS') AS authority,
    (SELECT count(*)::int FROM ppw_programme_resolved_activities WHERE world_id=$1 AND promotion_id=$2 AND go_home_faceoff) AS "goHome"
  `,[worldId,promotionId]);
  assert.ok(counts);
  assert.equal(counts.weeks,20);
  assert.equal(counts.blueprints,STORY_BLUEPRINTS.length);
  assert.equal(counts.stakes,6);
  assert.equal(counts.returns,2);
  assert.equal(counts.reveals,2);
  assert.equal(counts.commitments,2);
  assert.equal(counts.handshakes,4);
  assert.equal(counts.authority,2);
  assert.equal(counts.goHome,2);
  const shows=await tx.query<{show_id:string}>(`SELECT show_id FROM ppw_completed_shows
   WHERE world_id=$1 AND promotion_id=$2 AND show_id LIKE 'manager-tv-%' ORDER BY week`,[worldId,promotionId]);
  return {counts,shows:shows.map(show=>show.show_id)};
 });
}
