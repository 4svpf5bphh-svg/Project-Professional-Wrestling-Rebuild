import {randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {expect,test,type Page} from "@playwright/test";
import {postgresPool} from "../../src/db/postgres.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,rivalManagerId,
 rivalPromotionId,seedMilestone8World} from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use a migrated disposable PostgreSQL instance.");

test("a locked weekly capacity conflict waits for fresh consent from two signed managers",async({page,browser})=>{
 const worldId="m12-capacity-"+randomUUID();
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const db=postgresPool(database);
 const read=<T extends Record<string,unknown>>(sql:string)=>
  withWorldTransaction(db.pool,tx=>tx.query<T>(sql,[worldId]));
 try{
  await seedMilestone8World(db.pool,worldId,{secondManager:true});
  await withWorldTransaction(db.pool,async tx=>{
   await tx.query(`UPDATE ppw_people SET weekly_service_capacity=1
    WHERE world_id=$1 AND person_id='alex-shelley'`,[worldId]);
   await tx.query(`INSERT INTO ppw_contracts(world_id,contract_id,person_id,promotion_id,family,
    status,remaining_dates,expires_week_index,appearance_fee)
    VALUES($1,'atlas-shelley','alex-shelley',$2,'LIMITED_NON_EXCLUSIVE','SIGNED',1,51,1750)`,
    [worldId,rivalPromotionId]);
   await tx.query(`UPDATE ppw_contracts SET remaining_dates=1
    WHERE world_id=$1 AND contract_id='deal-alex-shelley'`,[worldId]);
   // The Right Hand only replaces a player's own saved card. When cards it
   // has already booked clash, the managers still decide.
   await tx.query(`UPDATE ppw_booking_drafts SET status='SUBMITTED',booking_origin='AI'
    WHERE world_id=$1 AND draft_id IN ('tv-1','atlas-1')`,[worldId]);
   for(const [showId,sharedContract,opponent] of [
    ["tv-1","deal-alex-shelley","chris-sabin"],["atlas-1","atlas-shelley","talent-1-0"]
   ] as const){
    await tx.query(`INSERT INTO ppw_card_slots(world_id,draft_id,slot_id,position,kind,payload)
     VALUES($1,$2,'original',0,'MATCH',$3::jsonb)`,[worldId,showId,JSON.stringify({
      matchType:"SINGLES",participants:[{personId:"alex-shelley",contractId:sharedContract},
       {personId:opponent,contractId:"deal-"+opponent}],scriptedWinner:opponent,
      plannedFinish:"CLEAN_PIN",plannedLengthMinutes:14,intent:"COMPETITIVE",
     })]);
   }
  });
  const original=()=>read("SELECT draft_id,payload FROM ppw_card_slots WHERE world_id=$1 ORDER BY draft_id");
  const originalCards=await original();
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),database,worldId);
  const rivalContext=await browser.newContext({ignoreHTTPSErrors:true,isMobile:true,hasTouch:true,
   viewport:{width:390,height:844}});
  try{
   const rival=await rivalContext.newPage();
   const login=async(manager:Page,id:string,name:string)=>{
    await manager.goto(host.origin+"/#/home");
    await manager.getByRole("textbox",{name:"Player ID"}).fill(id);
    await manager.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
    await manager.getByRole("button",{name:"Sign in",exact:true}).tap();
    await expect(manager.locator(".ppw-shell-brand strong")).toHaveText(name);
    const {csrfToken}=await (await manager.request.get(host.origin+"/api/session")).json();
    return {origin:host.origin,"x-ppw-csrf":csrfToken};
   };
   const crownHeaders=await login(page,managerId,"Crown Wrestling");
   const atlasHeaders=await login(rival,rivalManagerId,"Atlas Wrestling");
   const advance=(manager:Page,headers:Record<string,string>)=>manager.request.post(
    host.origin+"/api/playtest-week",{headers,data:{confirm:"ADVANCE_SHARED_WORLD",year:1,week:1}});
   expect((await advance(rival,atlasHeaders)).ok()).toBe(false);
   let result=await (await advance(page,crownHeaders)).json();
   for(let i=0;i<3&&result.status==="LIMIT_REACHED";i++)result=await (await advance(page,crownHeaders)).json();
   expect(result).toMatchObject({status:"BLOCKED",blockers:expect.arrayContaining(["WRESTLER_WEEK_CAPACITY"])});
   expect(await read("SELECT week,phase FROM ppw_worlds WHERE world_id=$1")).toEqual([{week:1,phase:"RESOLVING"}]);
   const balances=()=>read(`SELECT promotion_id,remaining_dates FROM ppw_contracts
    WHERE world_id=$1 AND person_id='alex-shelley' ORDER BY promotion_id`);
   const before=await balances();
   expect(before).toEqual([promotionId,rivalPromotionId].map(promotion_id=>({promotion_id,remaining_dates:1})));
   const approve=async(manager:Page)=>{
    await manager.getByRole("button",{name:"Check World status"}).tap();
    await expect(manager.getByText("WORLD PROCESSING",{exact:true})).toBeVisible();
    await manager.getByText("Booking conflict recovery",{exact:true}).tap();
    await manager.getByRole("button",{name:"Approve dark week for Atlas Wrestling"}).tap();
    await manager.getByRole("dialog",{name:"Approve a dark week?"}).getByRole("button",{name:"Approve dark week",exact:true}).tap();
    await expect(manager.getByRole("button",{name:"Withdraw approval for Atlas Wrestling"})).toBeVisible();
   };
   await approve(rival);
   expect(await (await advance(page,crownHeaders)).json()).toMatchObject({status:"BLOCKED"});
   expect(await balances()).toEqual(before);
   await approve(page);
   const atlasReadiness=page.locator(".ppw-home-recovery-row").filter({hasText:"Atlas Wrestling"});
   await expect(atlasReadiness.getByText(
    "Recovery votes saved. Current booking conflicts will be checked before recovery.",{exact:true})).toBeVisible();
   await expect(atlasReadiness.getByText("Both managers approved a dark week",{exact:true})).toHaveCount(0);
   expect(await read("SELECT week,phase FROM ppw_worlds WHERE world_id=$1")).toEqual([{week:1,phase:"RESOLVING"}]);
   expect(await balances()).toEqual(before);
   const evidence=process.env.PPW_M8_EVIDENCE;
   if(evidence){
    await mkdir(evidence,{recursive:true});
    await page.getByText("Booking conflict recovery",{exact:true}).scrollIntoViewIfNeeded();
    await page.screenshot({path:resolve(evidence,"locked-recovery-consent.png"),animations:"disabled"});
   }
   await page.goto(host.origin+"/#/admin");
   await page.getByRole("button",{name:"Advance Week",exact:true}).tap();
   await expect(page.getByRole("dialog",{name:"Advance the shared World?"})).toHaveCount(0);
   await expect(page.getByRole("button",{name:"See certified results"})).toBeVisible({timeout:45_000});
   expect(await read("SELECT promotion_id FROM ppw_completed_shows WHERE world_id=$1")).toEqual([{promotion_id:promotionId}]);
   expect(await read(`SELECT status FROM ppw_booking_drafts
    WHERE world_id=$1 AND draft_id='atlas-1'`)).toEqual([{status:"CANCELLED"}]);
   expect(await original()).toEqual(originalCards);
   const after=[{promotion_id:promotionId,remaining_dates:0},{promotion_id:rivalPromotionId,remaining_dates:1}];
   expect(await balances()).toEqual(after);
   expect(await (await advance(page,crownHeaders)).json()).toMatchObject({status:"PUBLISHED"});
   expect(await balances()).toEqual(after);
   expect(host.providerRequests).toBe(0);
  }finally{await rivalContext.close();await host.close();}
 }finally{await db.close();}
});
