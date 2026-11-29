import {type TransactionPool,withWorldTransaction} from "../../src/db/transaction.js";

/** Opt-in measurements for matched disposable World replays. */
export function createCertifiedOvernessRecorder(pool:TransactionPool,world:string){
 const highest=new Map<string,number>();
 return async (week:number)=>withWorldTransaction(pool,async tx=>{
  const people=await tx.query<{
   person_id:string;overness:number;career_stage:string;popularity:number;recognition:number;
   stored:boolean;generated_talent:boolean;
  }>(`
   SELECT person_id,COALESCE(overness,COALESCE(popularity,50)*0.55+
    COALESCE(momentum,50)*0.45) AS overness,career_stage,popularity,recognition,
    overness IS NOT NULL AS stored,generated_talent
   FROM ppw_people WHERE world_id=$1 AND status='ACTIVE' ORDER BY person_id
  `,[world]);
  for(const person of people)
   highest.set(person.person_id,Math.max(highest.get(person.person_id)??0,person.overness));
  if(![0,13,52,156].includes(week))return;

  const appearances=await tx.query(`
   SELECT appearance.person_id,count(*)::integer AS shows,
    count(DISTINCT (s.year,s.week))::integer AS weeks
   FROM ppw_show_resolutions r JOIN ppw_completed_shows s USING (world_id,show_id)
   CROSS JOIN LATERAL jsonb_array_elements_text(r.appearance_person_ids) AS appearance(person_id)
   WHERE r.world_id=$1 GROUP BY appearance.person_id ORDER BY appearance.person_id
  `,[world]);
  const breakthroughs=await tx.query(`
   SELECT payload->>'personId' AS person_id,year,week FROM ppw_ledger_events
   WHERE world_id=$1 AND event_type='CAREER_BREAKTHROUGH' ORDER BY year,week,person_id
  `,[world]);
  console.log("Certified overness snapshot",JSON.stringify({week,people:people.map(p=>({
   ...p,peak:highest.get(p.person_id),
  })),appearances,breakthroughs}));
 });
}
