import {test,expect} from "@playwright/test";
const now=Date.now()/1000;
const overview={world:{revision:8,name:"Genesis",year:1,week:2,
 phase:"RESOLVING",nextLockEpoch:now-3600,serverEpoch:now},
 membership:"ACTIVE",promotion:{id:"crown",name:"Crown Wrestling",tier:"LOCAL",
 cash:200000,debt:0,lastWeeklyNet:0}};
const settings={model:"openai/gpt-oss-120b",voice:"MARTY",
 detail:"BALANCED",creativity:0.92,reasoning:"low",additionalGuidance:"",version:0};
const aiLabRun={run_id:"00000000-0000-4000-8000-000000000001",
 show_id:"old-show",show_name:"Friday Fire",provider:"GROQ",model:"openai/gpt-oss-120b",
 duration_ms:2150,provider_calls:1,input_tokens:750,output_tokens:320,
 rating:null,flags:[],notes:"",created_at:"2026-11-07 08:00:00+00"};
const aiLabReview={showHeadline:"The bell and the bill",opening:"Some compelling wrestling.",
 closing:"The night earned its reputation.",
 slots:[{slotId:"one",headline:"A hard-fought win",recap:"A proper battle."}]};
const adminData={plan:{year:1,week:2,action:"RESOLVE_DETAILED_SHOWS",blockers:[],
 ready:{phase:"RESOLVING",active:13,regularSubmitted:13,submitted:13,
 cleared:13,certified:null,legacyResolved:13,detailedResolved:8}},
 settings,groqConfigured:true,aiUsage:{call_count:3,reserved_tokens:5500,
  reported_input_tokens:"1800",reported_output_tokens:"700",completed_calls:3,failed_calls:0},
 testKp:{balance:100,granted:false,target:50000},
 shows:[{show_id:"old-show",show_name:"Friday Fire",year:1,week:1}]};
test("owner Admin lives only under Business and exposes audited Groq controls",async({page})=>{
 await page.route("**/api/session",route=>route.fulfill({json:{
 worldId:"genesis",playerId:"operator",csrfToken:"csrf",overview,
 canManualAdvance:true,availablePromotions:[]}}));
 await page.route("**/api/card",route=>route.fulfill({json:overview}));
 let grants=0,ratings=0,historyReads=0;
 await page.route("**/api/admin?aiLab=*",route=>{
  const url=new URL(route.request().url());
  if(url.searchParams.get("aiLab")==="review"){
   expect(url.searchParams.get("runId")).toBe(aiLabRun.run_id);
   return route.fulfill({json:{review:aiLabReview}});
  }
  expect(url.searchParams.get("aiLab")).toBe("summary");
  historyReads++;
  return route.fulfill({json:{
   usage:[{day:"2026-11-07",provider:"GROQ",calls:3,reserved:5500,
    input:"1800",output:"700",failed:0}],
   runs:[aiLabRun],
   scores:[{provider:"GROQ",model:"openai/gpt-oss-120b",
    total:1,reviewed:0,average_score:null}]
  }});
 });
 await page.route("**/api/admin",async route=>{
  if(route.request().method()==="GET")return route.fulfill({json:{
   ...adminData,testKp:{balance:grants?50000:100,granted:grants>0,target:50000}
  }});
  const body=route.request().postDataJSON();
  if(body.action==="GRANT_PLAYTEST_KP"){
   grants++;expect(route.request().headers()["x-ppw-csrf"]).toBe("csrf");
   return route.fulfill({json:{balance:50000,credited:49900,alreadyGranted:false}});
  }
  if(body.action==="RATE_AI_LAB_RUN"){
   ratings++;expect(body).toMatchObject({runId:aiLabRun.run_id,rating:5,
    flags:["TAG_RULES"],notes:"Great personality but fix legal tags"});
   expect(route.request().headers()["x-ppw-csrf"]).toBe("csrf");
   return route.fulfill({json:{saved:true}});
  }
  expect(body).toMatchObject({action:"SAVE_RINGSIDE",expectedVersion:0,
   settings:{model:"openai/gpt-oss-20b",voice:"SATIRE",detail:"LONG"}});
  return route.fulfill({json:{settings:{...body.settings,version:1}}});
 });
 let previewCalls=0;
 await page.route("**/api/admin-preview",route=>{
  previewCalls++;
  expect(route.request().postDataJSON().showId).toBe("old-show");
  return route.fulfill({json:{review:aiLabReview,
   labRunId:aiLabRun.run_id,metrics:{durationMs:2150,providerCalls:1,
    inputTokens:750,outputTokens:320}}});
 });
 await page.goto("/#/home");
 await expect(page.getByRole("button",{name:"Continue resolution"})).toHaveCount(0);
 await page.getByRole("button",{name:"More",exact:true}).click();
 await page.getByRole("dialog",{name:"More"}).getByRole("button",{name:/^Administration,/}).click();
 await expect(page.getByRole("dialog",{name:"More"})
  .getByRole("link",{name:/Admin/})).toBeVisible();
 await page.getByRole("dialog",{name:"More"})
  .getByRole("link",{name:/Admin/}).click();
 await expect(page.getByRole("heading",{name:"Control Room"})).toBeVisible();
 await expect(page.getByText(/Completed shows: 8\/13/)).toBeVisible();
 await expect(page.getByRole("button",{name:"Advance Week"})).toBeVisible();
 await page.getByRole("button",{name:"Playtests"}).click();
 await page.getByRole("button",{name:"Credit 50,000 test KP"}).click();
 await page.getByRole("dialog",{name:"Credit test KP?"}).getByRole("button",{name:"Credit 50,000 test KP",exact:true}).click();
 await expect(page.getByText("Your balance: 50,000 KP")).toBeVisible();
 await expect(page.getByRole("button",{name:"Test credit already claimed"})).toBeDisabled();
 expect(grants).toBe(1);
 await page.getByRole("button",{name:"AI Testing Lab"}).click();
 await expect(page.getByRole("heading",{name:"AI Quality Lab"})).toBeVisible();
 await expect(page.getByText(/Groq today · 3\/40 calls/)).toBeVisible();
 await expect(page.getByText("Groq reported tokens")).toBeVisible();
 expect(historyReads).toBeGreaterThanOrEqual(1);
 await page.getByRole("button",{name:"Read & rate"}).click();
 await expect(page.getByRole("heading",{name:"The bell and the bill"})).toBeVisible();
 await page.getByRole("button",{name:"5 ★"}).click();
 await page.getByRole("button",{name:"Tag rules"}).click();
 await page.getByLabel("Playtest notes").fill("Great personality but fix legal tags");
 await page.getByRole("button",{name:"Save assessment"}).click();
 await expect(page.getByText(/Assessment saved/)).toBeVisible();
 expect(ratings).toBe(1);
 await page.getByRole("button",{name:"Compare",exact:true}).click();
 await expect(page.getByRole("heading",{name:"The bell and the bill"})).toHaveCount(2);
 await expect(page.getByLabel("Preview provider")).toHaveValue("GROQ");
 await expect(page.getByLabel("Preview provider").locator("option")).toHaveCount(1);
 await page.getByLabel("AI model").selectOption("openai/gpt-oss-20b");
 await page.getByLabel("Columnist style").selectOption("SATIRE");
 await page.getByLabel("Review length").selectOption("LONG");
 await page.getByRole("button",{name:"Save Ringside preferences"}).click();
 await expect(page.getByText(/Saved for future Ringside reports/)).toBeVisible();
 await page.getByRole("button",{name:"Preview this style"}).click();
 await expect(page.locator(".ppw-admin-panel").filter({
  has:page.getByRole("heading",{name:"Ringside AI Studio"})
 }).getByRole("heading",{name:"The bell and the bill"})).toBeVisible();
 expect(previewCalls).toBe(1);
});
test("ordinary manager has Game Settings, but cannot discover or access the operator route",async({page})=>{
 await page.route("**/api/session",route=>route.fulfill({json:{
 worldId:"genesis",playerId:"guest",csrfToken:"csrf",overview,
 canManualAdvance:false,availablePromotions:[]}}));
 await page.route("**/api/card",route=>route.fulfill({json:overview}));
 let calls=0;
 await page.route("**/api/admin",route=>{calls++;return route.fulfill({status:403,json:{error:"Not authorised"}});});
 await page.goto("/#/home");
 await page.getByRole("button",{name:"More",exact:true}).click();
 await page.getByRole("dialog",{name:"More"}).getByRole("button",{name:/Administration/}).click();
 await expect(page.getByRole("dialog",{name:"More"})
  .getByRole("link",{name:/Admin/})).toHaveCount(0);
 await page.getByRole("link",{name:"Game Settings",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Game Settings",exact:true})).toBeVisible();
 await expect(page.getByRole("checkbox",{name:"Offer milestone videos"})).toBeVisible();
 expect(calls).toBe(0);
 await page.goto("/#/admin");
 await expect(page).toHaveURL(/#\/home$/);
 expect(calls).toBe(0);
});

test("isolated AI benchmark operator sees the lab, never World or Playtests controls",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.route("**/api/session",route=>route.fulfill({json:{
  worldId:"genesis",playerId:"operator",csrfToken:"csrf",overview,
  canManualAdvance:false,canAiBenchmark:true,availablePromotions:[]}}));
 await page.route("**/api/card",route=>route.fulfill({json:overview}));
 let generalAdminReads=0,labReads=0,previewCalls=0;
 await page.route("**/api/admin?aiLab=*",route=>{
  labReads++;
  return route.fulfill({json:{
   usage:[],runs:[],scores:[],providers:{groq:true,openai:false},
   scenarios:[
    {id:"singles-technical",name:"Singles · technical classic",
     focus:"Good technical singles",expectation:"Accurate clean pin",watchFor:"Invented submission win"},
    {id:"steel-cage",name:"Steel Cage · singles",
     focus:"Wrestling inside a cage",expectation:"The cage affects psychology",
     watchFor:"Invented escape win"}]
  }});
 });
 await page.route("**/api/admin",route=>{
  generalAdminReads++;
  return route.fulfill({status:403,json:{error:"Unexpected general admin request"}});
 });
 await page.route("**/api/admin-preview",route=>{
  const body=route.request().postDataJSON();
  expect(body.benchmarkId,
   "The selected cage fixture must survive the lab's automatic summary refresh").toBe("steel-cage");
  expect(body.previewProvider).toBe("GROQ");
  expect(body.settings.model).toBe(
   previewCalls===0?"openai/gpt-oss-120b":"openai/gpt-oss-20b");
  expect(body.showId).toBeUndefined();
  expect(route.request().headers()["x-ppw-csrf"]).toBe("csrf");
  previewCalls++;
  return route.fulfill({json:{review:aiLabReview,labRunId:aiLabRun.run_id,
   metrics:{durationMs:1750,providerCalls:previewCalls===1?1:2,
    inputTokens:previewCalls===1?800:null,outputTokens:previewCalls===1?400:null,
    compatibilityJson:previewCalls===2},
   benchmark:{certifiedFactsValidated:true,diagnosticCues:[],humanReviewRequired:true}}});
 });
 await page.goto("/#/home");
 await page.getByRole("button",{name:"More",exact:true}).click();
 const nav=page.getByRole("dialog",{name:"More"});
 await nav.getByRole("button",{name:/^Administration,/}).click();
 await expect(nav.getByRole("link",{name:/Admin/})).toBeVisible();
 await nav.getByRole("link",{name:/Admin/}).click();
 await expect(page.getByRole("heading",{name:"Wrestling IQ Lab"})).toBeVisible();
 await expect(page.getByRole("heading",{name:"AI Quality Lab"})).toBeVisible();
 await expect(page.getByRole("button",{name:"AI Testing Lab"})).toBeVisible();
 await expect(page.getByRole("button",{name:"Playtests"})).toHaveCount(0);
 await expect(page.getByRole("button",{name:"World",exact:true})).toHaveCount(0);
 await expect(page.getByRole("button",{name:"Advance Week"})).toHaveCount(0);
 await expect(page.getByRole("heading",{name:"Ringside AI Studio"})).toHaveCount(0);
 expect(generalAdminReads).toBe(0);
 expect(previewCalls).toBe(0);
 await expect(page.getByLabel("Wrestling scenario")).toHaveValue("singles-technical");
 await page.getByLabel("Wrestling scenario").selectOption("steel-cage");
 await expect(page.getByLabel("Groq model")).toHaveValue("openai/gpt-oss-120b");
 await page.getByRole("button",{name:"Run Wrestling IQ benchmark"}).click();
 await expect.poll(()=>previewCalls).toBe(1);
 await expect(page.getByText(/Saved Steel Cage.*120B/)).toBeVisible();
 await expect(page.getByLabel("Wrestling scenario")).toHaveValue("steel-cage");
 await expect(page.getByLabel("Groq model")).toHaveValue("openai/gpt-oss-120b");
 await page.getByLabel("Groq model").selectOption("openai/gpt-oss-20b");
 await page.getByRole("button",{name:"Run Wrestling IQ benchmark"}).click();
 await expect.poll(()=>previewCalls).toBe(2);
 await expect(page.getByText(/Saved Steel Cage.*20B/)).toBeVisible();
 await expect(page.getByText(/20B JSON mode/)).toBeVisible();
 await expect(page.getByLabel("Wrestling scenario")).toHaveValue("steel-cage");
 await expect(page.getByLabel("Groq model")).toHaveValue("openai/gpt-oss-20b");
 expect(labReads).toBeGreaterThanOrEqual(3);
 expect(generalAdminReads).toBe(0);
});
