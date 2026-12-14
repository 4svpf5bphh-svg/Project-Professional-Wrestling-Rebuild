/** On-demand owner-only media scrum. Published show facts are revalidated
 * before every answer; a journalist cannot change any settled result.
 */
import type {TransactionPool} from "./transaction.js";
import {withWorldTransaction} from "./transaction.js";
import {withSqlClient} from "./postgres.js";
import {readCompletedShowView} from "./show-results-view.js";
import {premiumScrumQuestions,applyTerraPressQuestions,pressChoices,pressDemandReaction,type ScrumQuestionId} from "../domain/premium-media-scrum.js";
import {publishablePressEditorial} from "../domain/premium-press-editorial.js";
export interface PremiumScrumScope{
 worldId:string;promotionId:string;playerId:string;showId:string;
}
const valid=(x:string)=>typeof x==="string"&&x.length>0&&x.length<=200;
export async function readPremiumScrum(pool:TransactionPool,s:PremiumScrumScope){
 if(!Object.values(s).every(valid))throw new Error("Invalid media session");
 const show=await readCompletedShowView(pool,s,true);
 if(show.bookingClass!=="PREMIUM")throw new Error("Press scrums follow premium events only");
 const {rows,editorial}=await withSqlClient(pool,async tx=>{
  const rows=await tx.query<{
  question_id:ScrumQuestionId|"DISMISSED";answer_index:number;reply_text:string|null}>(`
  SELECT a.question_id,a.answer_index,a.reply_text FROM ppw_premium_media_scrum_answers a
  JOIN ppw_promotion_controls c ON c.world_id=a.world_id
   AND c.promotion_id=a.promotion_id AND c.player_id=a.player_id AND c.active
  WHERE a.world_id=$1 AND a.promotion_id=$2
   AND a.player_id=$3 AND a.show_id=$4
  ORDER BY a.question_id LIMIT 4`,[s.worldId,s.promotionId,s.playerId,s.showId]);
  const editorial=await tx.query<{questions:unknown}>(`SELECT report_json->'pressQuestions' AS questions FROM ppw_ringside_reports
   WHERE world_id=$1 AND promotion_id=$2 AND show_id=$3 AND state='READY' AND (model='gpt-6.1-terra' OR (model='gpt-6.1-sol' AND prompt_version IN ('ringside-v16','ringside-v17')))
    AND report_json ? 'pressQuestions' ORDER BY created_at DESC LIMIT 1`,[s.worldId,s.promotionId,s.showId]);
  return {rows,editorial};
 });
 const questions=applyTerraPressQuestions(show,editorial[0]?.questions);
 const answered=new Map(rows.map(r=>[r.question_id,r]));
 const legacy=rows.some(r=>r.question_id!=="DISMISSED"&&r.reply_text===null);
 return {showId:show.showId,showName:show.showName,
  dismissed:answered.has("DISMISSED"),questions:questions.map(q=>{
   const stored=answered.get(q.id);
   const choices=legacy?q.answers.map(text=>({text,effect:"COMMENT"})):pressChoices(show,q.id);
   const answers=choices.map(c=>c.text);
   if(stored?.reply_text)answers[stored.answer_index]=stored.reply_text;
   return {...q,answers,answerIndex:stored?.answer_index??null,choiceEffects:choices.map(c=>c.effect)};
  })};
}
export async function answerPremiumScrum(pool:TransactionPool,s:PremiumScrumScope,
 questionId:string,answerIndex:number){
 if(!Object.values(s).every(valid))throw new Error("Invalid media session");
 const show=await readCompletedShowView(pool,s,true);
 if(show.bookingClass!=="PREMIUM")throw new Error("Press scrums follow premium events only");
 const question=premiumScrumQuestions(show).find(q=>q.id===questionId);
 if(!question||!Number.isInteger(answerIndex)||answerIndex<0||answerIndex>2)
  throw new Error("Choose a published journalist question and answer");
 return withWorldTransaction(pool,async tx=>{
  const owned=await tx.query<{promotion_id:string}>(`
   SELECT c.promotion_id FROM ppw_promotion_controls c
   JOIN ppw_memberships m ON m.world_id=c.world_id
    AND m.player_id=c.player_id AND m.status='ACTIVE'
   WHERE c.world_id=$1 AND c.promotion_id=$2 AND c.player_id=$3
    AND c.active LIMIT 1 FOR UPDATE OF c`,[s.worldId,s.promotionId,s.playerId]);
  if(owned.length!==1)throw new Error("Owner permission required");
  // Serialise every answer/closure via this owner's existing control row.
  const prior=await tx.query<{question_id:string;answer_index:number;reply_text:string|null}>(`
   SELECT question_id,answer_index,reply_text FROM ppw_premium_media_scrum_answers
   WHERE world_id=$1 AND show_id=$2 AND player_id=$3
   LIMIT 4`,
   [s.worldId,s.showId,s.playerId]);
  if(prior.some(row=>row.question_id==="DISMISSED"))throw new Error("This press conference has ended");
  const previous=prior.find(row=>row.question_id===question.id);
  if(previous){
   if(previous.answer_index!==answerIndex)throw new Error("This answer is already on the record");
   return {questionId:question.id,answerIndex,answer:previous.reply_text??question.answers[answerIndex]!,saved:false};
  }
  const legacy=prior.some(row=>row.reply_text===null);
  const choice=legacy?null:pressChoices(show,question.id)[answerIndex];
  if(!legacy&&!choice)throw new Error("Choose one of the available statements");
  const text=choice?.text??question.answers[answerIndex]!;
  const people=choice?.people??[];
  const existing=await tx.query<{answer_index:number}>(`
   INSERT INTO ppw_premium_media_scrum_answers
    (world_id,promotion_id,show_id,player_id,question_id,answer_index,reply_text,praised_people)
   VALUES($1,$2,$3,$4,$5,$6,$7,$8)
   ON CONFLICT(world_id,show_id,player_id,question_id) DO NOTHING
   RETURNING answer_index`,
   [s.worldId,s.promotionId,s.showId,s.playerId,question.id,answerIndex,legacy?null:text,people.length?people:null]);
  if(existing.length!==1)throw new Error("This answer is already on the record");
   const effect=legacy?pressDemandReaction(show,question.id,answerIndex):choice?.effect==="PROMOTE"?1:0;
   const effectWeek=(show.year-1)*52+show.week;
   const reaction=effect||people.length?await tx.query<{demand_effect:number;praised:number}>(`
    WITH open_week AS MATERIALIZED (
     SELECT world_id FROM ppw_worlds WHERE world_id=$1 AND (year-1)*52+week-1=$5
      AND phase='OPEN' AND next_lock_at>clock_timestamp() FOR UPDATE
    ), demand AS (
     INSERT INTO ppw_press_reactions(world_id,show_id,promotion_id,question_id,effect_week,demand_effect)
     SELECT world_id,$2,$3,$4,$5,$6 FROM open_week
     WHERE $6::smallint<>0 AND ($8::boolean OR NOT EXISTS(
      SELECT 1 FROM ppw_press_reactions prior WHERE prior.world_id=$1 AND prior.show_id=$2 AND prior.promotion_id=$3))
     ON CONFLICT DO NOTHING RETURNING demand_effect
    ), morale AS (
     UPDATE ppw_people person SET morale=least(100,person.morale+2)
     FROM open_week w
     WHERE person.world_id=w.world_id AND person.person_id=ANY($7::text[])
      AND person.status='ACTIVE' AND person.morale<100
      AND EXISTS(SELECT 1 FROM ppw_contracts c WHERE c.world_id=w.world_id AND c.promotion_id=$3
       AND c.person_id=person.person_id AND c.status='SIGNED' AND $5 BETWEEN c.start_week_index AND c.expires_week_index)
      AND NOT EXISTS(SELECT 1 FROM ppw_premium_media_scrum_answers a
       WHERE a.world_id=w.world_id AND a.show_id=$2 AND (a.player_id,a.question_id)<>($9,$4)
        AND person.person_id=ANY(a.praised_people))
     RETURNING person.person_id
    )
    SELECT coalesce((SELECT demand_effect FROM demand),0) AS demand_effect,
     (SELECT count(*)::integer FROM morale) AS praised`,
    [s.worldId,s.showId,s.promotionId,question.id,effectWeek,effect,people,legacy,s.playerId]):[];
   return {questionId:question.id,answerIndex,answer:text,saved:true,
    demandEffect:reaction[0]?.demand_effect??0,praised:reaction[0]?.praised??0};
 });
}

/** Persistent, owner-scoped 'session ended' marker in the existing answer table. */
export async function dismissPremiumScrum(pool:TransactionPool,s:PremiumScrumScope){
 if(!Object.values(s).every(valid))throw new Error("Invalid media session");
 const show=await readCompletedShowView(pool,s,true);
 if(show.bookingClass!=="PREMIUM")throw new Error("Press scrums follow premium events only");
 return withWorldTransaction(pool,async tx=>{
  const owned=await tx.query<{promotion_id:string}>(`
   SELECT c.promotion_id FROM ppw_promotion_controls c
   JOIN ppw_memberships m ON m.world_id=c.world_id
    AND m.player_id=c.player_id AND m.status='ACTIVE'
   WHERE c.world_id=$1 AND c.promotion_id=$2 AND c.player_id=$3
    AND c.active LIMIT 1 FOR UPDATE OF c`,[s.worldId,s.promotionId,s.playerId]);
  if(owned.length!==1)throw new Error("Owner permission required");
  const rows=await tx.query<{question_id:string}>(`
   INSERT INTO ppw_premium_media_scrum_answers
    (world_id,promotion_id,show_id,player_id,question_id,answer_index)
   SELECT c.world_id,c.promotion_id,$4,c.player_id,'DISMISSED',0
   FROM ppw_promotion_controls c
   JOIN ppw_memberships m ON m.world_id=c.world_id
    AND m.player_id=c.player_id AND m.status='ACTIVE'
   WHERE c.world_id=$1 AND c.promotion_id=$2 AND c.player_id=$3 AND c.active
   ON CONFLICT(world_id,show_id,player_id,question_id) DO NOTHING
   RETURNING question_id`,[s.worldId,s.promotionId,s.playerId,s.showId]);
  // A completed press session contributes to World News only AFTER its
  // certified week has been published. Replays never duplicate stories.
  const publishedAnswers=await tx.query<{question_id:ScrumQuestionId|"DISMISSED";
   answer_index:number;reply_text:string|null;display_name:string|null;promotion_name:string}>(`
   SELECT a.question_id,a.answer_index,a.reply_text,profile.display_name,p.name AS promotion_name
   FROM ppw_premium_media_scrum_answers a
   JOIN ppw_promotion_controls c ON c.world_id=a.world_id
    AND c.promotion_id=a.promotion_id AND c.player_id=a.player_id AND c.active
   JOIN ppw_memberships m ON m.world_id=c.world_id
    AND m.player_id=c.player_id AND m.status='ACTIVE'
   JOIN ppw_promotions p ON p.world_id=c.world_id AND p.promotion_id=c.promotion_id
   LEFT JOIN ppw_player_profiles profile ON profile.player_id=a.player_id
   WHERE a.world_id=$1 AND a.promotion_id=$2 AND a.player_id=$3 AND a.show_id=$4
   ORDER BY a.question_id LIMIT 4`,
   [s.worldId,s.promotionId,s.playerId,s.showId]);
  const picked=new Map<ScrumQuestionId,number>();
  for(const a of publishedAnswers){
   if(a.question_id!=="DISMISSED")picked.set(a.question_id,a.answer_index);
  }
  const manager=publishedAnswers[0]?.display_name?.trim()||
   (show.promotionName??"Promotion")+" management";
  const [joint]=await tx.query<{shared:boolean}>(`
   SELECT true AS shared FROM ppw_shared_supershows
   WHERE world_id=$1 AND show_id=$2 AND status='CERTIFIED'
    AND promotion_a<>$3 AND promotion_b=$3`,[s.worldId,s.showId,s.promotionId]);
  const statements=new Map(publishedAnswers.flatMap(row=>row.question_id!=="DISMISSED"&&row.reply_text?
   [[row.question_id,row.reply_text] as const]:[]));
  const articles=publishablePressEditorial(show,manager,picked,{sessionEnded:true,statements});
  for(const article of articles){
   await tx.query(`
    INSERT INTO ppw_world_news_items(world_id,year,week,story_key,desk,certainty,
      promotion_id,promotion_name,show_id,title,summary,source_kind)
    SELECT $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'EVENT'
    WHERE EXISTS(SELECT 1 FROM ppw_world_news_weeks
     WHERE world_id=$1 AND year=$2 AND week=$3)
    ON CONFLICT(world_id,year,week,story_key) DO NOTHING`,[
    s.worldId,show.year,show.week,joint?.shared?article.storyKey+":"+s.promotionId:article.storyKey,article.desk,
    article.certainty,s.promotionId,
    publishedAnswers[0]?.promotion_name??show.promotionName??"Promotion",
    s.showId,article.title,article.summary]);
  }
  if(rows.length)return {dismissed:true,saved:true};
  const stored=await tx.query<{question_id:string}>(`
   SELECT a.question_id FROM ppw_premium_media_scrum_answers a
   WHERE a.world_id=$1 AND a.promotion_id=$2 AND a.player_id=$3
    AND a.show_id=$4 AND a.question_id='DISMISSED'`,
   [s.worldId,s.promotionId,s.playerId,s.showId]);
  if(stored.length!==1)throw new Error("Owner permission required");
  return {dismissed:true,saved:false};
 });
}
