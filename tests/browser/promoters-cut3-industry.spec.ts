import {randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {expect,test,type Page} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import {eventProductionBudget} from "../../src/domain/event-financial-preview.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,rivalManagerId,
 rivalPromotionId,seedMilestone8World} from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use a migrated disposable PostgreSQL instance.");

test("signed Wednesday and Friday broadcasts settle TV offers and a promoted showcase",async({page,browser})=>{
 const worldId="pc3-tv-"+randomUUID();
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const db=postgresPool(database);
 await seedMilestone8World(db.pool,worldId,{companies:4,secondManager:true,commercial:true});
 const query=<T extends Record<string,unknown>>(sql:string,params:unknown[]=[worldId])=>
  withWorldTransaction(db.pool,tx=>tx.query<T>(sql,params));
 try{
  await query(`UPDATE ppw_worlds SET week=7 WHERE world_id=$1`);
  await query(`UPDATE ppw_promotions SET tier='RISING',weekly_media_income=30000,weekly_sponsor_income=10000
   WHERE world_id=$1`);
  await query(`UPDATE ppw_booking_drafts SET week=week+6 WHERE world_id=$1`);
  await query(`UPDATE ppw_commercial_deals SET end_week_index=6
   WHERE world_id=$1 AND promotion_id=$2`,[worldId,promotionId]);
  await query(`UPDATE ppw_commercial_deals SET airing_day=3,airing_hour=20,
   offer_code='BROADCAST_STABLE',end_week_index=7
   WHERE world_id=$1 AND promotion_id=$2`,[worldId,rivalPromotionId]);
  await query(`UPDATE ppw_commercial_deals SET
   offer_code=CASE promotion_id WHEN 'rival-2' THEN 'BROADCAST_APEX_STREAM' ELSE 'BROADCAST_METRO_CABLE' END,
   airing_day=CASE promotion_id WHEN 'rival-2' THEN 3 ELSE 5 END,airing_hour=20
   WHERE world_id=$1 AND promotion_id IN ('rival-2','rival-3')`);
  await query(`UPDATE ppw_booking_drafts SET show_day=3
   WHERE world_id=$1 AND promotion_id=$2 AND week IN (7,8)`,[worldId,rivalPromotionId]);
  await query(`UPDATE ppw_contracts SET expires_week_index=51 WHERE world_id=$1`);
  await query(`UPDATE ppw_contracts SET family='EXCLUSIVE',remaining_dates=NULL,appearance_fee=0,
   date_entitlement=10,expires_week_index=9,weekly_guarantee=7000
   WHERE world_id=$1 AND contract_id='deal-talent-1-6'`);
  await query(`UPDATE ppw_people SET contract_priorities='{"money":65,"role":20,"prestige":5,"schedule":5,"loyalty":0,"exposure":5}'
   WHERE world_id=$1 AND person_id='talent-1-6'`);
  await query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,
   status,show_day,booking_class,event_type,show_name)
   SELECT $1,'pc3-archive-'||w,$2,1,w,'SUBMITTED',3,'REGULAR','REGULAR','Ascension'
   FROM generate_series(1,6) w`,[worldId,promotionId]);
  await query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,
   resolution_id,crowd_response,receipt_json,receipt_digest)
   SELECT $1,$2,'pc3-archive-'||w,1,w,'pc3-cert-'||w,74,'{}',repeat('a',63)||w
   FROM generate_series(1,6) w`,[worldId,promotionId]);
  await query(`INSERT INTO ppw_show_economics(world_id,show_id,promotion_id,year,week,
   attendance,expected_demand,gate_revenue,venue_cost,production_cost,travel_cost,
   appearance_fees,total_cost,net_result,incremental_cash,audience_format,tv_household_rating,estimated_viewers)
   SELECT $1,'pc3-archive-'||w,$2,1,w,2000,2200,100000,10000,10000,0,10000,
    30000,70000,70000,'TV',.38,641000 FROM generate_series(1,6) w`,[worldId,promotionId]);
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,worldId);
  const other=await browser.newContext({ignoreHTTPSErrors:true});
  try{
   async function login(tab:Page,player:string){
    await tab.goto(host.origin+"/#/home");
    await tab.getByRole("textbox",{name:"Player ID"}).fill(player);
    await tab.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
    await tab.getByRole("button",{name:"Sign in",exact:true}).click();
    await expect(tab.locator(".ppw-shell-brand strong")).toContainText("Wrestling");
    await tab.goto(host.origin+"/#/commercials");
   }
   await login(page,managerId);
   const rival=await other.newPage();
   await login(rival,rivalManagerId);
   const market=page.getByRole("tabpanel",{name:"Networks & streaming"});
   const prime=market.locator("article.ppw-commercial-offer").filter({hasText:"CircuitOne"});
   const sunday=market.locator("article.ppw-commercial-offer").filter({hasText:"PulseStream"});
   await expect(prime.getByText("Wednesday · 20:00",{exact:true})).toBeVisible();
   await expect(prime.getByText("Prime time",{exact:true})).toBeVisible();
   await expect(prime.getByText("Open to bids",{exact:true})).toBeVisible();
   await expect(prime).toContainText(/Atlas Wrestling.*Territory Wrestling 2.*already signed for this slot|Territory Wrestling 2.*Atlas Wrestling.*already signed for this slot/);
   await expect(sunday.getByText("Sunday · 17:00",{exact:true})).toBeVisible();
   await expect(sunday.getByText("Off peak",{exact:true})).toBeVisible();
   const evidence=process.env.PPW_M8_EVIDENCE;
   for(const width of [320,390,430,1280]){
    await page.setViewportSize({width,height:844});
    await prime.evaluate(node=>node.scrollIntoView({block:"center"}));
    const brand=await sunday.locator(".ppw-commercial-brand-name strong").evaluate(node=>({
     height:node.getBoundingClientRect().height,lineHeight:Number.parseFloat(getComputedStyle(node).lineHeight)
    }));
    expect(brand.height).toBeLessThanOrEqual(brand.lineHeight+1);
    expect(await page.locator("body").evaluate(body=>body.scrollWidth)).toBeLessThanOrEqual(width);
    if(evidence){
     await mkdir(evidence,{recursive:true});
     await page.screenshot({path:resolve(evidence,"tv-offers-"+width+".png"),animations:"disabled"});
    }
   }
   await prime.getByRole("button",{name:"Bid for next term"}).click();
   const confirmation=page.getByRole("dialog",{name:"Submit commercial offer?"});
   await expect(confirmation).toContainText("Wednesday at 20:00");
   await confirmation.getByRole("button",{name:"Submit offer",exact:true}).click();
   await expect(page.getByText(/private commercial offer submitted/i)).toBeVisible();
   await rival.reload();
   await expect(rival.getByText(/private commercial offer submitted/i)).toHaveCount(0);
   const bids=await query(`SELECT promotion_id,offer_code,status,airing_day,airing_hour
    FROM ppw_sealed_commercial_offers WHERE world_id=$1`);
   expect(bids).toEqual([{promotion_id:promotionId,offer_code:"BROADCAST_CIRCUIT_ONE",
    status:"PENDING",airing_day:3,airing_hour:20}]);
   await page.goto(host.origin+"/#/industry");
   await page.getByRole("button",{name:"Promoter Relations",exact:true}).click();
   const relations=page.getByRole("dialog",{name:"Promoter Relations"});
   // A native top-layer dialog can retain its desktop layout until the
   // first paint following a viewport change. Check the actual reflowed
   // width, not just the requested viewport. Keep the strict overflow gate
   // and report the widest children if it fails.
   async function checkRelationsWidth(width:number,label:string){
    await page.setViewportSize({width,height:844});
    await page.evaluate(()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    const layout=await relations.evaluate(dialog=>{
     const rect=dialog.getBoundingClientRect();
     return {viewport:window.innerWidth,client:dialog.clientWidth,scroll:dialog.scrollWidth,
      left:rect.left,right:rect.right,documentWidth:document.documentElement.scrollWidth,
      wide:[...dialog.querySelectorAll("*")].filter(node=>{
       const r=node.getBoundingClientRect();
       return r.width>0&&(r.right>rect.right+1||r.left<rect.left-1);
      }).slice(0,12).map(node=>({tag:node.tagName,className:node.getAttribute("class"),width:node.getBoundingClientRect().width}))};
    });
    const detail=label+" "+width+"px "+JSON.stringify(layout);
    expect(layout.viewport,detail).toBe(width);
    expect(layout.left,detail).toBeGreaterThanOrEqual(0);
    expect(layout.right,detail).toBeLessThanOrEqual(width);
    expect(layout.scroll,detail).toBeLessThanOrEqual(layout.client+1);
    expect(layout.documentWidth,detail).toBeLessThanOrEqual(width);
    expect(layout.wide,detail).toEqual([]);
   }
   await relations.getByRole("button",{name:"Media plays",exact:true}).click();
   await relations.getByRole("button",{name:/^Media play/}).last().click();
   await page.getByRole("button",{name:"Announce a tag-team showcase",exact:true}).click();
   await relations.getByRole("button",{name:/Advertised broadcast/}).click();
   await page.getByRole("button",{name:/^Ascension · Wednesday 20:00$/}).click();
   await expect(relations.getByText("$450",{exact:true})).toBeVisible();
   await expect(relations.getByText("Up to +0.16 rating",{exact:true})).toBeVisible();
   for(const width of [320,390,430,1280]){
    await checkRelationsWidth(width,"media");
    await relations.getByRole("button",{name:"Make media play",exact:true}).scrollIntoViewIfNeeded();
    if(evidence)await page.screenshot({path:resolve(evidence,"tv-media-"+width+".png"),animations:"disabled"});
   }
   await relations.getByRole("button",{name:"Make media play",exact:true}).click();
   await expect(relations.getByText("Due at the end of Y1 W8")).toBeVisible();
   await relations.getByRole("button",{name:"Close",exact:true}).click();
   const announcements=await query(`SELECT promotion_id,target_show_id,production_cost
    FROM ppw_media_plays WHERE world_id=$1`);
   expect(announcements).toEqual([{promotion_id:promotionId,target_show_id:"tv-2",production_cost:450}]);
   const cs=(await (await page.request.get(host.origin+"/api/session")).json()).csrfToken;
   const as=(await (await rival.request.get(host.origin+"/api/session")).json()).csrfToken;
   const crown={tab:page,csrf:cs,promotion:promotionId,series:"tv"};
   const atlas={tab:rival,csrf:as,promotion:rivalPromotionId,series:"atlas"};
   type Owner=typeof crown;
   const headers=(owner:Owner)=>({origin:host.origin,"x-ppw-csrf":owner.csrf});
   const call=async(owner:Owner,method:string,fields:Record<string,unknown>)=>{
    const response=await owner.tab.request.post(host.origin+"/api/card",{
     headers:headers(owner),data:{worldId,promotionId:owner.promotion,method,...fields}});
    const result=await response.json();
    expect(response.status(),JSON.stringify(result)).toBe(200);
    return result;
   };
   const revision=async()=>Number((await query<{revision:string}>(`SELECT revision FROM ppw_worlds WHERE world_id=$1`))[0]!.revision);
   const mutate=async(owner:Owner,method:string,fields:Record<string,unknown>)=>{
    const result=await call(owner,method,{...fields,requestId:randomUUID(),expectedRevision:await revision()});
    expect(result.status,result.error).toBe("APPLIED");
    return result.result;
   };
   await mutate(atlas,"mediaPlay",{kind:"TV_TITLE",targetShow:"atlas-2"});
   function match(slotId:string,memberIds:string[][]){
    const sides=memberIds.map((ids,index)=>({sideId:index?"B":"A",
     participants:ids.map(personId=>({personId,contractId:"deal-"+personId}))}));
    return {slotId,payload:{matchType:memberIds[0]!.length===2?"TAG":"SINGLES",
     family:memberIds[0]!.length===2?"TEAMS":"INDIVIDUAL",sides,participants:sides.flatMap(s=>s.participants),
     scriptedWinnerSide:"A",plannedFinish:"CLEAN_PIN",plannedLengthMinutes:15}};
   }
   async function certify(week:number){
    for(const owner of [crown,atlas]){
     const showId=owner.series+"-"+(week-6);
     const ordinary=match("feature",[["alex-shelley"],["chris-sabin"]]);
     const matches=owner===atlas?[match("feature",[["talent-1-0"],["talent-1-1"]])]:
      week===8?[
       match("tag-one",[["alex-shelley","chris-sabin"],["samoa-joe","will-ospreay"]]),
       match("tag-two",[["aj-styles","kurt-angle"],["ricochet","cody-rhodes"]])
      ]:[week===9?{...ordinary,payload:{...ordinary.payload,
       interference:{personId:"talent-1-2",contractId:"deal-talent-1-2",aidedSide:"A",plannedOutcome:"SUCCESS"}
      }}:ordinary];
     await mutate(owner,"save",{showId,matches,segments:[],runningOrder:matches.map(m=>m.slotId)});
     await mutate(owner,"ready",{showId,confirmReadyToRun:true});
    }
    for(let attempt=0;attempt<12;attempt++){
     const update=await page.request.post(host.origin+"/api/playtest-week",{
      headers:headers(crown),data:{confirm:"ADVANCE_SHARED_WORLD",year:1,week}});
     const result=await update.json();
     if(result.status==="PUBLISHED")break;
     expect(result.status,result.error).toBe("LIMIT_REACHED");
    }
    expect(await query(`SELECT week,phase FROM ppw_worlds WHERE world_id=$1`)).toEqual([{week:week+1,phase:"OPEN"}]);
   }
   async function slots(week:number){
    return query<{show_day:number;companies:number;opponents:number;rating_change:number;viewer_change:number}>(`
     SELECT d.show_day,count(*)::integer AS companies,max(e.ratings_war_opponents) AS opponents,
      sum(e.tv_household_rating-e.ratings_war_base_rating)::float8 AS rating_change,
      sum(e.estimated_viewers-e.ratings_war_base_viewers)::integer AS viewer_change
     FROM ppw_show_economics e JOIN ppw_booking_drafts d ON d.world_id=e.world_id AND d.draft_id=e.show_id
     WHERE e.world_id=$1 AND e.year=1 AND e.week=$2 AND e.audience_format='TV'
     GROUP BY d.show_day ORDER BY d.show_day`,[worldId,week]);
   }
   await certify(7);
   expect((await slots(7)).find(slot=>slot.show_day===3)).toEqual({
    show_day:3,companies:3,opponents:2,rating_change:0,viewer_change:0});
   const firstContract=await query(`SELECT offer_code,airing_day,start_week_index FROM ppw_commercial_deals
    WHERE world_id=$1 AND promotion_id=$2 AND status='ACTIVE' AND kind='BROADCAST'`,[worldId,promotionId]);
   expect(firstContract).toEqual([{offer_code:"BROADCAST_CIRCUIT_ONE",airing_day:3,start_week_index:7}]);
   // Supply the same published evidence for Atlas's prospective Friday offer.
   await query(`INSERT INTO ppw_booking_drafts(world_id,draft_id,promotion_id,year,week,
    status,show_day,booking_class,event_type,show_name)
    SELECT $1,'pc3-atlas-archive-'||w,$2,1,w,'SUBMITTED',3,'REGULAR','REGULAR','Atlas Live'
    FROM generate_series(4,6) w`,[worldId,rivalPromotionId]);
   await query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,
    resolution_id,crowd_response,receipt_json,receipt_digest)
    SELECT $1,$2,'pc3-atlas-archive-'||w,1,w,'pc3-atlas-cert-'||w,74,'{}',repeat('b',63)||w
    FROM generate_series(4,6) w`,[worldId,rivalPromotionId]);
   await query(`INSERT INTO ppw_show_economics(world_id,show_id,promotion_id,year,week,
    attendance,expected_demand,gate_revenue,venue_cost,production_cost,travel_cost,
    appearance_fees,total_cost,net_result,incremental_cash,audience_format,tv_household_rating,estimated_viewers)
    SELECT $1,'pc3-atlas-archive-'||w,$2,1,w,2000,2200,100000,10000,10000,0,10000,
     30000,70000,70000,'TV',.38,641000 FROM generate_series(4,6) w`,[worldId,rivalPromotionId]);
   expect(await mutate(atlas,"signCommercial",{offerCode:"BROADCAST_GROWTH"})).toMatchObject({
    pending:true,airingDay:5,airingHour:20});
   const responseName="Wrestler 1-6, The International Wrestling Standard";
   await query("UPDATE ppw_people SET name=$2 WHERE world_id=$1 AND person_id='talent-1-6'",[worldId,responseName]);
   const offer={family:"EXCLUSIVE",weeklyGuarantee:16231,appearanceFee:0,signingBonus:0,startWeekIndex:10,
    termWeeks:26,dateEntitlement:26,roleExpectation:"MAIN_EVENT",creativeControl:"PROTECTED_FINISHES"};
   await mutate(crown,"submitContractOffer",{personId:"talent-1-6",terms:offer});
   expect(JSON.stringify((await call(atlas,"contracts",{})).offers)).not.toContain("16231");
   const invasion=await mutate(crown,"talentPact",{action:{kind:"PROPOSE",programme:"INVASION",weeks:1,
    terms:[{lender:rivalPromotionId,personId:"talent-1-2",dates:1,fee:750,invitedShowId:"tv-3"}]}});
   await mutate(atlas,"talentPact",{action:{kind:"APPROVE",pactId:invasion.id,version:invasion.version}});
   await page.goto(host.origin+"/#/industry");
   await page.getByRole("button",{name:"Promoter Relations",exact:true}).click();
   await expect(relations.getByText(/Invited invasion · Agreed/)).toBeVisible();
   for(const width of [320,390,430,1280]){
    await checkRelationsWidth(width,"agreed invasion");
    if(evidence)await page.screenshot({path:resolve(evidence,"relations-"+width+".png"),animations:"disabled"});
   }
   await relations.getByRole("button",{name:"Close",exact:true}).click();

   await certify(8);
   expect((await slots(8)).find(slot=>slot.show_day===3)).toEqual({
    show_day:3,companies:3,opponents:2,rating_change:0,viewer_change:0});
   const [quote]=await query<{venue:number;tier:"RISING";production:number;support:number;estimatedGate:number;capacity:number;scaled:boolean}>(`
    SELECT e.venue_cost::int AS venue,p.tier,e.production_cost::int AS production,v.capacity,d.capacity_production_budget AS scaled,
     (p.weekly_media_income+p.weekly_sponsor_income)::int AS support,
     round(least(v.capacity,e.expected_demand)*d.booking_ticket_yield)::int AS "estimatedGate"
    FROM ppw_show_economics e JOIN ppw_booking_drafts d ON d.world_id=e.world_id AND d.draft_id=e.show_id
    JOIN ppw_promotions p ON p.world_id=e.world_id AND p.promotion_id=e.promotion_id
    JOIN ppw_venues v ON v.world_id=d.world_id AND v.venue_id=d.venue_id
    WHERE e.world_id=$1 AND e.show_id='tv-2'`);
   expect(quote!.production).toBe(eventProductionBudget(quote!.tier,"REGULAR",quote!.venue,quote!.estimatedGate,quote!.support,undefined,quote!.scaled?quote!.capacity:undefined)+450);
   const media=await call(crown,"strategicMedia",{});
   expect(media.recent[0]).toMatchObject({kind:"TV_SHOWCASE",outcome:"DELIVERED",demandEffect:0});
   expect(media.recent[0].ratingChange).toBeGreaterThan(0);
   const missed=(await call(atlas,"strategicMedia",{})).recent[0];
   expect(missed).toMatchObject({kind:"TV_TITLE",outcome:"MISSED",demandEffect:0});
   expect(missed.ratingChange).toBeLessThan(0);
   const desk=await call(atlas,"contracts",{});
   expect(desk.roster.find((entry:{contractId:string})=>entry.contractId==="deal-talent-1-6")).toMatchObject({
    rightToRespond:true});
   expect(JSON.stringify(desk.offers)).not.toContain("16231");
   await rival.goto(host.origin+"/#/home");
   const reply=rival.getByRole("button",{name:"Respond to "+responseName,exact:true});
   await expect(reply).toBeVisible();
   await expect(rival.getByText(/Reply by World Lock · Y1 W9/)).toBeVisible();
   await page.goto(host.origin+"/#/home");
   await expect(page.getByRole("button",{name:"Respond to "+responseName,exact:true})).toHaveCount(0);
   for(const width of [320,390,430,1280]){
    await rival.setViewportSize({width,height:844});
    await reply.scrollIntoViewIfNeeded();
    expect(await rival.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    if(evidence)await rival.screenshot({path:resolve(evidence,"contract-alert-"+width+".png"),animations:"disabled"});
   }
   await reply.focus();
   await expect(reply).toBeFocused();
   await reply.press("Enter");
   const sealed=rival.getByRole("region",{name:"Sealed contract approach"});
   await expect(sealed.getByRole("heading",{name:responseName})).toBeVisible();
   await expect(sealed).toContainText("Y1 W9");
   await expect(sealed).toContainText("Y1 W10");
   await expect(rival.locator("details[data-contract-id='deal-talent-1-6']")).toHaveAttribute("open","");
   for(const width of [320,390,430,1280]){
    await rival.setViewportSize({width,height:844});
    await sealed.getByRole("button",{name:"Review renewal terms"}).scrollIntoViewIfNeeded();
    expect(await rival.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const button=await sealed.getByRole("button",{name:"Review renewal terms"}).boundingBox();
    const dock=await rival.locator(".ppw-bottom-navigation").boundingBox();
    if(button&&dock)expect(button.y+button.height).toBeLessThanOrEqual(dock.y);
    if(evidence)await rival.screenshot({path:resolve(evidence,"contract-response-"+width+".png"),animations:"disabled"});
   }

   await mutate(atlas,"submitContractOffer",{personId:"talent-1-6",sourceContractId:"deal-talent-1-6",
    terms:{...offer,weeklyGuarantee:8200}});
   expect(JSON.stringify((await call(crown,"contracts",{})).offers)).not.toContain("8200");
   await certify(9);
   expect((await slots(9)).find(slot=>slot.show_day===5)).toEqual({
    show_day:5,companies:2,opponents:1,rating_change:0,viewer_change:0});
   const show=await call(crown,"results",{showId:"tv-3"});
   expect(show.entries.find((entry:{slotId:string})=>entry.slotId==="feature")).toMatchObject({
    outcome:"PROTECTED_FINISH",fallout:{interference:{personName:"Wrestler 1-2",outcome:"SUCCESS"}}});
   expect(await query(`SELECT (payload->>'amount')::int AS amount FROM ppw_ledger_events
    WHERE world_id=$1 AND event_type='TALENT_SHARING_FEE' AND payload->>'showId'='tv-3' ORDER BY amount`))
    .toEqual([{amount:-750},{amount:750}]);
   const bookedTerms=await query(`SELECT promotion_id,contract_id,start_week_index,expires_week_index,weekly_guarantee::int AS guarantee
    FROM ppw_contracts WHERE world_id=$1 AND person_id='talent-1-6' ORDER BY start_week_index`);
   expect(bookedTerms).toEqual([
    {promotion_id:rivalPromotionId,contract_id:"deal-talent-1-6",start_week_index:0,expires_week_index:9,guarantee:7000},
    {promotion_id:promotionId,contract_id:expect.stringMatching(/^offer:/),start_week_index:10,expires_week_index:35,guarantee:16231}
   ]);
   expect(host.providerRequests).toBe(0);
  }finally{await other.close();await host.close();}
 }finally{await db.close();}
});
