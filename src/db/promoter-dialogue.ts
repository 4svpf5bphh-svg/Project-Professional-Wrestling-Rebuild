import {createHash,randomUUID} from "node:crypto";
import {aiPromotionIdentity,type AiPromotionIdentity} from "../domain/ai-promotion-strategy.js";
import {OWN_WORDS_OPTION,promoterOwnWords,distinctPromoterOpinion,fallbackPromoterLine,promoterChoices,promoterTopicEligible,promoterVoice,promoterWeek,
 PROMOTER_RESPONSE_WEEKS,type PromoterSelection,type PromoterStatement,type PromoterTopic} from "../domain/promoter-dialogue.js";
import {approvedPromoterCharacter} from "../domain/universe-content-mapping.js";
import {fictionalPromotionOwner} from "./owner-identities.js";
import {publishedShowSql} from "./published-show-sql.js";
import {applyWorldCommand} from "./world-commands.js";
import type {SqlRows} from "./world-operations.js";
import type {TransactionPool} from "./transaction.js";
import {weeklyNewsPrioritySql} from "./weekly-news-priority.js";
import {weekDateRangeSql} from "./week-date-sql.js";

type Scope={worldId:string;year:number;week:number};
type OwnerScope={worldId:string;playerId:string;promotionId:string};
type Publisher={id:string;name:string;human:boolean;ai:boolean;reach:number;work:number;stars:number;risk:number};
type TopicRow=PromoterTopic&{kind:string;priority:number}&Record<string,unknown>;
export const publicPromoterStatementSql=(s:string,b:string)=>
 `CASE WHEN ${b}.promoter_copy ? ${s}.statement_id THEN jsonb_set(${s}.statement,'{text}',${b}.promoter_copy->${s}.statement_id) ELSE ${s}.statement END`;
const topicSql=`SELECT i.story_key AS id,i.year,i.week,i.promotion_id AS "promotionId",
 i.promotion_name AS "promotionName",i.desk,i.title,i.summary,i.show_id AS "showId",
 i.source_kind AS kind,(${weeklyNewsPrioritySql}) AS priority FROM ppw_world_news_items i`;
const ratingTopicSql=`SELECT b.rating_story->>'id' AS id,b.year,b.week,b.rating_story->>'promotionId' AS "promotionId",
 b.rating_story->>'promotionName' AS "promotionName",'OFFICIAL' AS desk,b.rating_story->>'title' AS title,
 b.rating_story->>'summary' AS summary,NULL::text AS "showId",'RATINGS' AS kind,85 AS priority
 FROM ppw_weekly_world_editorial b JOIN ppw_worlds w USING(world_id)
 WHERE b.world_id=$1 AND b.year=$2 AND b.week=$3 AND b.rating_story->>'id'=$4 AND ${publishedShowSql("b","w")}`;
const hasText=(value:unknown,max:number):value is string=>typeof value==="string"&&!!value.trim()&&value.length<=max;
const variation=(parts:string[])=>createHash("sha256").update(JSON.stringify(parts)).digest().readUInt32BE(0);
function style(owner:Publisher):AiPromotionIdentity{
 return aiPromotionIdentity({riskTolerance:owner.risk,matchQualityPreference:owner.work,starPreference:owner.stars});
}
function topic(row:TopicRow):PromoterTopic{
 const {kind:_,priority:__,...source}=row;
 return {...source,title:source.title.slice(0,160),summary:source.summary.slice(0,200)};
}

export async function confirmPromoterStatement(pool:TransactionPool,scope:OwnerScope,choice:PromoterSelection){
 const {year,week,storyId,targetId,parentId,option,text,revision,bookingWeek,requestId}=choice;
 if(![scope.worldId,scope.playerId,scope.promotionId,storyId,targetId,requestId].every(id=>hasText(id,200))||
  !Number.isSafeInteger(year)||year<1||!Number.isSafeInteger(week)||week<1||week>52||
  !Number.isSafeInteger(bookingWeek)||bookingWeek<0||
  !Number.isInteger(option)||option<0||option>OWN_WORDS_OPTION||
  option===OWN_WORDS_OPTION&&promoterOwnWords(text)!==text||!hasText(text,600)||
  parentId!==null&&!hasText(parentId,200)||targetId===scope.promotionId)
  throw Error("Choose a public promoter statement");
 const command={
  ...scope,requestId,expectedRevision:revision,requiresOpenWeek:true,commandType:"CONFIRM_PROMOTER_STATEMENT",
  rebaseInBookingWeek:bookingWeek,
  execute:async(tx:SqlRows)=>{
   const [owner]=await tx.query<{year:number;week:number;name:string;author:string;owner_id:string;target:string}>(`
    SELECT w.year,w.week,p.name,coalesce(profile.display_name,'Promotion owner') AS author,
     c.public_owner_id::text AS owner_id,rival.name AS target
    FROM ppw_worlds w JOIN ppw_promotion_controls c USING(world_id)
    JOIN ppw_memberships m ON m.world_id=c.world_id AND m.player_id=c.player_id AND m.status='ACTIVE'
    JOIN ppw_promotions p ON p.world_id=c.world_id AND p.promotion_id=c.promotion_id AND p.lifecycle='ACTIVE'
    JOIN ppw_promotions rival ON rival.world_id=w.world_id AND rival.promotion_id=$4 AND rival.lifecycle='ACTIVE'
    LEFT JOIN ppw_player_profiles profile ON profile.player_id=c.player_id
    WHERE w.world_id=$1 AND c.player_id=$2 AND c.promotion_id=$3 AND c.active`,
    [scope.worldId,scope.playerId,scope.promotionId,targetId]);
   if(!owner)throw Error("Owner permission required");
   const current=promoterWeek(owner.year,owner.week),age=current-promoterWeek(year,week);
   if((await tx.query(`SELECT FROM ppw_media_plays WHERE world_id=$1 AND promotion_id=$2 AND played_week=$3`,
    [scope.worldId,scope.promotionId,current])).length)throw Error("Your promotion already made its media play this week");
   if(current!==bookingWeek||age<1||age>PROMOTER_RESPONSE_WEEKS)throw Error("This public topic has expired");
   let source:PromoterTopic;
   let parent:PromoterStatement|null=null;
   const p=[scope.worldId,year,week,parentId??storyId];
   if(parentId){
    const [row]=await tx.query<{statement:PromoterStatement}>(`
     SELECT ${publicPromoterStatementSql("s","b")} AS statement
     FROM ppw_promoter_statements s JOIN ppw_worlds w USING(world_id)
     LEFT JOIN ppw_weekly_world_editorial b ON b.world_id=s.world_id AND b.year=s.year AND b.week=s.week
     WHERE s.world_id=$1 AND s.year=$2 AND s.week=$3 AND s.statement_id=$4
      AND s.state='PUBLISHED' AND ${publishedShowSql("s","w")}
      AND NOT EXISTS(SELECT 1 FROM ppw_promoter_statements reply
       WHERE reply.world_id=s.world_id AND reply.state='PUBLISHED'
        AND reply.statement->'parent'<>'null'::jsonb AND reply.statement#>>'{parent,id}'=s.statement_id)`,p);
    parent=row?.statement??null;
    if(!parent||parent.targetId!==scope.promotionId||parent.promotionId!==targetId||
     parent.source.id!==storyId)throw Error("This public reply is unavailable");
    source=parent.source;
   }else{
    const [row]=await tx.query<TopicRow>(`
     ${topicSql} JOIN ppw_worlds w USING(world_id)
     WHERE i.world_id=$1 AND i.year=$2 AND i.week=$3 AND i.story_key=$4 AND ${publishedShowSql("i","w")}
     UNION ALL ${ratingTopicSql} LIMIT 1`,p);
    if(!row||row.promotionId!==targetId||!promoterTopicEligible(row.kind,row.id,row.desk))
     throw Error("Choose a published story about that rival");
    source=topic(row);
   }
   const targetName=parent?.promotionName??source.promotionName;
   const picked=option===OWN_WORDS_OPTION?{label:"In their own words",text}:promoterChoices(source,targetName,parent)[option]!;
   if(picked.text!==text)throw Error("The public preview changed");
   const id="owner-"+randomUUID();
   const statement:PromoterStatement={
    id,year:owner.year,week:owner.week,threadId:parent?.threadId??id,
    authorType:"HUMAN",ownerId:owner.owner_id,promotionId:scope.promotionId,promotionName:owner.name,
    authorName:owner.author,targetId,targetName,source,
    parent:parent&&{id:parent.id,authorName:parent.authorName,text:parent.text},text,stance:picked.label,
   };
   const inserted=await tx.query(`
    INSERT INTO ppw_promoter_statements(world_id,statement_id,year,week,promotion_id,author_player_id,state,statement)
    VALUES($1,$2,$3,$4,$5,$6,'PENDING',$7::jsonb) ON CONFLICT DO NOTHING RETURNING statement_id`,
    [scope.worldId,id,owner.year,owner.week,scope.promotionId,scope.playerId,JSON.stringify(statement)]);
   if(!inserted.length)throw Error("You already confirmed a public statement this week");
   return {id,text,year:owner.year,week:owner.week};
  },
 };
 return applyWorldCommand(pool,command);
}

export async function publishPromoterWeek(tx:SqlRows,scope:Scope){
 const {worldId,year,week}=scope;
 const index=promoterWeek(year,week);
 const p=[worldId,year,week,Math.max(0,index-4),index-1];
 const [edition]=await tx.query<{owners:Publisher[];topics:TopicRow[];history:PromoterStatement[];human_threads:string[]}>(`
  WITH pending AS (
   SELECT s.statement_id,owner.name,owner.author
   FROM ppw_promoter_statements s LEFT JOIN LATERAL(
    SELECT p.name,coalesce(profile.display_name,'Promotion owner') AS author
    FROM ppw_promotion_controls c
    JOIN ppw_memberships m ON m.world_id=c.world_id AND m.player_id=c.player_id AND m.status='ACTIVE'
    JOIN ppw_promotions p ON p.world_id=c.world_id AND p.promotion_id=c.promotion_id AND p.lifecycle='ACTIVE'
    LEFT JOIN ppw_player_profiles profile ON profile.player_id=c.player_id
    WHERE c.world_id=s.world_id AND c.promotion_id=s.promotion_id AND c.player_id=s.author_player_id AND c.active
   ) owner ON true
   WHERE s.world_id=$1 AND s.year=$2 AND s.week=$3 AND s.state='PENDING'
  ), settled AS (
   UPDATE ppw_promoter_statements s SET state=CASE WHEN p.name IS NULL THEN 'EXPIRED' ELSE 'PUBLISHED' END,
    statement=CASE WHEN p.name IS NULL THEN s.statement ELSE s.statement||
     jsonb_build_object('promotionName',p.name,'authorName',p.author) END
   FROM pending p WHERE s.world_id=$1 AND s.statement_id=p.statement_id
   RETURNING s.state,s.statement->>'threadId' AS thread_id
  ), owners AS (
   SELECT p.promotion_id AS id,p.name,c.player_id IS NOT NULL AS human,
    (p.management_mode='AI' AND c.player_id IS NULL AND p.ai_risk_tolerance IS NOT NULL
      AND p.ai_star_preference IS NOT NULL AND p.ai_match_quality_preference IS NOT NULL) AS ai,
    coalesce(p.media_reach,0) AS reach,p.ai_match_quality_preference AS work,
    p.ai_star_preference AS stars,p.ai_risk_tolerance AS risk
   FROM ppw_promotions p
   LEFT JOIN ppw_promotion_controls c ON c.world_id=p.world_id AND c.promotion_id=p.promotion_id AND c.active
   WHERE p.world_id=$1 AND p.lifecycle='ACTIVE' ORDER BY p.promotion_id LIMIT 128
  ), topics AS (
   SELECT * FROM (${topicSql}
    WHERE i.world_id=$1 AND i.year=$2 AND i.week=$3
     AND (i.source_kind='TITLE' OR i.story_key ~ '^(signing|departure|breakthrough|event|broadcast|tournament|career-opportunity|rumour|wild|followup):')
    ORDER BY priority DESC,i.story_key LIMIT 24
   ) ranked
  ), history AS (
   SELECT ${publicPromoterStatementSql("s","b")} AS statement
   FROM ppw_promoter_statements s
   LEFT JOIN ppw_weekly_world_editorial b ON b.world_id=s.world_id AND b.year=s.year AND b.week=s.week
   WHERE s.world_id=$1 AND s.state='PUBLISHED' AND ${weekDateRangeSql("s","$4","$5")}
   ORDER BY s.year DESC,s.week DESC,s.statement_id LIMIT 16
  )
  SELECT coalesce((SELECT jsonb_agg(to_jsonb(x)) FROM owners x),'[]') AS owners,
   coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.priority DESC,x.id) FROM topics x),'[]') AS topics,
   coalesce((SELECT jsonb_agg(h.statement ORDER BY (h.statement->>'year')::integer DESC,
    (h.statement->>'week')::integer DESC,h.statement->>'id') FROM history h),'[]') AS history,
   coalesce((SELECT jsonb_agg(thread_id) FROM settled WHERE state='PUBLISHED'),'[]') AS human_threads`,p);
 if(!edition)return;
 const {history}=edition;
 const owners=edition.owners.filter(owner=>owner.ai||owner.human);
 const ai=owners.filter(owner=>owner.ai);
 const characters=new Map(ai.map(o=>[o.id,approvedPromoterCharacter(o.id,o.name,"AI",o.human)]));
 const ownerKey=(id:string)=>characters.get(id)?.id??id;
 const samePromoter=(a:Publisher,b:Publisher)=>ownerKey(a.id)===ownerKey(b.id);
 const fresh=edition.topics.filter(t=>promoterTopicEligible(t.kind,t.id,t.desk)&&
  (t.priority>=85||t.id.startsWith("broadcast:clash:")||t.desk==="DIRT"&&t.priority>=30));
 const newStatements:PromoterStatement[]=[];
 const usedTopics=new Set<string>(),usedOwners=new Set<string>(),usedTargets=new Set<string>();
 const repliedThisEdition=new Set(edition.human_threads);
 const recentSpeaker=(id:string)=>history.some(r=>r.authorType==="AI"&&ownerKey(r.promotionId)===ownerKey(id)&&promoterWeek(r.year,r.week)===index-1);
 const recentTarget=(id:string)=>history.filter(r=>r.authorType==="AI"&&r.targetId===id).length;
 const ordinal=(id:string)=>variation([worldId,String(index),id]);
 function add(speaker:Publisher,target:Publisher,source:PromoterTopic,parent:PromoterStatement|null,stance:string){
  const identity=style(speaker),cadence=ordinal(speaker.id);
  const id="ai-"+createHash("sha256").update(JSON.stringify([worldId,index,speaker.id,source.id,parent?.id])).digest("hex").slice(0,24);
  const character=characters.get(speaker.id);
  const authorName=character?.name??fictionalPromotionOwner(speaker.id);
  const lead=parent?"I heard "+parent.authorName+" on "+target.name+". ":
   source.desk==="DIRT"?"I saw the speculation around "+target.name+". ":
   "I saw the coverage of "+target.name+". ";
  const visible=[...newStatements.flatMap(s=>[s.text,...(s.parent?[s.parent.text]:[])]),...(parent?[parent.text]:[])];
  const opinion=character?distinctPromoterOpinion(character.opinions,cadence,visible):undefined;
  const text=opinion?lead+opinion:fallbackPromoterLine(identity,target.name,source,parent,cadence,visible);
  if(!text)return;
  const record:PromoterStatement={
   id,year,week,threadId:parent?.threadId??id,authorType:"AI",ownerId:"ai:"+ownerKey(speaker.id),
   promotionId:speaker.id,promotionName:speaker.name,authorName,targetId:target.id,targetName:target.name,source,
   parent:parent&&{id:parent.id,authorName:parent.authorName,text:parent.text},
   text,stance,
  };
  newStatements.push(record);
  usedTopics.add(source.id);usedOwners.add(ownerKey(speaker.id));usedTargets.add(target.id);
 }
 // A human's published comment gets first refusal. Reply only to the most
 // recent leaf, at most once in this edition and never to this edition.
 for(const prior of [...history].sort((a,b)=>Number(b.authorType==="HUMAN")-Number(a.authorType==="HUMAN")||
  promoterWeek(b.year,b.week)-promoterWeek(a.year,a.week)||a.id.localeCompare(b.id))){
  if(newStatements.length>=1)break;
  const speaker=ai.find(o=>o.id===prior.targetId),target=owners.find(o=>o.id===prior.promotionId);
  if(!speaker||!target||samePromoter(speaker,target)||repliedThisEdition.has(prior.threadId)||history.some(s=>s.parent?.id===prior.id)||
   history.filter(s=>s.threadId===prior.threadId).length>=3||prior.authorType==="AI"&&recentSpeaker(speaker.id))continue;
  add(speaker,target,prior.source,prior,"Reply");
 }
 const ranked=fresh.flatMap(source=>{
  const target=owners.find(o=>o.id===source.promotionId);
  return target?[{source,target}]:[];
 }).sort((a,b)=>{
  const score=({source,target}:typeof a)=>source.priority+Number(target.human)*15-recentTarget(target.id)*12;
  return score(b)-score(a)||ordinal(a.source.id)-ordinal(b.source.id);
 });
 for(const {source,target} of ranked){
  if(newStatements.length>=2)break;
  if(usedTopics.has(source.id)||usedTargets.has(target.id))continue;
  if(source.desk==="DIRT"&&history.some(r=>r.source.desk==="DIRT"&&r.targetId===target.id))continue;
  // An official report can justify a rival's challenge. A rumour only
  // warrants a public response to the speculation and shares that desk.
  const rankedSpeakers=ai.filter(o=>!samePromoter(o,target)&&!usedOwners.has(ownerKey(o.id)))
   .sort((a,b)=>Number(recentSpeaker(a.id))-Number(recentSpeaker(b.id))||
    (Math.abs(a.reach-target.reach)-Math.abs(b.reach-target.reach))*.2+
    (ordinal(a.id)%17)-(ordinal(b.id)%17)||a.id.localeCompare(b.id));
  const speaker=rankedSpeakers.find(o=>!recentSpeaker(o.id))??(source.priority>=95?rankedSpeakers[0]:undefined);
  if(!speaker)continue;
  const stance=source.desk==="DIRT"?"Speculation response":ordinal(source.id)%4===0?"Respect":"Rival take";
  add(speaker,target,topic(source),null,stance);
 }
 if(newStatements.length)await tx.query(`
  INSERT INTO ppw_promoter_statements(world_id,statement_id,year,week,promotion_id,state,statement)
  SELECT $1,x->>'id',$2,$3,x->>'promotionId','PUBLISHED',x
  FROM jsonb_array_elements($4::jsonb) x ON CONFLICT DO NOTHING`,
 [worldId,year,week,JSON.stringify(newStatements)]);
}

export async function readPromoterEditorialSlots(tx:SqlRows,scope:Scope){
 const rows=await tx.query<{statement:PromoterStatement;work:number;stars:number;risk:number}>(`
  SELECT s.statement,p.ai_match_quality_preference AS work,p.ai_star_preference AS stars,p.ai_risk_tolerance AS risk
  FROM ppw_promoter_statements s JOIN ppw_promotions p USING(world_id,promotion_id)
  WHERE s.world_id=$1 AND s.year=$2 AND s.week=$3 AND s.state='PUBLISHED' AND s.author_player_id IS NULL
  ORDER BY s.statement_id LIMIT 2`,[scope.worldId,scope.year,scope.week]);
 return rows.map(row=>({statement:row.statement,
  voice:approvedPromoterCharacter(row.statement.promotionId,row.statement.promotionName,"AI",false)?.voice??
   promoterVoice(aiPromotionIdentity({riskTolerance:row.risk??50,matchQualityPreference:row.work??50,
   starPreference:row.stars??50}),variation([row.statement.promotionId]))}));
}
