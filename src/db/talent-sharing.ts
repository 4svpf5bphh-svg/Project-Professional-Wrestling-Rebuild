import {incidentRestrictedSql} from "./backstage-incident-availability.js";
import {randomUUID} from "node:crypto";
import {withSqlClient} from "./postgres.js";
import type {TransactionPool} from "./transaction.js";
import {applyWorldCommand} from "./world-commands.js";
import type {SqlRows} from "./world-operations.js";
import {exactHumanPartnershipSql,lockActivePartner,partnerLabel,partnershipActorSql,readHumanPartners,type PartnerScope} from "./human-promotion-partners.js";

const activeStatuses="'PROPOSED','AGREED','ACTIVE'";
type Programme="EXCHANGE"|"EXCURSION"|"INVASION";
const livePactSql=`SELECT pact_id,version,promotion_a,promotion_b,manager_a,manager_b,status,
 approved_a,approved_b,cancellation_by,decision_week,starts_week,ends_week,programme
 FROM ppw_talent_pacts p WHERE world_id=$1 AND status IN (${activeStatuses})
 AND ${exactHumanPartnershipSql("p","p.status='PROPOSED'")}
 AND ${partnershipActorSql("p","$2","$3")}`;
type Pact={pact_id:string;version:number;promotion_a:string;promotion_b:string;manager_a:string;
 manager_b:string;status:"PROPOSED"|"AGREED"|"ACTIVE";approved_a:boolean;approved_b:boolean;
 cancellation_by:"A"|"B"|"BOTH"|null;decision_week:number;starts_week:number;ends_week:number;programme:Programme};
type Term={lender:string;personId:string;dates:number;fee:number;invitedShowId?:string};
type PactAction={kind:"PROPOSE";terms:Term[];weeks:number;programme?:Programme}|
 {kind:"COUNTER";pactId:string;version:number;terms:Term[];weeks:number;programme?:Programme}|
 {kind:"APPROVE"|"WITHDRAW"|"DECLINE"|"CANCEL"|"KEEP";pactId:string;version:number};
const boundedId=(value:unknown):value is string=>typeof value==="string"&&value.length>0&&value.length<=200;

export function parseTalentPactAction(input:unknown):PactAction{
 if(!input||typeof input!=="object")throw Error("Choose a talent sharing action");
 const x=input as Record<string,unknown>;
 if(x.kind!=="PROPOSE"&&(!boundedId(x.pactId)||!Number.isSafeInteger(x.version)||
  Number(x.version)<1))throw Error("Choose the current agreement revision");
 if(x.kind==="PROPOSE"||x.kind==="COUNTER"){
  const programme=x.programme??"EXCHANGE";
  if(!["EXCHANGE","EXCURSION","INVASION"].includes(String(programme)))throw Error("Choose a talent programme");
  if(!Array.isArray(x.terms)||x.terms.length<1||x.terms.length>2||
   !Number.isSafeInteger(x.weeks)||Number(x.weeks)<1||Number(x.weeks)>8||
   x.terms.some(term=>!term||!boundedId(term.lender)||!boundedId(term.personId)||
    !Number.isSafeInteger(term.dates)||term.dates<1||term.dates>4||
    !Number.isSafeInteger(term.fee)||term.fee<0||term.fee>1000000)||
   new Set(x.terms.map(term=>term.lender)).size!==x.terms.length||
   new Set(x.terms.map(term=>term.personId)).size!==x.terms.length||
   (x.terms.length===1&&x.terms[0].fee===0))
   throw Error("Choose a reciprocal exchange or a paid loan, with up to four dates in eight weeks");
  if(programme==="INVASION"&&(x.terms.length!==1||Number(x.weeks)>2||
   x.terms[0].dates!==1||!boundedId(x.terms[0].invitedShowId)))
   throw Error("An invasion needs one guest, an agreed fee and one named show within two weeks");
  if(programme==="EXCURSION"&&(Number(x.weeks)<2||x.terms.some(term=>term.dates<2)))
   throw Error("An excursion needs at least two guest dates in a multi-week term");
  return x as unknown as PactAction;
 }
 if(["APPROVE","WITHDRAW","DECLINE","CANCEL","KEEP"].includes(String(x.kind)))
  return x as unknown as PactAction;
 throw Error("Choose a talent sharing action");
}

export async function readTalentSharing(pool:TransactionPool,scope:PartnerScope){
 return withSqlClient(pool,async tx=>{
  const {own,partner:selected,partners,others}=await readHumanPartners(tx,scope);
  const [programme]=await tx.query<{pact:Pact|null;shows:{id:string;name:string;week:number}[]}>(`
   SELECT (SELECT to_jsonb(pact) FROM (${livePactSql}) pact
     WHERE $5::text IS NULL OR $5 IN (pact.promotion_a,pact.promotion_b)) AS pact,
    coalesce((SELECT jsonb_agg(to_jsonb(show)) FROM (
     SELECT d.draft_id AS id,coalesce(d.show_name,'Weekly TV') AS name,(d.year-1)*52+d.week-1 AS week
     FROM ppw_booking_drafts d WHERE d.world_id=$1 AND d.promotion_id=$2
      AND d.booking_class='REGULAR' AND d.status IN ('DRAFT','SUBMITTED')
      AND (d.year,d.week) BETWEEN (($4+1)/52+1,mod($4+1,52)+1) AND (($4+2)/52+1,mod($4+2,52)+1)
     ORDER BY d.year,d.week,d.draft_id LIMIT 4) show),'[]') AS shows
  `,[scope.worldId,scope.promotionId,scope.playerId,own.week_index,scope.partnerPromotionId??null]);
  const pact=programme?.pact;
  const partner=pact?others.find(r=>r.promotion_id===(pact.promotion_a===own.promotion_id?pact.promotion_b:pact.promotion_a)):selected;
  const terms=pact?await tx.query<{lender:string;personId:string;name:string;dates:number;
   used:number;fee:number;appearanceFee:number;available:boolean;invitedShowId:string|null;invitedShowName:string|null}>(`
   SELECT t.lender,t.person_id AS "personId",s.name,t.appearance_limit AS dates,t.used,
    t.loan_fee::double precision AS fee,t.appearance_fee::double precision AS "appearanceFee",
    t.invited_show_id AS "invitedShowId",invited.show_name AS "invitedShowName",
    c.status='SIGNED' AND $4 BETWEEN c.start_week_index AND c.expires_week_index AND s.status='ACTIVE'
     AND NOT ${incidentRestrictedSql("s.world_id","s.person_id","$4")}
      AND c.appearance_fee=t.appearance_fee
     AND (c.family='EXCLUSIVE' OR c.remaining_dates>0) AND t.used<t.appearance_limit AS available
   FROM ppw_talent_pact_terms t JOIN ppw_people s ON s.world_id=t.world_id AND s.person_id=t.person_id
   JOIN ppw_contracts c ON c.world_id=t.world_id AND c.contract_id=t.contract_id
   LEFT JOIN ppw_booking_drafts invited ON invited.world_id=t.world_id AND invited.draft_id=t.invited_show_id
   WHERE t.world_id=$1 AND t.pact_id=$2 AND t.version=$3 ORDER BY t.lender`,
   [scope.worldId,pact.pact_id,pact.version,own.week_index]):[];
  return {revision:own.revision,weekIndex:own.week_index,open:own.open,
   own:partnerLabel(own),partner:partner?partnerLabel(partner):null,partners:partners.map(partnerLabel),
   hasOtherHumanController:others.length>0,
   partnerAvailable:partner?.available===true,
   invasionShows:programme?.shows??[],pact:pact?{id:pact.pact_id,version:pact.version,status:pact.status,programme:pact.programme,
    approvedYou:pact.promotion_a===own.promotion_id?pact.approved_a:pact.approved_b,
    approvedPartner:pact.promotion_a===own.promotion_id?pact.approved_b:pact.approved_a,
    cancellation:pact.cancellation_by===null?null:
     pact.cancellation_by==="BOTH"?"AGREED":
     (pact.cancellation_by==="A") === (pact.promotion_a===own.promotion_id)?"YOU":"PARTNER",
    decisionWeek:pact.decision_week,startsWeek:pact.starts_week,endsWeek:pact.ends_week,terms}:null};
 });
}

export async function searchPartnerTalent(pool:TransactionPool,scope:PartnerScope,lender:string,search:string){
 if(typeof search!=="string"||search.length>80)throw Error("Invalid wrestler search");
 return withSqlClient(pool,async tx=>{
  const {own,partner}=await readHumanPartners(tx,scope);
  if(lender!==own.promotion_id&&partner?.promotion_id!==lender)
   throw Error("Choose either human promotion");
  return tx.query<{personId:string;name:string}>(`
   SELECT s.person_id AS "personId",s.name FROM ppw_people s
   WHERE s.world_id=$1 AND s.status='ACTIVE' AND position(lower($3) in lower(s.name))>0
    AND EXISTS(SELECT 1 FROM ppw_contracts c WHERE c.world_id=s.world_id
     AND c.person_id=s.person_id AND c.promotion_id=$2 AND c.status='SIGNED'
     AND $4 BETWEEN c.start_week_index AND c.expires_week_index
     AND (c.family='EXCLUSIVE' OR c.remaining_dates>0))
   ORDER BY s.name,s.person_id LIMIT 30`,[scope.worldId,lender,search,own.week_index]);
 });
}

export async function changeTalentPact(pool:TransactionPool,scope:PartnerScope&{
 requestId:string;expectedRevision:number;action:unknown;
}){
 const action=parseTalentPactAction(scope.action);
 return applyWorldCommand(pool,{...scope,requiresOpenWeek:true,commandType:"CHANGE_TALENT_PACT",
  execute:async tx=>{
   const {own,partner:selected,partners}=await readHumanPartners(tx,scope);
   const world=scope.worldId,week=own.week_index;
   const [pact]=await tx.query<Pact>(livePactSql,[world,scope.promotionId,scope.playerId]);
   const partner=action.kind==="PROPOSE"?selected:
    partners.find(p=>pact&&p.promotion_id===(pact.promotion_a===own.promotion_id?pact.promotion_b:pact.promotion_a));
   if(!partner||(scope.partnerPromotionId&&partner.promotion_id!==scope.partnerPromotionId))
    throw Error("Choose an active human partner");
   await lockActivePartner(tx,scope,partner);
   if(action.kind!=="PROPOSE"&&(!pact||pact.pact_id!==action.pactId||pact.version!==action.version))
    throw Error("The agreement revision has changed. Reopen Promoter Relations");
   if(action.kind==="PROPOSE"||action.kind==="COUNTER"){
    if(action.kind==="PROPOSE"?pact!==undefined:pact?.status!=="PROPOSED")
     throw Error("Only a pending proposal can be countered");
    if(action.terms.some(t=>![own.promotion_id,partner.promotion_id].includes(t.lender)))
     throw Error("Only the two human promotions can exchange talent");
    const programme=action.programme??"EXCHANGE";
    const terms=await tx.query<{lender:string;person_id:string;contract_id:string;appearance_fee:string;dates:number;fee:number;invited_show_id:string|null}>(`
     SELECT term.lender,term.person_id,c.contract_id,c.appearance_fee,term.dates,term.fee,term.invited_show_id
     FROM jsonb_to_recordset($2::jsonb) term(lender text,person_id text,dates smallint,fee bigint,invited_show_id text)
     JOIN ppw_people s ON s.world_id=$1 AND s.person_id=term.person_id AND s.status='ACTIVE'
     JOIN LATERAL (SELECT c.contract_id,c.appearance_fee FROM ppw_contracts c
      WHERE c.world_id=s.world_id AND c.person_id=s.person_id AND c.promotion_id=term.lender
       AND c.founding_home_contract_id IS NULL
       AND c.status='SIGNED' AND c.start_week_index<=$3 AND c.expires_week_index>=$4
       AND (c.family='EXCLUSIVE' OR c.remaining_dates>=term.dates)
       AND term.fee<=greatest(5000::bigint,3*c.appearance_fee)
       AND NOT EXISTS(SELECT 1 FROM ppw_contracts other WHERE other.world_id=c.world_id
        AND other.person_id=c.person_id AND other.promotion_id<>c.promotion_id AND other.status='SIGNED'
        AND other.family='EXCLUSIVE' AND other.start_week_index<=$4 AND other.expires_week_index>=$3)
      ORDER BY (c.family='EXCLUSIVE') DESC,c.expires_week_index DESC,c.contract_id LIMIT 1) c ON true
     WHERE term.invited_show_id IS NULL OR EXISTS(SELECT FROM ppw_booking_drafts invited
      WHERE invited.world_id=s.world_id AND invited.draft_id=term.invited_show_id AND invited.booking_class='REGULAR'
       AND invited.status IN ('DRAFT','SUBMITTED') AND invited.promotion_id=CASE WHEN term.lender=$5 THEN $6 ELSE $5 END
       AND (invited.year-1)*52+invited.week-1 BETWEEN $3 AND $4
       AND (invited.promotion_id=$5 OR EXISTS(SELECT FROM ppw_talent_pact_terms old
        WHERE old.world_id=$1 AND old.pact_id=$7 AND old.version=$8
         AND old.invited_show_id=invited.draft_id AND old.person_id=term.person_id)))
     `,[world,JSON.stringify(action.terms.map(t=>({...t,person_id:t.personId,
      invited_show_id:programme==="INVASION"?t.invitedShowId:null}))),week+1,week+action.weeks,
      own.promotion_id,partner.promotion_id,pact?.pact_id??null,pact?.version??null]);
    if(terms.length!==action.terms.length)throw Error("A wrestler lacks eligible dates for these terms");
    const aFirst=own.promotion_id<partner.promotion_id;
    const [a,b]=aFirst?[own,partner]:[partner,own];
    const id=pact?.pact_id??randomUUID(),version=(pact?.version??0)+1;
    if(pact)await tx.query(`UPDATE ppw_talent_pacts SET status='REPLACED'
     WHERE world_id=$1 AND pact_id=$2 AND version=$3`,[world,id,pact.version]);
    const inserted=await tx.query(`WITH pact AS (
      INSERT INTO ppw_talent_pacts(world_id,pact_id,version,promotion_a,promotion_b,manager_a,
       manager_b,approved_a,approved_b,status,decision_week,starts_week,ends_week,programme)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,NOT $8,'PROPOSED',$9,$9+1,$9+$10,$12)
      ON CONFLICT DO NOTHING RETURNING world_id
     )
     INSERT INTO ppw_talent_pact_terms(world_id,pact_id,version,lender,borrower,person_id,contract_id,
      appearance_limit,appearance_fee,loan_fee,invited_show_id)
     SELECT pact.world_id,$2,$3,t.lender,CASE WHEN t.lender=$4 THEN $5 ELSE $4 END,
      t.person_id,t.contract_id,t.dates,t.appearance_fee,t.fee,t.invited_show_id
     FROM pact CROSS JOIN jsonb_to_recordset($11::jsonb)
      t(lender text,person_id text,contract_id text,dates smallint,appearance_fee bigint,fee bigint,invited_show_id text)
      RETURNING pact_id`,
     [world,id,version,a.promotion_id,b.promotion_id,a.player_id,b.player_id,aFirst,week,action.weeks,
      JSON.stringify(terms),programme]);
    if(!inserted.length)throw Error("The World already has a current talent agreement");
    return {id,version,status:"PROPOSED"};
   }
   if(!pact)throw Error("No current pact");
   const side=pact.promotion_a===own.promotion_id?"A":"B";
   const approved=side==="A"?pact.approved_a:pact.approved_b;
   let status:string=pact.status;
   let cancellation=pact.cancellation_by;
   if(action.kind==="APPROVE"){
    if(pact.status!=="PROPOSED"||approved||pact.decision_week!==week)
     throw Error("Only the other manager can approve this proposal before World Lock");
    status="AGREED";
   }else if(action.kind==="WITHDRAW"||action.kind==="DECLINE"){
    if(pact.status!=="PROPOSED"||approved!==(action.kind==="WITHDRAW"))
     throw Error("This proposal can no longer be withdrawn or declined");
    status="CANCELLED";
   }else{
    if(!["AGREED","ACTIVE"].includes(pact.status))throw Error("No accepted agreement to cancel");
    if(action.kind==="CANCEL"){
     if(cancellation===side||cancellation==="BOTH")throw Error("Cancellation has already been requested");
     if(cancellation===null)cancellation=side;
     else cancellation="BOTH";
    }else {
     if(cancellation!==side)throw Error("Only your own request may be withdrawn");
     cancellation=null;
    }
   }
   await tx.query(`UPDATE ppw_talent_pacts SET status=$4,
    approved_a=approved_a OR ($5='A' AND $6),approved_b=approved_b OR ($5='B' AND $6),
    cancellation_by=$7 WHERE world_id=$1 AND pact_id=$2 AND version=$3`,
    [world,pact.pact_id,pact.version,status,side,action.kind==="APPROVE",cancellation]);
   return {id:pact.pact_id,version:pact.version,status};
  }});
}

export async function advanceTalentPactAtLock(tx:SqlRows,worldId:string,week:number){
 await tx.query(`UPDATE ppw_talent_pacts p SET status=CASE
   WHEN NOT (${exactHumanPartnershipSql("p","p.status='PROPOSED'")}) THEN 'INVALID'
   WHEN cancellation_by='BOTH' AND status='AGREED' THEN 'CANCELLED'
   WHEN status='PROPOSED' OR ends_week<$2 THEN 'EXPIRED'
   WHEN status='AGREED' AND approved_a AND approved_b AND starts_week=$2+1 THEN 'ACTIVE'
   ELSE status END
 WHERE world_id=$1 AND status IN (${activeStatuses}) AND
  (status<>'ACTIVE' OR ends_week<$2 OR NOT (${exactHumanPartnershipSql("p","p.status='PROPOSED'")}))`,[worldId,week]);
}

/** Current-week rights survive Lock and are closed after certification. */
export async function closeTalentPactAfterWeek(tx:SqlRows,worldId:string,week:number){
 await tx.query(`WITH closed AS (
  UPDATE ppw_talent_pacts p SET status=CASE WHEN cancellation_by='BOTH' THEN 'CANCELLED' ELSE 'EXPIRED' END
   WHERE world_id=$1 AND status='ACTIVE' AND (cancellation_by='BOTH' OR ends_week<=$2)
    AND starts_week<=$2
   RETURNING world_id,pact_id,version,programme
 ), development AS (
  SELECT t.person_id,t.lender,count(DISTINCT a.show_id)::integer AS earned
  FROM closed JOIN ppw_talent_pact_terms t USING(world_id,pact_id,version)
  JOIN ppw_talent_pact_appearances a USING(world_id,pact_id,version,lender)
  JOIN ppw_completed_shows completed ON completed.world_id=a.world_id AND completed.show_id=a.show_id
   AND completed.promotion_id=t.borrower
  JOIN ppw_completed_match_report_facts f ON f.world_id=a.world_id AND f.show_id=a.show_id AND f.rating_stars>=3
  JOIN ppw_card_slots slot ON slot.world_id=f.world_id AND slot.draft_id=f.show_id AND slot.slot_id=f.match_id
   AND slot.payload->'participants' @> jsonb_build_array(jsonb_build_object('personId',t.person_id))
  WHERE closed.programme='EXCURSION'
  GROUP BY t.person_id,t.lender
 ), graduated AS (
  UPDATE ppw_people p SET
   match_craft=least(100,p.match_craft+least(1.2,development.earned*.4)),
   momentum=CASE WHEN development.earned>=2 AND p.momentum IS NOT NULL THEN least(100,p.momentum+2) ELSE p.momentum END
  FROM development WHERE p.world_id=$1 AND p.person_id=development.person_id
   AND p.status IN ('ACTIVE','INJURED') AND p.match_craft IS NOT NULL
  RETURNING p.person_id,development.lender,development.earned
 )
 INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
 SELECT $1,$2::integer/52+1,mod($2::integer,52)+1,'TALENT_EXCURSION_RETURN',
  jsonb_build_object('promotionId',lender,'personId',person_id,'certifiedDates',earned)
 FROM graduated`,[worldId,week]);
}

/** The admitted right belongs to one current-week event and one named,
 * signed contract. Resolved events retain their original right on replay. */
export function guestRightSql(contract:string,borrower:string,week:string,show?:string){
 return `SELECT t.pact_id,t.version,t.lender,t.loan_fee,t.appearance_limit-t.used AS remaining,
   pact.programme='INVASION' AS invasion
  FROM ppw_talent_pacts pact JOIN ppw_talent_pact_terms t USING(world_id,pact_id,version)
  WHERE ${contract}.founding_home_contract_id IS NULL
   AND pact.world_id=${contract}.world_id AND pact.status='ACTIVE'
   AND ${week} BETWEEN pact.starts_week AND pact.ends_week AND t.borrower=${borrower}
   AND t.lender=${contract}.promotion_id AND t.person_id=${contract}.person_id
   AND t.contract_id=${contract}.contract_id AND t.appearance_fee=${contract}.appearance_fee
   AND (t.invited_show_id IS NULL OR ${show?`t.invited_show_id=${show}`:`EXISTS(SELECT FROM ppw_booking_drafts invited
    WHERE invited.world_id=t.world_id AND invited.draft_id=t.invited_show_id
     AND (invited.year-1)*52+invited.week-1=${week})`})
   AND (t.used<t.appearance_limit${show? ` OR EXISTS(SELECT 1 FROM ppw_talent_pact_appearances x
    WHERE x.world_id=t.world_id AND x.show_id=${show} AND x.pact_id=t.pact_id
     AND x.version=t.version AND x.lender=t.lender)`:""})
   AND ${exactHumanPartnershipSql("pact")}`;
}

export function guestRightExistsSql(contract:string,borrower:string,week:string,show?:string){
 return `EXISTS(${guestRightSql(contract,borrower,week,show)})`;
}

export async function settleGuestAppearance(tx:SqlRows,s:{worldId:string;showId:string;
 promotionId:string;year:number;week:number},guest:{pact_id:string;version:number;lender:string;loan_fee:string|number}){
 const applied=await tx.query(`
 WITH filed AS (
  INSERT INTO ppw_talent_pact_appearances(world_id,show_id,pact_id,version,lender)
  VALUES($1,$2,$3,$4,$5) RETURNING world_id,pact_id,version,lender
 ), date_used AS (
  UPDATE ppw_talent_pact_terms t SET used=t.used+1 FROM filed f
  WHERE (t.world_id,t.pact_id,t.version,t.lender)=(f.world_id,f.pact_id,f.version,f.lender)
  RETURNING t.loan_fee
 ), paid AS (
  UPDATE ppw_promotions p SET cash=p.cash+CASE WHEN p.promotion_id=$5 THEN u.loan_fee ELSE -u.loan_fee END
  FROM date_used u WHERE p.world_id=$1 AND p.promotion_id IN ($5,$6) AND u.loan_fee>0
  RETURNING p.promotion_id,u.loan_fee
 ), ledger AS (
  INSERT INTO ppw_ledger_events(world_id,year,week,event_type,payload)
  SELECT $1,$7,$8,'TALENT_SHARING_FEE',jsonb_build_object('showId',$2::text,
   'promotionId',promotion_id,'amount',CASE WHEN promotion_id=$5 THEN loan_fee ELSE -loan_fee END)
  FROM paid
 )
 SELECT loan_fee FROM date_used`,
 [s.worldId,s.showId,guest.pact_id,guest.version,guest.lender,s.promotionId,s.year,s.week]);
 if(applied.length!==1)throw Error("Guest appearance could not be settled");
}
