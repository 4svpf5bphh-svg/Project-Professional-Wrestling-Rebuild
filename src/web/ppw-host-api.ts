import {advancePreparation} from "../db/founding-preparation.js";
import {publishedShowSql} from "../db/published-show-sql.js";
/** Vercel Node function adapter: session and World selection are server-owned.
 * Does NOT create or migrate Worlds, start a scheduler or connect to old Neon.
 * Single small connection pool reused within each warm function instance.
 */
import {postgresPool} from "../db/postgres.js";
import {requireIsolatedPreviewHost} from "../domain/preview-host-isolation.js";
import {mainWorldEnabled,manualPlaytestEnabled,aiBenchmarkPreviewOperatorEnabled} from "../domain/manual-playtest-permission.js";
import {loadRingsideCommentary,generateGroqReview,inspectRingsidePrompt,inspectRingsideFixture,evaluateRingsideFixtureDraft,type FixtureEditorialProvider,
 RingsideGenerationError,type RingsideGenerationTrace} from "../db/ringside-commentary.js";
import {openAiIncentiveRoute} from "../domain/openai-incentive-policy.js";
import {paidPreviewEnabled,OPENAI_PREVIEW_MODEL,liveRingsideProvider} from "../db/openai-editorial-preview.js";
import {RINGSIDE_PROMPT_VERSION} from "../domain/ringside-editorial.js";
import {groqResponseUsage} from "../domain/ai-director.js";
import {getWrestlingBenchmark,assessWrestlingBenchmark,WRESTLING_BENCHMARKS}
 from "../domain/wrestling-ai-benchmark.js";
import {POSTSHOW_VOICE_SCENARIOS,getPostShowVoiceBenchmark}
 from "../domain/postshow-voice-lab.js";
import {generatePostShowVoiceCopy,
 type ShortformVoiceDiagnostic} from "../db/postshow-voice-batches.js";
import {saveShortformVoiceLabRun,readShortformVoiceLabRuns}
 from "../db/postshow-voice-lab.js";
import {DEFAULT_RINGSIDE_SETTINGS} from "../domain/ringside-settings.js";
import {readAiLabDashboard,readAiLabReview,saveAiLabPreview,saveAiLabFeedback,
 saveAiLabFailure,type AiLabErrorCode} from "../db/ai-quality-lab.js";
import {readRingsideMemory} from "../db/ringside-continuity.js";
import {readLiveEditorialDiagnostics} from "../domain/live-editorial-diagnostics.js";
import {geminiEditorialConfig} from "../domain/gemini-editorial-policy.js";
import {readCompletedShowView} from "../db/show-results-view.js";
import {withSqlClient} from "../db/postgres.js";
import {planNextWorldResolutionAction} from "../db/world-resolution-pipeline.js";
import {readAdminRingsideSettings,changeAdminRingsideSettings,rearmFailedRingsideReport}
 from "../db/admin-ringside-settings.js";
import {validateRingsideSettings} from "../domain/ringside-settings.js";
import {processWorldUpdate} from "../db/world-updating.js";
import {advancePlaytestWeek,extendPlaytestBooking} from "../db/manual-playtest-week.js";
import {openBookingIfDue,setDailyLock} from "../db/daily-lock.js";
import {runScheduledWorld} from "../db/world-schedule.js";
import {postShowVoiceEnabled} from "../db/postshow-voice-batches.js";
import {readWeeklyWorldEditorialRuns} from "../db/weekly-world-editorial.js";
import {readLegendPilot,armLegendPilot,cancelLegendPilot} from "../db/legend-reveal-pilot.js";
import {readPlaytestKp,grantPlaytestKp} from "../db/admin-kp-playtest.js";
import {normalisePromotionName,getOwnerDisplayName,saveOwnerDisplayName,renameOwnedPromotion}
 from "../db/owner-identities.js";
import {readPremiumScrum,answerPremiumScrum,dismissPremiumScrum} from "../db/premium-media-scrum.js";
import {availablePromotionsAsActor,claimPromotionAsActor,joinWorldAsActor,
 overviewAsActor} from "../api/world-service.js";
import {authenticateWorldAccess,issueWorldInvitation,readInvitationAdministration,redeemWorldInvitation,
 revokeWorldAccess,setWorldCapacity} from "../db/invited-access.js";
import {AccessChanged,readAccessState,retireHostSession,signedAccessPool,signedReadPool,type AccessSession,type AccessState}
 from "../db/world-access-authorization.js";
import {AdmissionError} from "../db/world-admission.js";
import type {PpvPosterStorage} from "./ppv-poster-storage.js";
import {notifyPlayerMove,notifyWorldAdvanced,playerMove} from "../db/phone-notifications.js";
import {pushKeys} from "./web-push.js";
import {handleCardHttp} from "./card-http.js";
import {authenticateInvite,inviteDigest,clearSessionCookie,readSessionCookie,
 requireInviteConfig,sessionCookie,signPlayerSession,verifyPlayerSession,
 type InviteConfig,type PlayerSession} from "./invite-session.js";
import type {WorldApiContext} from "../api/world-service.js";
import type {TransactionPool} from "../db/transaction.js";

const cache:{pool?:TransactionPool;config?:InviteConfig;dbUrl?:string}={};
function runtime(){
 const cfg=cache.config??requireInviteConfig(process.env);
 const url=process.env.DATABASE_URL;
 if(!url)throw new Error("Missing PPW isolated database connection");
 requireIsolatedPreviewHost(process.env,url,cfg.worldId);
 if(!cache.pool||cache.dbUrl!==url){
  cache.pool=postgresPool(url,3).pool;cache.dbUrl=url;
 }
 cache.config=cfg;
 return {cfg,pool:cache.pool};
}
const json=(code:number,body:unknown,headers?:HeadersInit)=>{
 const h=new Headers(headers);h.set("content-type","application/json; charset=utf-8");
 h.set("cache-control","no-store");h.set("x-content-type-options","nosniff");
 h.set("referrer-policy","no-referrer");
 return new Response(JSON.stringify(body),{status:code,headers:h});
};
const denied=()=>json(401,{error:"Sign in required"});
const betaAccessLedger=()=>process.env.PPW_MPR9_ENABLED==="1";
const betaInvitations=()=>betaAccessLedger()&&process.env.PPW_MPR9_ADMISSION_OPEN==="1";
const configuredOwner=(cfg:InviteConfig)=>{
 const id=process.env.PPW_MPR9_OWNER_ID;
 return id&&Object.hasOwn(cfg.accessHashes,id)?id:null;
};
function accessSession(cfg:InviteConfig,playerId:string,generation:number):AccessSession{
 return {worldId:cfg.worldId,playerId,generation,configured:Object.hasOwn(cfg.accessHashes,playerId)};
}
async function hostAccess(pool:TransactionPool,cfg:InviteConfig,actor:AccessSession){
 const owner=configuredOwner(cfg);
 if(betaAccessLedger()&&!owner)throw new Error("Invitation owner is unavailable");
 return withSqlClient(pool,async tx=>{
  let state=await readAccessState(tx,actor);
  if(betaAccessLedger()&&owner&&state&&(!state.managed||!state.owner_id)){
   await tx.query(`INSERT INTO ppw_world_lifecycle(world_id,owner_id) VALUES($1,$2)
    ON CONFLICT (world_id) DO UPDATE SET owner_id=excluded.owner_id WHERE ppw_world_lifecycle.owner_id IS NULL`,
    [actor.worldId,owner]);
   state=await readAccessState(tx,actor);
  }
  if(state?.managed&&(!state.owner_id||state.owner_id!==owner))
   throw new Error("Invitation owner configuration changed");
  return state;
 });
}
// These cold/default reads and commands already have stable round-trip budgets.
const inlineReadMethods=new Set(["notebook","industryNews","business","planner","staff","ratingsChallenges","rivalNight","territoryWar","darkMatch","previewRestructure"]);
const inlineCommandMethods=new Set(["setRightHandGuidance","confirmPromoterStatement","planRoadTrip","chooseWarStipulation","planDarkMatch","callMainEvent","raiseCrowdSign","nameForfeitShow","setSpendingPlan","setFeaturedAct","setSportingGoal",
 "setBoardMandate","signCommercial","requestBroadcastDay","setHouseStyle","setArenaStyle"]);
const invitationId=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
function sameOrigin(req:Request){
 const origin=req.headers.get("origin"),host=req.headers.get("host");
 if(!origin||!host)return false;
 try{return new URL(origin).origin===new URL(req.url,origin).origin&&
  new URL(origin).host===host;}
 catch{return false;}
}
const ipBuckets=new Map<string,{count:number;until:number}>();
function allow(key:string,limit:number,windowMs:number){
 const now=Date.now(),current=ipBuckets.get(key);
 if(!current||current.until<=now){
  if(ipBuckets.size>2000)ipBuckets.clear();
  ipBuckets.set(key,{count:1,until:now+windowMs});return true;
 }
 current.count++;return current.count<=limit;
}
function session(req:Request,cfg:InviteConfig){
 const token=readSessionCookie(req);
 return token?verifyPlayerSession(cfg,token):null;
}
function csrf(req:Request,user:PlayerSession){
 const supplied=req.headers.get("x-ppw-csrf");
 return !!supplied&&supplied===user.csrfToken;
}
async function limitedBody(req:Request,maxBytes=4096){
 const declared=Number(req.headers.get("content-length")??"0");
 if(!Number.isSafeInteger(declared)||declared>maxBytes)return null;
 const text=await req.text();
 if(Buffer.byteLength(text)>maxBytes)return null;
 try{const body:unknown=JSON.parse(text);
  return body&&typeof body==="object"&&!Array.isArray(body)?
   body as Record<string,unknown>:null;
 }catch{return null;}
}
export async function handlePpwHostApi(req:Request,posterStorage?:PpvPosterStorage):Promise<Response>{
 let cfg:InviteConfig,pool:TransactionPool;
 try{({cfg,pool}=runtime());}
 catch{return json(503,{error:"Game host not configured"});}
 // Vercel Hobby permits at most twelve function entrypoints.
 // Three protected identity/media routes share one serverless function;
 // its fixed rewrite marker preserves the authoritative original route.
 const routeUrl=new URL(req.url,"https://"+(req.headers.get("host")??"localhost"));
 const sharedRoute=routeUrl.searchParams.get("route");
 const path=routeUrl.pathname==="/api/identity"&&
  (sharedRoute==="profile"||sharedRoute==="promotion-identity"||
   sharedRoute==="media-scrum")
  ?"/api/"+sharedRoute:routeUrl.pathname;
 const get=req.method==="GET",post=req.method==="POST";
 if(!["/api/auth","/api/session","/api/join","/api/claim","/api/card","/api/playtest-week","/api/playtest-booking","/api/results-commentary","/api/admin","/api/admin-preview","/api/profile","/api/promotion-identity","/api/media-scrum"].includes(path))
  return json(404,{error:"Unknown game route"});
 if(!get&&!post&&!(path==="/api/auth"&&req.method==="DELETE"))
  return json(405,{error:"Method not allowed"});
 if(!get&&!sameOrigin(req))return json(403,{error:"Invalid origin"});
 if(path==="/api/auth"&&post){
  const address=req.headers.get("x-real-ip")??"unknown";
  if(!allow("login:"+address,8,15*60_000))
   return json(429,{error:"Too many sign-in attempts"});
  const body=await limitedBody(req);
  if(!body||typeof body.accessCode!=="string")return json(400,{error:"Invalid sign-in"});
  try{
   let playerId:string,generation=0;
   if(typeof body.activationCode==="string"||body.invited===true){
    const account=typeof body.activationCode==="string"
     ?betaInvitations()&&(await hostAccess(pool,cfg,accessSession(cfg,configuredOwner(cfg)??"",0)))?.valid&&await redeemWorldInvitation(pool,cfg.worldId,body.activationCode,body.accessCode)
     :await authenticateWorldAccess(pool,cfg.worldId,body.accessCode);
    if(!account)return json(401,{error:"Invalid or expired invitation or access key"});
    playerId=account.player_id;generation=account.generation;
   }else{
    if(typeof body.playerId!=="string"||!authenticateInvite(cfg,body.playerId,body.accessCode))
      return json(401,{error:"Invalid sign-in"});
    playerId=body.playerId;
   }
   if(!(await hostAccess(pool,cfg,accessSession(cfg,playerId,generation)))?.valid)
    return json(401,{error:"Invalid sign-in"});
   const signed=signPlayerSession(cfg,playerId,Date.now(),generation);
   return json(200,{ok:true},{"set-cookie":sessionCookie(signed.token,cfg)});
  }catch{return json(503,{error:"Sign-in temporarily unavailable"});}
 }
 if(path==="/api/playtest-week"&&get&&req.headers.has("authorization"))return scheduledWorld(req,pool,cfg);
 const user=session(req,cfg);
 if(!user)return denied();
 const access={...accessSession(cfg,user.playerId,user.generation),sessionId:inviteDigest(user.csrfToken)};
 if(path==="/api/auth"&&req.method==="DELETE"){
  if(!csrf(req,user))return json(403,{error:"Invalid session"});
  try{
   await retireHostSession(pool,access,user.expiresAt);
   return json(200,{ok:true},{"set-cookie":clearSessionCookie(cfg)});
  }catch{return json(503,{error:"Sign-out temporarily unavailable"});}
 }
 try{
  if(!betaAccessLedger()){
   const ownerId=configuredOwner(cfg);
   if(path==="/api/session"&&get&&routeUrl.searchParams.get("view")==="revision"){
    if(!allow("session:"+user.playerId,45,60_000))return json(429,{error:"Too many requests"});
    return await signedWorldRevision(signedReadPool(pool,access,ownerId),cfg,user);
   }
   if(path==="/api/results-commentary")
    return await signedResultsCommentary(req,signedReadPool(pool,access,ownerId),cfg,user,post);
   if(path==="/api/card"&&get&&routeUrl.searchParams.get("poster")==="image"){
    let readAccess:{managed:boolean;tenure:string|null}|undefined;
    const guarded=signedReadPool(pool,access,ownerId,state=>{readAccess=state;});
    const response=await signedPosterRequest(req,guarded,cfg,user,routeUrl,posterStorage);
    if(readAccess?.managed&&response.ok){
     const latest=await withSqlClient(pool,tx=>readAccessState(tx,access));
     if(!latest?.valid||latest.tenure_id!==readAccess.tenure)return denied();
    }
    return response;
   }
   if(path==="/api/card"&&post&&!routeUrl.searchParams.has("poster")&&!routeUrl.searchParams.has("portrait")){
    const declared=Number(req.headers.get("content-length")??"0");
    if(Number.isSafeInteger(declared)&&declared<=131072){
     const command=await limitedBody(req.clone(),131072);
     const method=command?.method;
     if(typeof method==="string"&&(inlineReadMethods.has(method)||inlineCommandMethods.has(method))){
      const guarded=inlineCommandMethods.has(method)?signedAccessPool(pool,access,null,ownerId):
       signedReadPool(pool,access,ownerId);
      return await signedCardRequest(req,guarded,cfg,user,posterStorage);
     }
    }
   }
  }
  const initial=await hostAccess(pool,cfg,access);
  if(!initial?.valid)return denied();
  const cardRequest=path==="/api/card"?req.clone():null;
  const result=await handleSignedHost(req,signedAccessPool(pool,access,initial,configuredOwner(cfg)),pool,
   cfg,user,access,initial,routeUrl,path,get,post,posterStorage);
  // Successful departures have already denied the leaving account. The
  // response contains only the acknowledgement and cookie deletion.
  if(path==="/api/join"&&routeUrl.searchParams.get("membership")==="leave")return result;
  if(result.ok){
   const latest=await withSqlClient(pool,tx=>readAccessState(tx,access));
   if(!latest?.valid)return denied();
   // A successful claim or career move changes the requesting tenure itself.
   // Those routes return a command acknowledgement with promotion IDs only.
   if(initial.tenure_id!==latest.tenure_id&&path!=="/api/claim"){
    if(path!=="/api/card")return denied();
    const command=await cardRequest?.json().catch(()=>null) as {method?:string}|null;
    if(command?.method!=="acceptCareerMove")return denied();
   }
  }
  return result;
 }catch(e){
  return e instanceof AccessChanged?denied():json(503,{error:"Session verification temporarily unavailable"});
 }
}

async function handleSignedHost(req:Request,pool:TransactionPool,basePool:TransactionPool,cfg:InviteConfig,
 user:PlayerSession,access:AccessSession,initial:AccessState,routeUrl:URL,path:string,
 get:boolean,post:boolean,posterStorage?:PpvPosterStorage):Promise<Response>{
 const invitationOwner=initial.managed&&initial.owner_id===user.playerId&&access.configured&&user.generation===0;
 const actor:WorldApiContext={pool,actor:{playerId:user.playerId}};
 if(path==="/api/media-scrum"){
  if(!post)return json(405,{error:"POST required"});
  if(!csrf(req,user))return json(403,{error:"Invalid session"});
  if(!allow("media:"+user.playerId,30,60*60_000))
   return json(429,{error:"Press scrum request limit reached"});
  const b=await limitedBody(req);
  if(!b||typeof b.showId!=="string"||typeof b.promotionId!=="string"||
   !b.showId||!b.promotionId||b.showId.length>200||b.promotionId.length>200)
   return json(400,{error:"Invalid premium show"});
  const scope={worldId:cfg.worldId,playerId:user.playerId,
   promotionId:b.promotionId,showId:b.showId};
  try{
   if(b.action==="READ")return json(200,await readPremiumScrum(pool,scope));
   if(b.action==="DISMISS")return json(200,await dismissPremiumScrum(pool,scope));
   if(b.action==="ANSWER"&&typeof b.questionId==="string"&&
    Number.isInteger(b.answerIndex))
    return json(200,await answerPremiumScrum(pool,scope,
     b.questionId,b.answerIndex as number));
   return json(400,{error:"Invalid media scrum request"});
  }catch(e){return json(409,{error:e instanceof Error?e.message:"Media session unavailable"});}
 }
 if(path==="/api/profile"||path==="/api/promotion-identity"){
  if(!post)return json(405,{error:"POST required"});
  if(!csrf(req,user))return json(403,{error:"Invalid session"});
  if(!allow("identity:"+user.playerId,12,60*60_000))
   return json(429,{error:"Too many identity changes"});
  const body=await limitedBody(req);
  if(!body)return json(400,{error:"Invalid identity request"});
  try{
   if(path==="/api/profile"){
    if(body.action!=="SET_NAME")return json(400,{error:"Invalid profile request"});
    return json(200,await saveOwnerDisplayName(pool,user.playerId,body.name));
   }
   if(body.action!=="RENAME"||typeof body.promotionId!=="string")
    return json(400,{error:"Invalid promotion request"});
   return json(200,await renameOwnedPromotion(pool,{
    worldId:cfg.worldId,playerId:user.playerId,
    promotionId:body.promotionId,name:body.name
   }));
  }catch(e){return json(409,{error:e instanceof Error?e.message:"Identity update rejected"});}
 }

 if(path==="/api/admin"||path==="/api/admin-preview"){
  const normalOperator=manualPlaytestEnabled(process.env,cfg.worldId,user.playerId);
  const benchmarkOperator=aiBenchmarkPreviewOperatorEnabled(process.env,
   cfg.worldId,user.playerId);
  if(!normalOperator&&!benchmarkOperator)
   return json(403,{error:"Admin access requires the designated World operator"});
  if(post&&!csrf(req,user))return json(403,{error:"Invalid admin session"});
  if(path==="/api/admin"&&get&&routeUrl.searchParams.get("worldPlan")==="1"){
   if(!normalOperator)return json(403,{error:"World readiness requires the designated World operator"});
   try{
    const {year,week,blockers,ready}=await planNextWorldResolutionAction(pool,cfg.worldId);
    return json(200,{plan:{year,week,blockers,ready}});
   }catch{return json(503,{error:"World readiness is unavailable. Try again."});}
  }
  if(path==="/api/admin"&&get&&routeUrl.searchParams.get("aiLab")){
   const view=routeUrl.searchParams.get("aiLab");
   try{
    if(view==="summary")return json(200,{
     ...await readAiLabDashboard(pool,cfg.worldId,user.playerId),
     scenarios:WRESTLING_BENCHMARKS,
     shortformScenarios:POSTSHOW_VOICE_SCENARIOS,
     shortformRuns:await readShortformVoiceLabRuns(pool,cfg.worldId,user.playerId),
     weeklyWorldRuns:normalOperator?await readWeeklyWorldEditorialRuns(pool,cfg.worldId):[],
     providers:{groq:!!process.env.GROQ_API_KEY,
      openai:paidPreviewEnabled(process.env)}
    });
    if(view==="review"){
     const runId=routeUrl.searchParams.get("runId")??"";
     return json(200,{review:await readAiLabReview(pool,cfg.worldId,user.playerId,runId)});
    }
    return json(400,{error:"Unknown AI lab view"});
   }catch(e){return json(503,{error:e instanceof Error&&e.message.includes("unavailable")?
     "That private AI sample is unavailable":"AI test history is unavailable"});}
  }
  if(path==="/api/admin"&&get){
   try{
    const gemini=geminiEditorialConfig(process.env,cfg.worldId,"RESULTS_FALLBACK")??geminiEditorialConfig(process.env,cfg.worldId,"STAFF_CONSULTATION");
    const [plan,settings,shows,pilot,testKp,aiUsage,geminiUsage]=await Promise.all([
     planNextWorldResolutionAction(pool,cfg.worldId),
     readAdminRingsideSettings(pool,cfg.worldId),
     withSqlClient(pool,tx=>tx.query<{show_id:string;show_name:string|null;year:number;week:number;editorial_diagnostics:unknown}>(`
       SELECT c.show_id,d.show_name,c.year,c.week,
        r.state AS editorial_state,r.attempts AS editorial_attempts,r.model AS editorial_model,
        r.editorial_diagnostics,j.state AS editorial_job_state,
        COALESCE((r.model=$4 AND (r.state='FAILED' OR
         (r.state='PENDING' AND r.claim_until<=now()))) OR
         (r.state='FAILED' AND r.attempts=2),false) AS editorial_retryable
       FROM ppw_completed_shows c JOIN ppw_worlds w ON w.world_id=c.world_id
       JOIN ppw_promotion_controls p ON p.world_id=c.world_id
        AND p.promotion_id=c.promotion_id AND p.player_id=$2 AND p.active
       LEFT JOIN ppw_booking_drafts d ON d.world_id=c.world_id
        AND d.draft_id=c.show_id
       LEFT JOIN ppw_world_update_jobs j ON j.world_id=c.world_id AND j.year=c.year AND j.week=c.week AND j.show_id=c.show_id
       LEFT JOIN LATERAL (
        SELECT r.state,r.attempts,r.model,r.claim_until,r.editorial_diagnostics FROM ppw_ringside_reports r
        WHERE r.world_id=c.world_id AND r.promotion_id=c.promotion_id
         AND r.show_id=c.show_id AND (r.prompt_version=$3 OR
          (r.state='READY' AND r.prompt_version LIKE 'ringside-v%'))
        ORDER BY CASE WHEN r.state='READY' THEN 0 ELSE 1 END,r.created_at DESC
        LIMIT 1
       ) r ON TRUE
       WHERE c.world_id=$1 AND ${publishedShowSql("c","w")}
       ORDER BY c.year DESC,c.week DESC,c.completed_at DESC LIMIT 6`,
       [cfg.worldId,user.playerId,RINGSIDE_PROMPT_VERSION,OPENAI_PREVIEW_MODEL])),
     readLegendPilot(pool,cfg.worldId),
     readPlaytestKp(pool,cfg.worldId,user.playerId),
     withSqlClient(pool,tx=>tx.query<{call_count:number;reserved_tokens:number;
      reported_input_tokens:string;reported_output_tokens:string;
      completed_calls:number;failed_calls:number}>(`
       SELECT call_count,reserved_tokens,reported_input_tokens::text,
        reported_output_tokens::text,completed_calls,failed_calls
       FROM ppw_groq_daily_usage
       WHERE usage_day=timezone('UTC',now())::date`,[])),
     gemini?withSqlClient(pool,tx=>tx.query<{spent_microusd:string;reserved_microusd:string;call_count:number;failed_calls:number;uncertain_calls:number}>(`
       SELECT spent_microusd::text,reserved_microusd::text,call_count,failed_calls,uncertain_calls FROM ppw_gemini_monthly_usage
       WHERE usage_month=date_trunc('month',timezone('UTC',now()))::date`,[])):Promise.resolve([])
    ]);
    return json(200,{plan,settings,shows:shows.map(({editorial_diagnostics,...show})=>
      ({...show,editorial_diagnostics:readLiveEditorialDiagnostics(editorial_diagnostics)})),pilot,testKp,aiUsage:aiUsage[0]??null,
     groqConfigured:!!process.env.GROQ_API_KEY,
     geminiAllowance:gemini?{capMicrousd:gemini.monthlyCapMicrousd,usage:geminiUsage[0]??null}:null,
     openAiPreviewEnabled:paidPreviewEnabled(process.env)});
   }catch(e){
    console.error("Admin read failed",e instanceof Error?e.message:"unknown");
    return json(503,{error:"Admin status unavailable. No World state was changed."});
   }
  }
  if(!post)return json(405,{error:"Admin requires GET or POST"});
  const fixtureDraft=path==="/api/admin-preview"&&routeUrl.searchParams.get("offlineFixture")==="1";
  const body=await limitedBody(req,fixtureDraft?24576:4096);
  if(!body||fixtureDraft&&body.action!=="EVALUATE_FIXTURE_DRAFT")return json(400,{error:"Invalid admin request"});
  if(path==="/api/admin"){
   if(benchmarkOperator&&body.action!=="RATE_AI_LAB_RUN")
    return json(403,{error:"Benchmark preview permits AI quality ratings only"});
   if(!allow("admin-settings:"+cfg.worldId,12,60*60_000))
    return json(429,{error:"Admin settings rate limit reached"});
   if(body.action==="GRANT_PLAYTEST_KP"){
    if(!allow("kp-playtest:"+cfg.worldId+":"+user.playerId,2,60*60_000))
     return json(429,{error:"KP test grant retry limit reached"});
    try{return json(200,await grantPlaytestKp(pool,cfg.worldId,user.playerId));}
    catch(e){return json(409,{error:e instanceof Error?e.message:"KP test credit unavailable"});}
   }
   if(body.action==="ARM_LEGEND_PILOT"||body.action==="CANCEL_LEGEND_PILOT"){
    try{return json(200,body.action==="ARM_LEGEND_PILOT"?
     await armLegendPilot(pool,cfg.worldId,user.playerId):
     await cancelLegendPilot(pool,cfg.worldId,user.playerId));}
    catch(e){return json(409,{error:e instanceof Error?e.message:"Legend pilot rejected"});}
   }
   if(body.action==="RATE_AI_LAB_RUN"){
    if(typeof body.runId!=="string"||body.runId.length>100)
     return json(400,{error:"Choose a recorded AI preview"});
    try{return json(200,await saveAiLabFeedback(pool,cfg.worldId,
     user.playerId,body.runId,{rating:body.rating,flags:body.flags,notes:body.notes}));}
    catch(e){return json(409,{error:e instanceof Error?e.message:
      "AI preview feedback was not saved"});}
   }
   if(body.action!=="SAVE_RINGSIDE"||
      !Number.isSafeInteger(body.expectedVersion)||
      typeof body.settings!=="object")
    return json(400,{error:"Invalid settings update"});
   try{
    const saved=await changeAdminRingsideSettings(pool,cfg.worldId,user.playerId,
     body.settings,body.expectedVersion as number);
    return json(200,{settings:saved});
   }catch(e){return json(409,{error:e instanceof Error?e.message:"Settings rejected"});}
  }
  if(path==="/api/admin-preview"&&body.action==="RETRY_FAILED_RINGSIDE"){
   if(!normalOperator)return json(403,{error:"Retry requires the designated World operator"});
   if(typeof body.showId!=="string"||!body.showId||body.showId.length>200)
    return json(400,{error:"Select a completed show"});
   if(!allow("admin-settings:"+cfg.worldId,12,60*60_000))
    return json(429,{error:"Admin settings rate limit reached"});
   const live=liveRingsideProvider(process.env);
   if(!live.key||openAiIncentiveRoute(process.env,cfg.worldId,"RESULTS").selected)
    return json(503,{error:"The live Ringside retry provider is unavailable"});
   try{
    const rearmed=await rearmFailedRingsideReport(pool,cfg.worldId,user.playerId,body.showId);
    const {status}=await loadRingsideCommentary(pool,{worldId:cfg.worldId,
     playerId:user.playerId,promotionId:rearmed.promotionId,showId:rearmed.showId},
     live.key,fetch,live.provider,"ADMIN_RETRY");
    return json(200,{status});
   }catch(e){return json(409,{error:e instanceof Error?e.message:
    "Failed review retry was not permitted"});}
  }
  if(path==="/api/admin-preview"&&fixtureDraft){
   if(typeof body.benchmarkId!=="string"||typeof body.draft!=="string"||
    !["GROQ","TERRA","GEMINI","SOL"].includes(String(body.provider))||
    Object.keys(body).some(key=>!["action","benchmarkId","draft","provider"].includes(key)))
    return json(400,{error:"Select a synthetic fixture and paste its response"});
   if(!allow("admin-fixture-draft:"+user.playerId,24,60*60_000))
    return json(429,{error:"Too many offline fixture comparisons"});
   const fixture=getWrestlingBenchmark(body.benchmarkId);
   if(!fixture)return json(404,{error:"Unknown wrestling fixture"});
   try{return json(200,evaluateRingsideFixtureDraft(fixture.show,body.provider as FixtureEditorialProvider,body.draft));}
   catch{return json(422,{error:"The draft could not be decoded as a complete fixture response"});}
  }
  // Read-only owner inspector: derives the EXACT first Groq request from
  // certified show data or a named lab fixture. No API key, provider call,
  // token reservation, new World row, or published article mutation.
  if(path==="/api/admin-preview"&&body.action==="INSPECT_PROMPT"){
   if(Object.keys(body).some(key=>!["action","showId","benchmarkId","settings","fixtureProvider"].includes(key))||
    (body.showId!==undefined&&body.benchmarkId!==undefined))
    return json(400,{error:"Choose either a completed show or a known test fixture"});
   const fixtureRequested=body.benchmarkId!==undefined;
   const fixtureProvider=body.fixtureProvider;
   if(fixtureProvider!==undefined&&(!fixtureRequested||!["GROQ","TERRA","GEMINI","SOL"].includes(String(fixtureProvider))))
    return json(400,{error:"Alternate provider export requires a synthetic fixture"});
   if(fixtureRequested?(typeof body.benchmarkId!=="string"||body.benchmarkId.length>80):
    (typeof body.showId!=="string"||!body.showId||body.showId.length>200))
    return json(400,{error:"Select a completed show or a recognised wrestling scenario"});
   if(!fixtureRequested&&!normalOperator)
    return json(403,{error:"Only the World operator can inspect completed shows"});
   if(!allow("admin-inspect:"+user.playerId,24,60*60_000))
    return json(429,{error:"Too many Prompt Inspector requests"});
   try{
    const safeSettings=body.settings===undefined?null:validateRingsideSettings(body.settings);
    const effective=safeSettings?{...safeSettings,version:0}:
     fixtureRequested?DEFAULT_RINGSIDE_SETTINGS:
      await readAdminRingsideSettings(pool,cfg.worldId);
    let show,memory;
    if(fixtureRequested){
     const fixture=getWrestlingBenchmark(body.benchmarkId as string);
     if(!fixture)return json(404,{error:"Unknown wrestling fixture"});
     show=fixture.show;
    }else{
     const promotion=await withSqlClient(pool,tx=>tx.query<{promotion_id:string}>(`
      SELECT c.promotion_id FROM ppw_completed_shows c
      JOIN ppw_promotion_controls p ON p.world_id=c.world_id
       AND p.promotion_id=c.promotion_id AND p.player_id=$2 AND p.active
      JOIN ppw_memberships m ON m.world_id=p.world_id AND m.player_id=p.player_id
       AND m.status='ACTIVE'
      WHERE c.world_id=$1 AND c.show_id=$3 LIMIT 1`,
      [cfg.worldId,user.playerId,body.showId]));
     if(promotion.length!==1)return json(404,{error:"Completed show not available"});
     const scope={worldId:cfg.worldId,playerId:user.playerId,
      promotionId:promotion[0]!.promotion_id,showId:body.showId as string};
     show=await readCompletedShowView(pool,scope,true);
     try{memory=await readRingsideMemory(pool,scope,show);}
     catch{console.warn("Ringside inspector history unavailable; showing card facts");}
    }
    return json(200,{inspection:fixtureProvider?
     inspectRingsideFixture(show,effective,fixtureProvider as FixtureEditorialProvider):
     inspectRingsidePrompt(show,effective,memory,fixtureRequested)});
   }catch(e){
    return json(422,{error:e instanceof Error?e.message:"Could not inspect this show"});
   }
  }
  // A separate fictional 20B voice test is available ONLY to the protected
  // operator of the isolated AI Lab. It never reaches the World publication
  // path, does not create completed shows, and never retries rejected output.
  if(path==="/api/admin-preview"&&body.shortformBenchmarkId!==undefined){
   if(!benchmarkOperator||Object.keys(body).length!==1||
    typeof body.shortformBenchmarkId!=="string"||
    body.shortformBenchmarkId.length>50)
    return json(403,{error:"Protected shortform tests accept fixed fixtures only"});
   if(!allow("admin-preview:"+cfg.worldId,3,60*60_000))
    return json(429,{error:"AI preview limit: three reviews per hour"});
   const fixture=getPostShowVoiceBenchmark(body.shortformBenchmarkId);
   if(!fixture)return json(400,{error:"Unknown fictional voice scenario"});
   const key=process.env.GROQ_API_KEY;
   if(!key)return json(503,{error:"Groq free test key not configured"});
   let providerCalls=0,inputTokens=0,outputTokens=0,reported=true;
   const start=Date.now();
   const meter:typeof fetch=async(url,init)=>{
    providerCalls++;
    let response:Response;
    try{response=await fetch(url,init);}
    catch(e){reported=false;throw e;}
    let usage=null;
    if(response.ok)try{usage=groqResponseUsage(await response.clone().json());}
    catch{/* A provider response need not include usage. */}
    if(usage){inputTokens+=usage.inputTokens;outputTokens+=usage.outputTokens;}
    else reported=false;
    return response;
   };
   let copy=null,code:"NO_ACCEPTED_COPY"|"PROVIDER_ERROR"="NO_ACCEPTED_COPY";
   let diagnostic:ShortformVoiceDiagnostic|null=null;
   try{
    copy=await generatePostShowVoiceCopy(fixture.show,key,meter,pool,
     result=>{diagnostic=result;});
   }catch{
    code="PROVIDER_ERROR";
    diagnostic={category:"PROVIDER_ERROR",news:"MISSING",
     wrestler:"MISSING",roadAgent:"MISSING"};
   }
   const durationMs=Math.min(180000,Date.now()-start);
   const metrics={durationMs,providerCalls,
    inputTokens:providerCalls&&reported?inputTokens:null,
    outputTokens:providerCalls&&reported?outputTokens:null};
   let runId:string|null=null;
   try{
    const saved=await saveShortformVoiceLabRun(pool,{
     worldId:cfg.worldId,playerId:user.playerId,scenarioId:fixture.scenario.id,
     ...metrics,copy,errorCode:copy?undefined:code,diagnostic
    });
    runId=saved.runId;
   }catch{console.warn("Shortform Lab could not save private sample");}
   if(!copy)return json(422,{error:"No verified shortform copy was accepted. "+
    "The existing PPW writing remains the fallback; no World data changed.",
    runId,metrics,code,diagnostic});
   return json(200,{copy,brief:fixture.brief,runId,metrics,diagnostic});
  }
  if(benchmarkOperator&&(typeof body.benchmarkId!=="string"||
    !body.benchmarkId||body.showId!==undefined))
   return json(403,{error:"Benchmark preview permits fixed AI fixtures only"});
  if(!allow("admin-preview:"+cfg.worldId,3,60*60_000))
   return json(429,{error:"AI preview limit: three reviews per hour"});

  const previewProvider=body.previewProvider??"GROQ";
  if(previewProvider!=="GROQ"&&previewProvider!=="OPENAI")
   return json(400,{error:"Unknown AI preview provider"});
  if(previewProvider==="OPENAI"&&!paidPreviewEnabled(process.env))
   return json(403,{error:"Paid API preview is disabled on this server"});
  const providerKey=previewProvider==="OPENAI"?
   process.env.OPENAI_API_KEY:process.env.GROQ_API_KEY;
  if(!providerKey)return json(503,{error:"Selected AI provider is not configured"});
  // Only a named, trusted fixture can bypass completed-show ownership reads.
  // Fixture previews remain guarded by the same operator auth/CSRF/rate limit,
  // AI daily token budget and certified Ringside output validator.
  const fixtureRequested=body.benchmarkId!==undefined;
  if(fixtureRequested&&(typeof body.benchmarkId!=="string"||
   body.benchmarkId.length>80||body.showId!==undefined))
   return json(400,{error:"Choose one recognised wrestling test"});
  const fixture=fixtureRequested?getWrestlingBenchmark(body.benchmarkId as string):null;
  if(fixtureRequested&&!fixture)return json(400,{error:"Unknown wrestling test"});
  if(!fixture&&(typeof body.showId!=="string"||
   body.showId.length>200||!body.showId))
   return json(400,{error:"Choose a completed show"});
  let tracked:null|{
   showId:string;showName:string;model:string;started:number;
   calls:number;input:number;output:number;reported:boolean;
   compatibilityJson:boolean
  }=null;
  try{
   const safeSettings=body.settings?validateRingsideSettings(body.settings):null;
   // Every benchmark uses exactly the same presentation settings except the
   // selected model. Creative settings from a prior playtest cannot bias it.
   const effective=safeSettings?{...safeSettings,version:0}:
    fixture?DEFAULT_RINGSIDE_SETTINGS:
     await readAdminRingsideSettings(pool,cfg.worldId);
   let show, memory;
   if(fixture){
    show=fixture.show;
   }else{
    const promotion=await withSqlClient(pool,tx=>tx.query<{promotion_id:string}>(`
     SELECT c.promotion_id FROM ppw_completed_shows c
     JOIN ppw_promotion_controls p ON p.world_id=c.world_id
      AND p.promotion_id=c.promotion_id AND p.player_id=$2 AND p.active
     WHERE c.world_id=$1 AND c.show_id=$3 LIMIT 1`,
     [cfg.worldId,user.playerId,body.showId]));
    if(promotion.length!==1)return json(404,{error:"Completed show not available"});
    show=await readCompletedShowView(pool,{worldId:cfg.worldId,
     playerId:user.playerId,promotionId:promotion[0]!.promotion_id,
     showId:body.showId as string},true);
    try{memory=await readRingsideMemory(pool,{worldId:cfg.worldId,
     playerId:user.playerId,promotionId:promotion[0]!.promotion_id,
     showId:body.showId as string},show);}
    catch{console.warn("Ringside history unavailable; previewing card facts");}
   }
   // Capture actual provider attempts, including validation retries, failed
   // HTTP requests, and calls that throw before a response is received.
   tracked={showId:show.showId,showName:show.showName??"Completed show",
    model:previewProvider==="OPENAI"?OPENAI_PREVIEW_MODEL:effective.model,
    started:Date.now(),calls:0,input:0,output:0,reported:true,
    compatibilityJson:false};
   const meter=tracked;
   const instrumentedTransport:typeof fetch=async(url,init)=>{
    meter.calls++;
    // Inspect only our own outbound format marker; never store prompts or keys.
    try{
     const outbound=JSON.parse(String(init?.body)) as {response_format?:{type?:string}};
     if(outbound.response_format?.type==="json_object")
      meter.compatibilityJson=true;
    }catch{/* Unreadable request shape remains an upstream error. */}
    let response:Response;
    try{response=await fetch(url,init);}
    catch(error){meter.reported=false;throw error;}
    let usage=null;
    if(response.ok||previewProvider==="OPENAI")try{
     usage=groqResponseUsage(await response.clone().json());}
    catch{/* Provider omitted or changed usage details. */}
    if(usage){meter.input+=usage.inputTokens;meter.output+=usage.outputTokens;}
    else meter.reported=false;
    return response;
   };
   const trace:RingsideGenerationTrace={attempts:[],slotOrigins:[]};
   const review=await generateGroqReview(show,providerKey,instrumentedTransport,
    effective,memory,pool,previewProvider,!!fixture,trace);
   const durationMs=Date.now()-meter.started;
   const benchmark=fixture?assessWrestlingBenchmark(fixture.scenario.id,review):null;
   const recorded=await saveAiLabPreview(pool,{
    worldId:cfg.worldId,playerId:user.playerId,showId:meter.showId,
    showName:meter.showName,provider:previewProvider,model:meter.model,
    durationMs,providerCalls:meter.calls,
    inputTokens:meter.reported?meter.input:null,
    outputTokens:meter.reported?meter.output:null,review,
    terraEditorial:trace.terraEditorial
   });
   tracked=null;
   return json(200,{review,preview:true,labRunId:recorded.runId,trace,
    ...(benchmark?{benchmark}:{}),
    metrics:{durationMs,providerCalls:meter.calls,
     inputTokens:meter.reported?meter.input:null,
     outputTokens:meter.reported?meter.output:null,
     compatibilityJson:meter.compatibilityJson}});
  }catch(e){
   // An invalid model response is meaningful evidence. Save ONLY a fixed,
   // safe error code and measured usage, never rejected prose or raw errors.
   if(tracked){
    const audit=tracked;
    const code:AiLabErrorCode=e instanceof RingsideGenerationError?
     e.code==="PROVIDER_LIMIT"||e.code==="PROVIDER_AUTH"||
     e.code==="PROVIDER_ERROR"||e.code==="FACT_VALIDATION"||
     e.code==="INVALID_OUTPUT"||e.code==="OUTPUT_INCOMPLETE"||e.code==="TIMEOUT"?
      e.code:"UNKNOWN":"UNKNOWN";
    try{await saveAiLabFailure(pool,{
     worldId:cfg.worldId,playerId:user.playerId,showId:audit.showId,
     showName:audit.showName,provider:previewProvider,model:audit.model,
     durationMs:Math.min(180000,Date.now()-audit.started),
     providerCalls:audit.calls,
     inputTokens:audit.reported?audit.input:null,
     outputTokens:audit.reported?audit.output:null,errorCode:code
    });}catch{console.warn("AI Lab could not save failed preview telemetry");}
   }
   console.error("Admin Ringside preview failed",e instanceof Error?e.message:"unknown");
   const safe=e instanceof RingsideGenerationError?e.message:
    "AI editorial failed a factual safety check. No published review was changed.";
   return json(e instanceof RingsideGenerationError&&
    e.code==="PROVIDER_LIMIT"?429:422,{error:safe,
    code:e instanceof RingsideGenerationError?e.code:"FACT_VALIDATION",
    ...(e instanceof RingsideGenerationError&&e.retryAfterSeconds?
      {retryAfterSeconds:e.retryAfterSeconds}:{})});
  }
 }
 if(path==="/api/playtest-booking"){
  if(!manualPlaytestEnabled(process.env,cfg.worldId,user.playerId))
   return json(403,{error:"Only the designated playtest operator can reopen booking"});
  if(!post)return json(405,{error:"POST required"});
  if(!csrf(req,user))return json(403,{error:"Invalid session"});
  if(!allow("reopen:"+cfg.worldId,4,10*60_000))
   return json(429,{error:"Booking extension rate limit reached"});
  const b=await limitedBody(req);
  if(b?.confirm==="SET_DAILY_LOCK"&&typeof b.enabled==="boolean"){
   try{return json(200,await setDailyLock(pool,cfg.worldId,b.enabled));}
   catch(e){return json(409,{error:e instanceof Error?e.message:"The daily lock could not be changed."});}
  }
  if(!b||b.confirm!=="EXTEND_SHARED_BOOKING"||
   !Number.isSafeInteger(b.year)||!Number.isSafeInteger(b.week))
   return json(400,{error:"Confirm the exact shared week"});
  try{return json(200,await extendPlaytestBooking(pool,cfg.worldId,b.year as number,b.week as number));}
  catch{return json(409,{error:"The World must still be open for this week. Refresh Home."});}
 }
 if(path==="/api/playtest-week"){
  if(!manualPlaytestEnabled(process.env,cfg.worldId,user.playerId))
   return json(403,{error:"Only the designated preview operator can advance the test World"});
  if(!post)return json(405,{error:"Only explicit manual action may advance the World"});
  if(!csrf(req,user))return json(403,{error:"Invalid session"});
  if(!allow("manual:"+cfg.worldId,40,10*60_000))
   return json(429,{error:"Wait before continuing World resolution"});
  const b=await limitedBody(req);
  if(b?.confirm==="ADVANCE_PREPARATION"&&(b.week===1||b.week===2)&&Number.isSafeInteger(b.expectedRevision)){
   try{
    const result=await advancePreparation(pool,cfg.worldId,b.week,b.expectedRevision as number);
    if(result.status==="STALE")return json(409,{error:"Preparation changed. Refresh the Control Room."});
    return json(200,{status:"PUBLISHED",steps:[],blockers:[],...result.result});
   }catch{return json(409,{error:"Check both founding claims and refresh the Control Room."});}
  }
  if(!b||b.confirm!=="ADVANCE_SHARED_WORLD"||
   !Number.isSafeInteger(b.year)||!Number.isSafeInteger(b.week))
   return json(400,{error:"Confirm the exact shared World week before advancing"});
  try{
   const scope={worldId:cfg.worldId,year:b.year as number,week:b.week as number};
   return json(200,await advanceSharedWorld(pool,basePool,scope));
  }catch(e){
   const message=e instanceof Error?e.message:"";
   return json(409,{error:/must confirm its regular show/i.test(message)?
    "A human manager has an unfinished current-week show. Review the card before advancing.":
    /already progressed/i.test(message)?
    "The World has moved on. Refresh Home to see the new week.":
    (message?"Resolution halted: "+message.slice(0,220):"Unable to continue the World. Review Admin diagnostics.")});
  }
 }
 if(path==="/api/results-commentary")return signedResultsCommentary(req,pool,cfg,user,post);
 if(path==="/api/card"){
  if(routeUrl.searchParams.has("portrait")){
   if(post&&!csrf(req,user))return json(403,{error:"Invalid session"});
   if(!allow("portrait:"+user.playerId,40,60_000))return json(429,{error:"Too many portrait requests."});
   const {handlePrivatePortrait}=await import("./private-portrait-http.js");
   return handlePrivatePortrait(req,pool,{worldId:cfg.worldId,playerId:user.playerId},routeUrl.searchParams);
  }
  if(routeUrl.searchParams.has("poster"))return signedPosterRequest(req,pool,cfg,user,routeUrl,posterStorage);
  return signedCardRequest(req,pool,cfg,user,posterStorage);
 }
 if(path==="/api/session"&&get){
  if(!allow("session:"+user.playerId,45,60_000))
   return json(429,{error:"Too many requests"});
  try{
   if(routeUrl.searchParams.get("view")==="revision")return await signedWorldRevision(pool,cfg,user);
   let [overview,ownerName]=await Promise.all([
    overviewAsActor(actor,cfg.worldId),
    getOwnerDisplayName(pool,user.playerId)
   ]);
   // The first visit after 8:30pm opens the new week, however late the schedule runs.
   if((overview?.world.bookingOpensEpoch??Infinity)<=(overview?.world.serverEpoch??0)&&await openBookingIfDue(basePool,cfg.worldId))
    overview=await overviewAsActor(actor,cfg.worldId);
   if(!overview)return json(503,{error:"Configured World is unavailable"});
   const options=overview.membership==="ACTIVE"&&!overview.promotion?
    await availablePromotionsAsActor(actor,cfg.worldId,null,40):[];
   // The signed Home projection already contains this manager's unseen reveals.
   const unseenLegendReveal=(overview.promotion?.attention.unseenLegends??0)>0;
   return json(200,{worldId:cfg.worldId,playerId:user.playerId,
    ownerName,csrfToken:user.csrfToken,overview,availablePromotions:options,
    accessGeneration:user.generation,controlTenure:initial.tenure_id,
    ...(initial.managed?{canManageInvitations:invitationOwner,
     canLeaveWorld:user.playerId!==initial.owner_id}:{}),
    unseenLegendReveal,phoneKey:pushKeys(process.env)?.publicKey??null,
    canManualAdvance:manualPlaytestEnabled(process.env,cfg.worldId,user.playerId),
    canAiBenchmark:aiBenchmarkPreviewOperatorEnabled(process.env,
     cfg.worldId,user.playerId)});
  }catch{return json(503,{error:"World data unavailable"});}
 }
 if(path==="/api/join"&&routeUrl.searchParams.has("membership")){
  if(!initial.managed)return json(404,{error:"Invitation management is unavailable"});
  const mode=routeUrl.searchParams.get("membership");
  if(mode!=="manage"&&mode!=="leave")return json(404,{error:"Unknown membership action"});
  if(mode==="manage"&&!invitationOwner)return json(403,{error:"Owner access required"});
  if(mode==="leave"&&user.playerId===initial.owner_id)return json(403,{error:"The World owner must retain access"});
  if(!allow("membership:"+user.playerId,30,60_000))return json(429,{error:"Too many membership requests"});
  try{
   if(mode==="manage"&&get)return json(200,{
    ...await readInvitationAdministration(pool,cfg.worldId,user.playerId,Object.keys(cfg.accessHashes)),
    admissionOpen:betaInvitations(),
   });
   if(!post)return json(405,{error:"POST required"});
   if(!csrf(req,user))return json(403,{error:"Invalid session"});
   const b=await limitedBody(req);
   if(!b)return json(400,{error:"Invalid membership command"});
   if(mode==="leave"){
    if(b.confirm!==true)return json(400,{error:"Confirm before leaving the World"});
    const result=await revokeWorldAccess(basePool,access,{self:true,expectedGeneration:user.generation},access);
    return json(200,result,{"set-cookie":clearSessionCookie(cfg)});
   }
   if((b.action==="REVOKE"||b.action==="FINALIZE")&&typeof b.id==="string"&&
     Number.isSafeInteger(b.generation)&&Number(b.generation)>=0){
    const expectedGeneration=Number(b.generation);
    if(invitationId.test(b.id))
     return json(200,await revokeWorldAccess(basePool,access,{id:b.id,expectedGeneration},access));
    const accountId=b.id.startsWith("account:")?b.id.slice(8):"";
    if(accountId&&Object.hasOwn(cfg.accessHashes,accountId))
     return json(200,await revokeWorldAccess(basePool,access,{accountId,expectedGeneration},access));
   }
   if(!betaInvitations())
    return json(409,{error:"New admissions are paused. Existing managers can keep playing."});
   if(typeof b.requestId!=="string"||!b.requestId||b.requestId.length>200||
     !Number.isSafeInteger(b.expectedRevision)||Number(b.expectedRevision)<0)
    return json(400,{error:"Invalid membership command"});
   const input={worldId:cfg.worldId,playerId:user.playerId,requestId:b.requestId,expectedRevision:Number(b.expectedRevision)};
   if(b.action==="CAPACITY")return json(200,await setWorldCapacity(pool,input,Number(b.capacity)));
   if(b.action==="INVITE"&&typeof b.label==="string")
    return json(200,await issueWorldInvitation(pool,input,{label:b.label}));
   if(b.action==="REISSUE"&&typeof b.id==="string"&&invitationId.test(b.id))
    return json(200,await issueWorldInvitation(pool,input,{id:b.id}));
   return json(400,{error:"Invalid membership action"});
  }catch(e){
   return e instanceof AdmissionError?json(409,{error:e.message}):
    json(409,{error:"Membership action unavailable. Refresh the World and try again."});
  }
 }
 if(path==="/api/join"||path==="/api/claim"){
  if(initial.managed&&!betaInvitations())
   return json(409,{error:"New admissions are paused. Check with the World owner."});
  if(!post)return json(405,{error:"Method not allowed"});
  if(!csrf(req,user))return json(403,{error:"Invalid session"});
  if(!allow("mutation:"+user.playerId,90,60_000))
   return json(429,{error:"Too many requests"});
  const b=await limitedBody(req);
  if(!b||typeof b.requestId!=="string"||b.requestId.length>200||
   !Number.isSafeInteger(b.expectedRevision)||
   (b.expectedRevision as number)<0)
   return json(400,{error:"Invalid command"});
  try{
   if(path==="/api/join")
    return json(200,await joinWorldAsActor(actor,{worldId:cfg.worldId,
     requestId:b.requestId,expectedRevision:b.expectedRevision as number}));
   if(typeof b.promotionId!=="string"||b.promotionId.length>200||!b.promotionId)
    return json(400,{error:"Invalid promotion"});
   if(b.foundingName!==undefined){
    try{normalisePromotionName(b.foundingName);}
    catch(error){return json(400,{error:error instanceof Error?error.message:"Invalid promotion name"});}
   }
   return json(200,await claimPromotionAsActor(actor,{worldId:cfg.worldId,
    promotionId:b.promotionId,requestId:b.requestId,foundingName:b.foundingName,
    expectedRevision:b.expectedRevision as number}));
  }catch(e){
   const message=e instanceof Error?e.message:"";
   if(e instanceof AdmissionError)return json(409,{error:message});
   return json(/revision|conflict|stale/i.test(message)?409:400,
    {error:"World changed or action unavailable. Refresh and review."});
  }
 }
 return json(405,{error:"Method not allowed"});
}


async function signedPosterRequest(req:Request,pool:TransactionPool,cfg:InviteConfig,user:PlayerSession,
 routeUrl:URL,posterStorage?:PpvPosterStorage){
 if(req.method==="POST"&&!csrf(req,user))return json(403,{error:"Invalid session"});
 if(!allow("poster:"+user.playerId,40,60_000))return json(429,{error:"Too many poster requests."});
 try{
  const {handlePpvPoster}=await import("./ppv-poster-http.js");
  const storeId=process.env.PPW_POSTER_BLOB_STORE_ID?.trim();
  const storage=posterStorage??(storeId?
   await (await import("./ppv-poster-storage.js")).vercelPpvPosterStorage(storeId):undefined);
  return await handlePpvPoster(req,pool,{worldId:cfg.worldId,playerId:user.playerId},routeUrl.searchParams,storage);
 }catch(error){
  return error instanceof AccessChanged?denied():json(503,{error:"Poster storage is unavailable. Try again."});
 }
}

/** One bounded step of the shared World, for the operator's button and the daily schedule alike. */
async function advanceSharedWorld(pool:TransactionPool,basePool:TransactionPool,scope:{worldId:string;year:number;week:number}){
 const live=liveRingsideProvider(process.env);
 const editorial=await processWorldUpdate(pool,scope,{
  resultsIncentive:openAiIncentiveRoute(process.env,scope.worldId,"RESULTS"),
  mediaIncentive:openAiIncentiveRoute(process.env,scope.worldId,"MEDIA"),
  dialogueRoutine:geminiEditorialConfig(process.env,scope.worldId,"DIALOGUE"),
  dialogueComplex:openAiIncentiveRoute(process.env,scope.worldId,"DIALOGUE"),
  advice:openAiIncentiveRoute(process.env,scope.worldId,"ADVICE").config,
  terraKey:live.provider==="OPENAI"?live.key:undefined,
  gemini:live.provider==="OPENAI"?geminiEditorialConfig(process.env,scope.worldId,"RESULTS_FALLBACK"):undefined,
  groqKey:postShowVoiceEnabled(process.env,scope.worldId)?process.env.GROQ_API_KEY:undefined});
 if(editorial){
  const keys=editorial.status==="PUBLISHED"?pushKeys(process.env):null;
  if(keys)await notifyWorldAdvanced(basePool,scope.worldId,scope.year,scope.week,keys).catch(()=>0);
  return editorial;
 }
 const result=await advancePlaytestWeek(pool,scope.worldId,scope.year,scope.week,true);
 return result.status==="PUBLISHED"?{...result,status:"LIMIT_REACHED" as const}:result;
}

/** Vercel's schedule calls this between 8pm and 10pm UK time with the deployment's own secret. */
async function scheduledWorld(req:Request,pool:TransactionPool,cfg:InviteConfig):Promise<Response>{
 const secret=process.env.CRON_SECRET;
 if(!secret||secret.length<16||inviteDigest(req.headers.get("authorization")??"")!==inviteDigest("Bearer "+secret))return denied();
 if(!mainWorldEnabled(process.env,cfg.worldId))return json(403,{error:"The daily lock runs only for the main World"});
 try{
  const run=await runScheduledWorld(pool,cfg.worldId,scope=>advanceSharedWorld(pool,pool,scope));
  if(run.status==="BLOCKED")console.warn("Daily World update is waiting",run.year,run.week,run.blockers);
  return json(200,run);
 }catch(e){
  console.error("Daily World update failed",e instanceof Error?e.message:"Unknown error");
  return json(500,{error:"The daily World update did not finish. It will try again."});
 }
}

async function signedWorldRevision(pool:TransactionPool,cfg:InviteConfig,user:PlayerSession){
 const [position]=await withSqlClient(pool,tx=>tx.query<{
  year:number;week:number;revision:string|number;promotion_id:string|null;tenure_id:string|null;
 }>(`SELECT w.year,w.week,w.revision,p.promotion_id,c.tenure_id::text
  FROM ppw_worlds w
  LEFT JOIN ppw_memberships m ON m.world_id=w.world_id AND m.player_id=$2 AND m.status='ACTIVE'
  LEFT JOIN ppw_promotion_controls c ON c.world_id=m.world_id AND c.player_id=m.player_id AND c.active
  LEFT JOIN ppw_promotions p ON p.world_id=c.world_id AND p.promotion_id=c.promotion_id AND p.lifecycle='ACTIVE'
  WHERE w.world_id=$1`,[cfg.worldId,user.playerId]));
 if(!position)return json(503,{error:"Configured World is unavailable"});
 if(!position.promotion_id)return json(403,{error:"Active promotion required"});
 return json(200,{worldId:cfg.worldId,playerId:user.playerId,promotionId:position.promotion_id,
  year:position.year,week:position.week,revision:Number(position.revision),
  accessGeneration:user.generation,controlTenure:position.tenure_id});
}

async function signedResultsCommentary(req:Request,pool:TransactionPool,cfg:InviteConfig,user:PlayerSession,post:boolean){
  if(!post)return json(405,{error:"POST required"});
  if(!csrf(req,user))return json(403,{error:"Invalid session"});
  if(!allow("ringside:"+user.playerId,10,60*60_000))
   return json(429,{error:"Ringside quota reached"});
  const body=await limitedBody(req);
  if(!body||body.worldId!==cfg.worldId||
   typeof body.promotionId!=="string"||!body.promotionId||
   body.promotionId.length>200||typeof body.showId!=="string"||
   !body.showId||body.showId.length>200)return json(400,{error:"Invalid show scope"});
  try{
   const result=await loadRingsideCommentary(pool,{
    worldId:cfg.worldId,playerId:user.playerId,
    promotionId:body.promotionId,showId:body.showId},undefined);
   return json(result.status==="pending"?202:200,result);
  }catch(error){
   return error instanceof AccessChanged?denied():json(404,{error:"No completed show available"});
  }

}

/** Phone notifications follow a saved action. They never delay a failure and
 * never turn a saved action into one. */
async function followWithNotifications(cfg:InviteConfig,user:PlayerSession,command:Record<string,unknown>|null){
 const keys=pushKeys(process.env),pool=cache.pool;
 if(!keys||!pool||!command)return;
 try{
  const move=playerMove(command);
  if(move&&typeof command.promotionId==="string")
   await notifyPlayerMove(pool,{worldId:cfg.worldId,playerId:user.playerId,promotionId:command.promotionId},move,keys);
 }catch{/* A missed notification is not worth a failed action. */}
}
async function signedCardRequest(req:Request,pool:TransactionPool,cfg:InviteConfig,user:PlayerSession,storage?:PpvPosterStorage){
 const copy=pushKeys(process.env)?req.clone():null;
 const response=await handleSignedCard(req,pool,cfg,user,storage);
 if(copy&&response.ok){
  const applied=await response.clone().json().then((value:{status?:unknown})=>value.status!=="STALE").catch(()=>false);
  if(applied)await followWithNotifications(cfg,user,await limitedBody(copy,131072));
 }
 return response;
}
function handleSignedCard(req:Request,pool:TransactionPool,cfg:InviteConfig,user:PlayerSession,storage?:PpvPosterStorage){
 return handleCardHttp(req,{customPosterUploads:!!(process.env.PPW_POSTER_BLOB_STORE_ID?.trim()||storage),
  expectedWorldId:cfg.worldId,authenticate:async()=>({
   context:{pool,actor:{playerId:user.playerId}},csrfToken:user.csrfToken
  }),allowRequest:async()=>allow("card:"+user.playerId,180,60_000)});
}
