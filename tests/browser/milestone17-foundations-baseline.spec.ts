import {mkdir,writeFile} from "node:fs/promises";
import {join,resolve} from "node:path";
import {expect,test,type Locator,type Page} from "@playwright/test";
import {postgresPool,withSqlClient} from "../../src/db/postgres.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,rivalManagerId,rivalPromotionId,seedMilestone8World}
 from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use migrated disposable PostgreSQL.");

test("two signed tiers book contrasting shows and reconcile their first two weeks",async({page,browser})=>{
 const url=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const world="lw-a1-signed-tiers";
 const db=postgresPool(url);
 const context=await browser.newContext({ignoreHTTPSErrors:true,isMobile:true,hasTouch:true,
  viewport:{width:390,height:844}});
 try{
  await seedMilestone8World(db.pool,world,{secondManager:true,commercial:true});
  const companies=[
   {id:promotionId,tier:"NATIONAL",cash:1_200_000,media:80_000,sponsor:10_000,overhead:22_000,
    reach:60,venue:"arena-0",capacity:3400,venueCost:12_000,guarantee:1900,appearance:1900},
   {id:rivalPromotionId,tier:"INDEPENDENT",cash:145_000,media:2500,sponsor:950,overhead:2700,
    reach:14,venue:"arena-1",capacity:350,venueCost:900,guarantee:320,appearance:320},
  ];
  await withSqlClient(db.pool,async tx=>{
   await tx.query(`INSERT INTO ppw_annual_premium_plans
    (world_id,promotion_id,year,events,tier_at_commit,confirmed_week_index)
    VALUES($1,$2,1,$3::jsonb,'NATIONAL',0)`,
   [world,promotionId,JSON.stringify([2,7,12,17,22,27,32,37,42,47].map(week=>({week,seriesId:"lottery-series"})))]);
   for(const c of companies){
    await tx.query(`UPDATE ppw_promotions SET tier=$3,cash=$4,weekly_media_income=$5,weekly_sponsor_income=$6,
     weekly_fixed_overhead=$7,media_reach=$8 WHERE world_id=$1 AND promotion_id=$2`,
    [world,c.id,c.tier,c.cash,c.media,c.sponsor,c.overhead,c.reach]);
    await tx.query(`UPDATE ppw_commercial_deals SET baseline_income=$3,agreed_income=$3,
     baseline_reach=$4,agreed_reach=$4 WHERE world_id=$1 AND promotion_id=$2 AND kind='BROADCAST'`,
    [world,c.id,c.media,c.reach]);
    await tx.query("UPDATE ppw_venues SET capacity=$3,weekly_hire_cost=$4 WHERE world_id=$1 AND venue_id=$2",
     [world,c.venue,c.capacity,c.venueCost]);
    await tx.query("UPDATE ppw_contracts SET weekly_guarantee=$3,appearance_fee=$4 WHERE world_id=$1 AND promotion_id=$2",
     [world,c.id,c.guarantee,c.appearance]);
   }
  });
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),url,world);
  try{
   const atlas=await context.newPage();
   const goto=(target:Page,route:string)=>target.goto(host.origin+"/#/"+route);
   const button=(target:Page|Locator,name:string|RegExp)=>
    target.getByRole("button",{name,exact:typeof name==="string"});
   async function login(target:Page,id:string,name:string){
    await goto(target,"home");
    await target.getByRole("textbox",{name:"Player ID"}).fill(id);
    await target.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
    await button(target,"Sign in").tap();
    await expect(target.locator(".ppw-shell-brand strong")).toHaveText(name);
   }
   await login(page,managerId,"Crown Wrestling");
   await login(atlas,rivalManagerId,"Atlas Wrestling");
   const journeys:{company:string;week:number;show:string;taps:number;selectChanges:number;milliseconds:number}[]=[];
   async function book(target:Page,week:number,show:string,first:string,second:string,ticketStrategy:string){
    await goto(target,"planner");
    const scheduled=target.locator(".ppw-planner-week").filter({
     has:target.getByRole("heading",{name:"Year 1 · Week "+week,exact:true})
    });
    const started=performance.now();
    let taps=0;
    const tap=async(control:Locator)=>{await control.tap();taps++;};
    const event=scheduled.getByRole("article",{name:show+" · "+(show==="The Lottery"?"Premium event":"Regular event")});
    await tap(button(event,"Change venue / date"));
    const form=target.locator(".ppw-planner-form");
    await form.getByRole("combobox",{name:"Ticket strategy"}).selectOption(ticketStrategy);
    await tap(button(form,"Save show"));
    await tap(button(event,"Edit card"));
    await tap(button(target,"Quick singles"));
    const picker=target.getByRole("dialog",{name:"Choose wrestler"});
    await tap(picker.locator(".ppw-wrestler-card").filter({hasText:first}).first());
    await tap(picker.locator(".ppw-wrestler-card").filter({hasText:second}).first());
    const editor=target.getByRole("dialog",{name:"Edit match"});
    const next=button(editor,"Next · Script outcome");
    if(await next.isVisible())await tap(next);
    await tap(button(editor.getByRole("group",{name:"Choose winner"}),first));
    await tap(button(editor,/^Complete match$|^Add match to (?:card|run sheet)$/i));
    await tap(button(target,/^Save (?:card|changes)$/));
    await expect(target.getByText("Show card saved",{exact:true})).toBeVisible();
    await tap(button(target,"Confirm show"));
    const confirmation=target.getByRole("dialog",{name:/Confirm/});
    if(await confirmation.count())await tap(button(confirmation,/Confirm/).last());
    await expect(button(target,"Confirmed")).toBeDisabled();
    journeys.push({company:target===page?"NATIONAL":"INDEPENDENT",week,show,
     taps,selectChanges:1,milliseconds:Math.round(performance.now()-started)});
   }
   for(const week of [1,2]){
    await book(page,week,"Ascension","Alex Shelley","Chris Sabin","STANDARD");
    await book(atlas,week,"Atlas Live","Wrestler 1-0","Wrestler 1-1","ACCESSIBLE");
    if(week===2)await book(page,week,"The Lottery","Samoa Joe","Will Ospreay","PREMIUM");
    await goto(page,"admin");
    await button(page,"Advance Week").tap();
    await button(page.getByRole("dialog",{name:"Advance the shared World?"}),"Advance Week").tap();
    await expect(page.locator(".ppw-shell-brand small")).toContainText("Y1 W"+(week+1),{timeout:60_000});
   }
   const results=await withSqlClient(db.pool,tx=>tx.query(`
    SELECT e.promotion_id,e.week,d.ticket_strategy,e.audience_format,e.expected_demand,e.attendance,
     e.gate_revenue,e.ppv_revenue,e.total_cost,e.net_result,
     coalesce((to_jsonb(e)->>'merchandise_gross')::bigint,0) AS merchandise_gross,
     coalesce((to_jsonb(e)->>'merchandise_cost')::bigint,0) AS merchandise_cost,
     (e.net_result=e.gate_revenue+coalesce(e.ppv_revenue,0)+coalesce((to_jsonb(e)->>'merchandise_gross')::bigint,0)-e.total_cost) AS reconciled
    FROM ppw_show_economics e JOIN ppw_booking_drafts d ON (d.world_id,d.draft_id)=(e.world_id,e.show_id)
    WHERE e.world_id=$1 ORDER BY e.promotion_id,e.week,e.audience_format`,[world]));
   expect(results).toHaveLength(5);
   expect(results.map(row=>row.reconciled)).toEqual([true,true,true,true,true]);
   const balances=await withSqlClient(db.pool,tx=>tx.query(`
    SELECT promotion_id,tier,cash,debt FROM ppw_promotions WHERE world_id=$1 ORDER BY promotion_id`,[world]));
   await goto(page,"finances");
   await goto(atlas,"finances");
   for(const [index,target] of [page,atlas].entries()){
    const cash="$"+Number(balances[index]!.cash).toLocaleString("en-US");
    await expect(target.locator(".ppw-finance-bank strong").first()).toHaveText(cash);
   }
   const merchandise=results.some(row=>Number(row.merchandise_gross)>0);
   if(merchandise){
    const remote=await withSqlClient(db.pool,tx=>tx.query<{reconciled:boolean}>(`
     SELECT count(*)=2 AND bool_and((payload->>'net')::bigint=
      (payload->>'mediaIncome')::bigint+(payload->>'sponsorIncome')::bigint-
      (payload->>'fixedOverhead')::bigint-(payload->>'staffCost')::bigint+
      (payload->>'merchandiseGross')::bigint-(payload->>'merchandiseCost')::bigint) AS reconciled
     FROM ppw_ledger_events WHERE world_id=$1 AND year=1 AND week=2
      AND event_type='PROMOTION_RECURRING_FINANCES' AND payload ? 'merchandiseGross'`,[world]));
    expect(remote[0]?.reconciled).toBe(true);
    for(const target of [page,atlas]){
     await goto(target,"business-activity");
     // Merchandise has had its own tab since the Financial Activity redesign.
     await target.getByRole("tab",{name:"Merchandise",exact:true}).click();
     await expect(target.getByRole("heading",{name:"Merchandise performance",exact:true})).toBeVisible();
     await expect(target.getByText("Net merchandise income · Last four weeks",{exact:true})).toBeVisible();
    }
    const evidence=process.env.PPW_M8_EVIDENCE;
    if(evidence){
     await mkdir(evidence,{recursive:true});
     for(const width of [320,390,430,1280]){
      await page.setViewportSize({width,height:width>=1000?900:844});
      await page.getByRole("heading",{name:"Merchandise performance",exact:true}).scrollIntoViewIfNeeded();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
      await page.screenshot({path:join(evidence,"merchandise-finances-"+width+".png"),animations:"disabled"});
     }
    }
   }
   expect(host.providerRequests).toBe(0);
   if(process.env.PPW_M8_EVIDENCE){
    await mkdir(process.env.PPW_M8_EVIDENCE,{recursive:true});
    await writeFile(join(process.env.PPW_M8_EVIDENCE,"signed-two-manager.json"),
     JSON.stringify({companies,journeys,results,balances,providerRequests:host.providerRequests},null,2)+"\n");
   }
  }finally{await host.close();}
 }finally{
  await context.close();
  await db.close();
 }
});
