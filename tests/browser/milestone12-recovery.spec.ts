import {randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {expect,test,type Page} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import {worldStaff} from "../../src/domain/world-staff.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,rivalManagerId,
 rivalPromotionId,seedMilestone8World} from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use a migrated disposable PostgreSQL instance.");

const reverseTiming=process.env.PPW_M12_REVERSE_OFFERS==="1";
test("signed managers settle sealed bids and mutually choose a dark week before Admin resumes"+
 (reverseTiming?" with the other manager submitting first":""),async({page,browser})=>{
 const worldId="m12-signed-"+randomUUID();
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const db=postgresPool(database);
 try{
  await seedMilestone8World(db.pool,worldId,{companies:3,secondManager:true});
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query("UPDATE ppw_worlds SET week=4 WHERE world_id=$1",[worldId]);
   await tx.query(`UPDATE ppw_commercial_deals SET status='EXPIRED',end_week_index=2
    WHERE world_id=$1 AND promotion_id=ANY($2::text[])`,[worldId,[promotionId,rivalPromotionId]]);
   await tx.query(`UPDATE ppw_promotions SET weekly_media_income=1000,weekly_sponsor_income=1000
    WHERE world_id=$1`,[worldId]);
   await tx.query(`UPDATE ppw_booking_drafts SET venue_id=NULL WHERE world_id=$1 AND week=4`,[worldId]);
   await tx.query(`UPDATE ppw_booking_drafts SET status='SUBMITTED' WHERE world_id=$1
    AND booking_class='REGULAR' AND week BETWEEN 1 AND 3`,[worldId]);
   await tx.query(`INSERT INTO ppw_completed_shows(world_id,promotion_id,show_id,year,week,resolution_id,
    crowd_response,receipt_json,receipt_digest)
    SELECT world_id,promotion_id,draft_id,year,week,draft_id,
     CASE WHEN promotion_id=$2 THEN 88 ELSE 77 END,'{}',repeat('a',64)
    FROM ppw_booking_drafts WHERE world_id=$1 AND status='SUBMITTED'`,[worldId,rivalPromotionId]);
   await tx.query(`INSERT INTO ppw_show_economics(world_id,show_id,promotion_id,year,week,attendance,
    expected_demand,gate_revenue,venue_cost,production_cost,travel_cost,appearance_fees,
    total_cost,net_result,incremental_cash,audience_format,tv_household_rating,estimated_viewers)
    SELECT world_id,show_id,promotion_id,year,week,300,300,10000,1000,3000,1000,0,
     5000,5000,5000,'TV',CASE WHEN promotion_id=$2 THEN .25 ELSE .15 END,120000
    FROM ppw_completed_shows WHERE world_id=$1`,[worldId,rivalPromotionId]);
   await tx.query(`UPDATE ppw_contracts SET remaining_dates=1
    WHERE world_id=$1 AND promotion_id='rival-2'`,[worldId]);
  });
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,worldId);
  const other=await browser.newContext({ignoreHTTPSErrors:true,isMobile:true,hasTouch:true,
   viewport:{width:390,height:844}});
  try{
   const rival=await other.newPage();
   async function login(manager:Page,id:string,name:string){
    await manager.goto(host.origin+"/#/home");
    await manager.getByRole("textbox",{name:"Player ID"}).fill(id);
    await manager.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
    await manager.getByRole("button",{name:"Sign in",exact:true}).tap();
    await expect(manager.locator(".ppw-shell-brand strong")).toHaveText(name);
    const session=await (await manager.request.get(host.origin+"/api/session")).json();
    return {origin:host.origin,"x-ppw-csrf":session.csrfToken};
   }
   const crown=await login(page,managerId,"Crown Wrestling");
   const atlas=await login(rival,rivalManagerId,"Atlas Wrestling");
   const world=()=>withWorldTransaction(db.pool,async tx=>(await tx.query<{revision:string;phase:string;week:number}>(
    "SELECT revision,phase,week FROM ppw_worlds WHERE world_id=$1",[worldId]))[0]!);
   const card=(manager:Page,promotion:string,headers:Record<string,string>,method:string,fields={})=>
    manager.request.post(host.origin+"/api/card",{headers,data:{worldId,promotionId:promotion,method,...fields}});
   const staff=worldStaff(8213).find(s=>s.role==="REFEREE")!;
   const bookers=[[page,promotionId,crown],[rival,rivalPromotionId,atlas]] as const;
   for(const [manager,promotion,headers] of reverseTiming?bookers.slice().reverse():bookers){
    const bid=async(method:string,fields:Record<string,unknown>)=>{
     const expectedRevision=Number((await world()).revision);
     const response=await card(manager,promotion,headers,method,{...fields,expectedRevision,
      requestId:method+"-"+promotion+"-"+Object.values(fields)[0]});
     expect(await response.json()).toMatchObject({status:"APPLIED",result:{pending:true}});
    };
    await bid("signCommercial",{offerCode:"SPONSOR_LOCAL"});
    await bid("signCommercial",{offerCode:"BROADCAST_STABLE"});
    await bid("hireStaff",{staffId:staff.staffId,weeklySalary:staff.weeklySalary+
     (promotion===rivalPromotionId?100:0),termWeeks:52});
    const own=await (await card(manager,promotion,headers,"staff")).json();
    expect(own.staffOffers).toHaveLength(1);
    expect(own.staffOffers[0]).toMatchObject({staffId:staff.staffId,status:"PENDING"});
   }
   const advance=()=>page.request.post(host.origin+"/api/playtest-week",{headers:crown,
    data:{confirm:"ADVANCE_SHARED_WORLD",year:1,week:4}});
   const blocked=await advance();
   expect(blocked.status()).toBe(409);
   expect(await blocked.json()).toMatchObject({error:expect.stringContaining("unfinished current-week show")});
   expect((await world()).phase).toBe("OPEN");
   const signers=reverseTiming?[rival,page]:[page,rival];
   for(const manager of signers){
    await manager.reload();
    await manager.getByText("Shared World readiness",{exact:true}).tap();
    for(const name of ["Crown Wrestling","Atlas Wrestling"]){
     await manager.getByRole("button",{name:"Approve dark week for "+name}).tap();
     await manager.getByRole("dialog",{name:"Approve a dark week?"}).getByRole("button",{name:"Approve dark week",exact:true}).tap();
     await expect(manager.getByRole("button",{name:"Withdraw approval for "+name})).toBeVisible();
    }
   }
   await expect(signers[1]!.getByText("Both managers approved a dark week",{exact:true})).toHaveCount(2);
   const evidenceDir=process.env.PPW_M8_EVIDENCE;
   if(evidenceDir){
    await mkdir(evidenceDir,{recursive:true});
    await signers[1]!.getByText("Shared World readiness",{exact:true}).scrollIntoViewIfNeeded();
    await signers[1]!.screenshot({path:resolve(evidenceDir,"mutual-dark-week.png"),animations:"disabled"});
   }
   await page.goto(host.origin+"/#/admin");
   await page.getByRole("button",{name:"Advance Week",exact:true}).tap();
   await page.getByRole("dialog",{name:"Advance the shared World?"}).getByRole("button",{name:"Advance Week",exact:true}).click();
   await expect(page.getByRole("button",{name:"See certified results"})).toBeVisible({timeout:45_000});
   expect(await world()).toMatchObject({week:5,phase:"OPEN"});
   const state=()=>withWorldTransaction(db.pool,async tx=>({
    dark:await tx.query(`SELECT promotion_id FROM ppw_playtest_dark_weeks
     WHERE world_id=$1 AND week=4 ORDER BY promotion_id`,[worldId]),
    shows:await tx.query(`SELECT promotion_id FROM ppw_completed_shows WHERE world_id=$1 AND week=4`,[worldId]),
    hires:await tx.query(`SELECT promotion_id FROM ppw_staff_employments
     WHERE world_id=$1 AND staff_id=$2`,[worldId,staff.staffId]),
    partners:await tx.query(`SELECT offer_code,promotion_id FROM ppw_commercial_deals
     WHERE world_id=$1 AND status='ACTIVE' AND offer_code IN ('BROADCAST_STABLE','SPONSOR_LOCAL')
     ORDER BY offer_code`,[worldId]),
    booked:await tx.query(`SELECT count(*)::integer AS n FROM ppw_contracts
     WHERE world_id=$1 AND promotion_id='rival-2' AND remaining_dates=0`,[worldId]),
   }));
   const published=await state();
   expect(published).toMatchObject({
    dark:[promotionId,rivalPromotionId].sort().map(promotion_id=>({promotion_id})),
    shows:[{promotion_id:"rival-2"}],hires:[{promotion_id:rivalPromotionId}],
    partners:[{offer_code:"BROADCAST_STABLE",promotion_id:rivalPromotionId},
     {offer_code:"SPONSOR_LOCAL",promotion_id:rivalPromotionId}],
   });
   expect(published.booked[0]!.n).toBeGreaterThan(0);
   expect(await (await advance()).json()).toMatchObject({status:"PUBLISHED"});
   expect(await state()).toEqual(published);
   expect(host.providerRequests).toBe(0);
  }finally{await other.close();await host.close();}
 }finally{await db.close();}
});
