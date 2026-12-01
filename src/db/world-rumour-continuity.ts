/** One bounded rumour arc per certified World week, inside the edition's
 * existing transaction and replay seal. Only published show evidence is used. */
import type {SqlRows} from "./world-operations.js";
import type {WorldNewsStory} from "./world-news.js";
import {coversRumourSubject,publicRumourDevelopment,rumourCaseVeracity,rumourFollowup,type RumourCase} from "../domain/wrestling-rumour-cases.js";

export async function continueWorldRumours(tx:SqlRows,worldId:string,year:number,
 week:number,stories:readonly WorldNewsStory[]):Promise<WorldNewsStory[]>{
 const index=(year-1)*52+week-1;
 const next=stories.find(s=>s.desk==="DIRT"&&s.rumourSubject);
 const subject=next?.rumourSubject;
 if(!subject&&!stories.some(s=>s.desk==="OFFICIAL"&&s.rumourSubject))return [...stories];
 const old=await tx.query<RumourCase>(`
  SELECT case_key,origin_week_index,last_followup_week_index,chapter,veracity,
   promotion_id,promotion_name,show_id,headline,subject
  FROM ppw_world_rumour_cases
  WHERE world_id=$1 AND chapter<2 AND subject IS NOT NULL
   AND origin_week_index BETWEEN $2-6 AND $2-1
  ORDER BY origin_week_index DESC,case_key LIMIT 12`,[worldId,index]);
 const alreadyOpen=next&&subject&&old.some(c=>c.promotion_id===next.promotionId&&c.subject&&
  coversRumourSubject(c.subject,subject)&&coversRumourSubject(subject,c.subject));
 const edition=alreadyOpen?stories.filter(s=>s.key!==next.key):[...stories];
 for(const c of old){
  if(c.last_followup_week_index!==null&&c.last_followup_week_index>index-2)continue;
  const evidence=publicRumourDevelopment(c,stories);
  if(!evidence)continue;
  const advanced=await tx.query(`
   UPDATE ppw_world_rumour_cases SET chapter=chapter+1,last_followup_week_index=$3
   WHERE world_id=$1 AND case_key=$2 AND chapter=$4 RETURNING case_key`,
   [worldId,c.case_key,index,c.chapter]);
  if(advanced.length){
   edition.push(rumourFollowup(c,year,week,evidence));
   break;
  }
 }
 if(next&&subject&&!alreadyOpen){
  await tx.query(`
   INSERT INTO ppw_world_rumour_cases(
    world_id,case_key,origin_week_index,chapter,veracity,promotion_id,
    promotion_name,show_id,headline,subject)
   VALUES($1,$2,$3,0,$4,$5,$6,$7,$8,$9::jsonb) ON CONFLICT DO NOTHING`,
   [worldId,next.key,index,rumourCaseVeracity(worldId+":"+next.key),
    next.promotionId,next.promotionName,next.showId,next.title,JSON.stringify(subject)]);
 }
 return edition;
}
