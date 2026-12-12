import {mkdir} from "node:fs/promises";
import {join,resolve} from "node:path";
import {expect,test,type Page} from "@playwright/test";
import {settleCrowdFollowing} from "../../src/db/crowd-following.js";
import {postgresPool} from "../../src/db/postgres.js";
import {withWorldTransaction} from "../../src/db/transaction.js";
import {deriveCertifiedOvernessChanges} from "../../src/domain/certified-overness.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId,rivalManagerId,seedMilestone8World}
 from "../fixtures/milestone8-local-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use migrated disposable PostgreSQL.");

test("signed audience feedback reaches the right office and dossier",async({page,browser})=>{
 const url=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const world="lw-a2-signed-crowd";
 const db=postgresPool(url);
 const rival=await browser.newContext({ignoreHTTPSErrors:true,isMobile:true,hasTouch:true,
  viewport:{width:390,height:844}});
 try{
  await seedMilestone8World(db.pool,world,{secondManager:true});
  const evidence=deriveCertifiedOvernessChanges([{
   slotId:"main",personIds:["alex-shelley","chris-sabin"],winnerIds:["chris-sabin"],crowdResponse:79,ratingStars:3.75,
   audienceReaction:{taste:"STORIES",reason:"UNDERDOG",investment:72,performers:[{personId:"alex-shelley",kind:"RALLY"}]},
  }],[]);
  await withWorldTransaction(db.pool,async tx=>{
   for(const week of [1,2])await settleCrowdFollowing(tx,{worldId:world,promotionId,year:1,week},evidence);
   await tx.query("UPDATE ppw_worlds SET week=3 WHERE world_id=$1",[world]);
  });
  const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),url,world);
  try{
   const other=await rival.newPage();
   async function signin(target:Page,id:string,name:string){
    await target.goto(host.origin+"/#/home");
    await target.getByRole("textbox",{name:"Player ID"}).fill(id);
    await target.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
    await target.getByRole("button",{name:"Sign in",exact:true}).click();
    await expect(target.locator(".ppw-shell-brand strong")).toHaveText(name);
   }
   await signin(page,managerId,"Crown Wrestling");
   await signin(other,rivalManagerId,"Atlas Wrestling");
   await page.goto(host.origin+"/#/roster");
   const search=page.getByRole("searchbox").first();
   await search.fill("Shelley");
   await search.press("Enter");
   await page.locator(".ppw-directory-list .ppw-wrestler-card").filter({hasText:"Alex Shelley"}).first().click();
   const dossier=page.getByRole("dialog",{name:"Wrestler dossier"});
   const demand=dossier.getByText("Your crowd wants to see more of them in the ring.");
   await expect(demand).toBeVisible();
   const art=process.env.PPW_M8_EVIDENCE;
   if(art)await mkdir(art,{recursive:true});
   for(const width of [320,390,430,1280]){
    await page.setViewportSize({width,height:width>=1000?900:844});
    await demand.scrollIntoViewIfNeeded();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
    if(art)await page.screenshot({path:join(art,"crowd-dossier-"+width+".png"),animations:"disabled"});
   }
   await page.setViewportSize({width:390,height:844});
   await dossier.getByRole("button",{name:"Character",exact:true}).click();
   await dossier.getByText("Manager assignment",{exact:true}).click();
   await dossier.getByRole("button",{name:"Choose manager",exact:true}).click();
   const chooser=page.getByRole("dialog",{name:"On-screen manager",exact:true});
   await chooser.getByRole("button",{name:"Samoa Joe",exact:true}).click();
   await expect(dossier.getByText("On-screen manager assigned.", {exact:true})).toBeVisible();
   await expect(dossier.getByText("Samoa Joe",{exact:true}).first()).toBeVisible();
   if(art)await page.screenshot({path:join(art,"character-manager-dossier.png"),animations:"disabled"});
   await dossier.getByRole("button",{name:"Change manager",exact:true}).click();
   await chooser.getByRole("button",{name:"No manager",exact:true}).click();
   await expect(dossier.getByText("On-screen pairing ended.",{exact:true})).toBeVisible();
   const inboxText="The crowd wants more from Alex Shelley";
   await page.goto(host.origin+"/#/backstage");
   await expect(page.getByText(inboxText,{exact:true})).toBeVisible();
   await other.goto(host.origin+"/#/backstage");
   await expect(other.getByRole("button",{name:"Inbox",exact:true})).toBeVisible();
   await expect(other.getByText(inboxText,{exact:true})).toHaveCount(0);
   expect(host.providerRequests).toBe(0);
  }finally{await host.close();}
 }finally{
  await rival.close();
  await db.close();
 }
});
