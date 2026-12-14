import {randomUUID} from "node:crypto";
import {mkdir} from "node:fs/promises";
import {resolve} from "node:path";
import {expect,test,type BrowserContext,type Page} from "@playwright/test";
import {postgresPool,withSqlClient} from "../../src/db/postgres.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,rivalManagerId} from "../fixtures/milestone8-local-world.js";
import {certifyAiWeeks,seedInvitedWorld} from "../fixtures/mpr9-world.js";

test.skip(!process.env.PPW_M8_DATABASE_URL,"Use migrated disposable PostgreSQL.");
test.use({trace:"off",video:"off",screenshot:"off"});

test("signed managers expand the same progressed World at 320, 390 and 430 px",async({page,browser})=>{
 const database=disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href;
 const db=postgresPool(database,4),worldId="mpr9-mobile-"+randomUUID();
 const companies=await seedInvitedWorld(db.pool,worldId);
 await certifyAiWeeks(db.pool,worldId);
 const host=await startMilestone8Host(resolve("."),database,worldId,managerId,undefined,rivalManagerId,true);
 const evidence=process.env.PPW_M8_EVIDENCE;
 if(evidence)await mkdir(evidence,{recursive:true});
 const contexts:BrowserContext[]=[];
 const managerPage=async(width:number)=>{
  const context=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width,height:844},
   isMobile:true,hasTouch:true,reducedMotion:"reduce"});
  contexts.push(context);
  return context.newPage();
 };
 const button=(p:Page,name:string)=>p.getByRole("button",{name,exact:true});
 const goto=(p:Page,screen:string)=>{
  const destination=host.origin+"/#/"+screen;
  return p.url()===destination?p.reload():p.goto(destination);
 };
 const session=async(p:Page)=>{
  const response=await p.request.get(host.origin+"/api/session");
  expect(response.status()).toBe(200);
  return response.json();
 };
 const card=async(p:Page,method:string,fields:Record<string,unknown>={})=>{
  const current=await session(p);
  return p.request.post(host.origin+"/api/card",{headers:{origin:host.origin,"x-ppw-csrf":current.csrfToken},
   data:{worldId,promotionId:current.overview.promotion?.id,method,...fields}});
 };
 const onboarding=async(p:Page,label:string,company:{id:string;name:string})=>{
  const identity=p.getByLabel("Your manager name");
  if(await identity.isVisible()){
   await identity.fill(label);await button(p,"Enter the wrestling world").click();
  }
  await button(p,"Join World").click();
  const listing=p.locator(".ppw-access-promotion").filter({hasText:company.name});
  await expect(listing).toContainText("Take over the current roster, signed deals, finances and history.");
  await listing.getByRole("button",{name:"Run this promotion",exact:true}).click();
  await expect(p.getByRole("navigation",{name:"Promotion navigation"})).toBeVisible();
  const state=await session(p);
  expect(state.overview.world).toMatchObject({id:worldId,year:1,week:2,phase:"OPEN"});
  expect(state.overview.promotion).toMatchObject({id:company.id,name:company.name});
  expect(state.overview.promotion.latestShows.length).toBeGreaterThan(0);
 };
 const signedPost=async(p:Page,path:string,fields:Record<string,unknown>)=>{
  const current=await session(p);
  return p.request.post(host.origin+path,{headers:{origin:host.origin,"x-ppw-csrf":current.csrfToken},
   data:{requestId:randomUUID(),expectedRevision:current.overview.world.revision,...fields}});
 };
 const configured=async(p:Page,id:string,label:string,company:{id:string;name:string})=>{
  await goto(p,"home");
  await p.getByLabel("Player ID").fill(id);
  await p.getByLabel("Private access code").fill(accessCode);
  await button(p,"Sign in").click();
  await expect(button(p,"Join World").or(p.getByLabel("Your manager name"))).toBeVisible();
  if(id===rivalManagerId){
   delete process.env.PPW_MPR9_ADMISSION_OPEN;
   try{
    expect((await signedPost(p,"/api/join",{})).status()).toBe(409);
    expect((await signedPost(p,"/api/claim",{promotionId:company.id})).status()).toBe(409);
   }finally{process.env.PPW_MPR9_ADMISSION_OPEN="1";}
  }
  await onboarding(p,label,company);
 };
 const invite=async(label:string)=>{
  await button(page,"Refresh invitations").click();
  await page.getByLabel("Private invitation label").fill(label);
  await button(page,"Create invitation").click();
  const secret=page.getByLabel("New invitation code");
  await expect(secret).toBeVisible();
  const code=await secret.inputValue();
  await button(page,"Hide invitation code").click();
  return code;
 };
 const activate=async(p:Page,activation:string)=>{
  await goto(p,"home");
  await button(p,"I have an invitation").click();
  await p.getByLabel("Invitation code").fill(activation);
  const secret=await p.getByLabel("Private sign-in key").inputValue();
  await button(p,"Accept invitation").click();
  await expect(button(p,"Join World").or(p.getByLabel("Your manager name"))).toBeVisible();
  return secret;
 };
 const readiness=async(p:Page,n:number)=>{
  await goto(p,"home");
  const panel=p.locator(".ppw-home-recovery");
  await expect(panel.locator("summary")).toContainText("of "+n+" promotions ready");
  if(!await panel.evaluate((node:HTMLDetailsElement)=>node.open))await panel.locator("summary").click();
  await expect(panel.locator(".ppw-home-recovery-row")).toHaveCount(n);
  await expect(panel).toContainText("Scheduled off-week");
  await expect(panel).not.toContainText("Private terms");
  expect(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  return panel;
 };

 try{
  await page.setViewportSize({width:390,height:844});
  const rival=await managerPage(320);
  await configured(page,managerId,"World Owner",companies[0]!);
  await configured(rival,rivalManagerId,"Original Rival",companies[1]!);
  await readiness(page,2);
  await readiness(rival,2);
  const twoParty=await (await card(page,"talentSharing")).json();
  expect(twoParty.partners.map((p:{id:string})=>p.id)).toEqual([companies[1]!.id]);
  const partnership=async(p:Page,method:string,action:Record<string,unknown>)=>{
   const current=await session(p);
   const response=await card(p,method,{action,expectedRevision:current.overview.world.revision,requestId:randomUUID()});
   expect(response.ok()).toBe(true);
   const reply=await response.json();
   expect(reply.status).toBe("APPLIED");
   return reply.result;
  };
  const [loanTalent]=await withSqlClient(db.pool,tx=>tx.query<{person_id:string}>(`
   SELECT c.person_id FROM ppw_contracts c JOIN ppw_people p USING(world_id,person_id)
   WHERE c.world_id=$1 AND c.promotion_id=$2 AND c.status='SIGNED' AND p.status='ACTIVE'
    AND c.start_week_index<=2 AND c.expires_week_index>=3 AND (c.family='EXCLUSIVE' OR c.remaining_dates>=2)
    AND NOT EXISTS(SELECT FROM ppw_contracts rival WHERE rival.world_id=c.world_id
     AND rival.person_id=c.person_id AND rival.promotion_id<>c.promotion_id AND rival.family='EXCLUSIVE'
     AND rival.status='SIGNED' AND rival.start_week_index<=3 AND rival.expires_week_index>=2)
   ORDER BY c.person_id LIMIT 1`,[worldId,companies[1]!.id]));
  expect(loanTalent).toBeTruthy();
  const proposal=await partnership(page,"talentPact",{kind:"PROPOSE",weeks:2,
   terms:[{lender:companies[1]!.id,personId:loanTalent!.person_id,dates:2,fee:750}]});
  await partnership(rival,"talentPact",{kind:"APPROVE",pactId:proposal.id,version:proposal.version});
  const signedLoan=(await (await card(page,"talentSharing")).json()).pact;
  expect(signedLoan).toMatchObject({status:"AGREED",terms:[{dates:2,fee:750,used:0}]});
  const venues=await (await card(page,"sharedVenues",{search:""})).json();
  expect(venues.length).toBeGreaterThan(0);
  const joint=await partnership(page,"sharedSupershowAction",{kind:"PROPOSE",name:"Signed pair fixture",
   year:1,week:3,day:7,venueId:venues[0].venueId,budget:Math.max(20000,Number(venues[0].cost)+10000),
   ticketStrategy:"STANDARD"});
  await partnership(rival,"sharedSupershowAction",{kind:"APPROVE_TERMS",showId:joint.showId,termsVersion:1});

  expect((await rival.request.get(host.origin+"/api/join?membership=manage")).status()).toBe(403);

  // A real write in the other signed browser invalidates the open form.
  await goto(page,"programmes");
  const openDesk=await (await card(page,"programmes")).json();
  const available=(desk:typeof openDesk)=>{
   const used=new Set(desk.programmes.filter((programme:{status:string})=>programme.status==="ACTIVE")
    .flatMap((programme:{sideA:{refId:string}[];sideB:{refId:string}[]})=>
     [...programme.sideA,...programme.sideB].map(person=>person.refId)));
   return desk.people.filter((person:{refId:string})=>!used.has(person.refId));
  };
  const create=page.locator(".ppw-programme-create-fold");
  await expect(create.locator("summary")).toBeVisible();
  const initialCount=await page.locator(".ppw-programme-switch").count();
  await create.locator("summary").click();
  const selection=available(openDesk);
  for(const [side,index] of [["A",0],["B",1]] as const){
   await create.getByRole("button",{name:new RegExp("^Side "+side+" participant 1")}).click();
   await page.getByRole("dialog",{name:"Side "+side+" participant 1"})
    .getByRole("button",{name:selection[index].name,exact:true}).click();
  }
  const rivalDesk=await (await card(rival,"programmes")).json();
  const rivalSelection=available(rivalDesk);
  const revised=await card(rival,"startProgramme",{requestId:randomUUID(),expectedRevision:rivalDesk.worldRevision,
   sideA:[{kind:"PERSON",refId:rivalSelection[0].refId}],
   sideB:[{kind:"PERSON",refId:rivalSelection[1].refId}]});
  expect(await revised.json()).toMatchObject({status:"APPLIED"});
  await button(page,"Start rivalry").click();
  await expect(page.getByText("The World changed. Review the refreshed details, then save your selection again.")).toBeVisible();
  await expect(page.locator(".ppw-programme-switch")).toHaveCount(initialCount);
  await button(page,"Start rivalry").click();
  await expect(page.locator(".ppw-programme-switch")).toHaveCount(initialCount+1);
  await page.reload();
  await expect(page.locator(".ppw-programme-switch")).toHaveCount(initialCount+1);

  await page.getByRole("button",{name:"Promoter profile"}).click();
  await page.getByRole("dialog").getByRole("button",{name:"Game Settings",exact:true}).click();
  await expect(page.getByRole("heading",{name:"World invitations"})).toBeVisible();
  await expect(page.getByText("2 of 2 manager seats filled")).toBeVisible();
  await page.getByLabel("World capacity").selectOption("5");
  await button(page,"Save capacity").click();
  await expect(page.getByText("2 of 5 manager seats filled")).toBeVisible();

  const invited:Page[]=[];
  let previousKey="";
  for(const [i,width] of [320,390,430].entries()){
   const player=await managerPage(width);
   const label="Invited manager "+(i+3);
   const token=await invite(label);
   const secret=await activate(player,token);
   if(i===0)previousKey=secret;
   await onboarding(player,["Third Manager","Fourth Manager","Fifth Manager"][i]!,companies[i+2]!);
   await readiness(player,i+3);
   const partnerView=await (await card(page,"talentSharing",{partnerPromotionId:companies[i+2]!.id})).json();
   expect(partnerView.partners).toHaveLength(i+2);
   expect(partnerView.partner.id).toBe(companies[i+2]!.id);
   expect((await (await card(page,"talentSharing")).json()).pact).toEqual(signedLoan);
   expect((await (await card(player,"talentSharing")).json()).pact).toBeNull();
   expect((await (await card(page,"sharedSupershow")).json()).event)
    .toMatchObject({id:joint.showId,approvedYou:true,approvedPartner:true});
   expect((await (await card(player,"sharedSupershow")).json()).event).toBeNull();
   if(evidence)await player.screenshot({path:resolve(evidence,"world-readiness-"+width+".png")});
   invited.push(player);
  }
  const owner=await session(page),third=invited[0]!;
  const owned=await session(third);
  const privateNote="A private outline for this office";
  const outline={requestId:randomUUID(),expectedRevision:owned.overview.world.revision,
   notes:[{year:1,week:3,note:privateNote}]};
  expect(await (await card(third,"saveCreativeOutline",outline)).json()).toMatchObject({status:"APPLIED"});
  const [lockClock]=await withSqlClient(db.pool,tx=>tx.query<{next_lock_at:Date}>(
   "SELECT next_lock_at FROM ppw_worlds WHERE world_id=$1",[worldId]));
  await withSqlClient(db.pool,tx=>tx.query(
   "UPDATE ppw_worlds SET next_lock_at=clock_timestamp()-interval '1 minute' WHERE world_id=$1",[worldId]));
  try{
   expect(await (await card(third,"saveCreativeOutline",outline)).json()).toMatchObject({status:"REPLAYED"});
   const revision=(await session(third)).overview.world.revision;
   expect((await card(third,"saveCreativeOutline",{...outline,requestId:randomUUID(),expectedRevision:revision})).ok()).toBe(false);
  }finally{
   await withSqlClient(db.pool,tx=>tx.query("UPDATE ppw_worlds SET next_lock_at=$2 WHERE world_id=$1",
    [worldId,lockClock!.next_lock_at]));
  }
  expect((await card(third,"saveCreativeOutline",{...outline,notes:[{year:1,week:3,note:"Changed terms"}]})).ok()).toBe(false);
  expect(await (await card(third,"planner")).text()).toContain(privateNote);
  const show=owned.overview.promotion.latestShows[0];
  const result=await card(third,"results",{showId:show.showId});
  expect(result.ok()).toBe(true);
  await goto(third,"home");
  await third.getByRole("button",{name:"Read "+show.showName+" · TV",exact:true}).click();
  await expect(third.getByRole("heading",{name:show.showName,exact:true}).first()).toBeVisible();
  await third.getByRole("link",{name:"Book",exact:true}).click();
  await expect(third.getByRole("heading",{name:"Show Planner",exact:true})).toBeVisible();
  expect((await card(third,"results",{promotionId:owner.overview.promotion.id,
   showId:owner.overview.promotion.latestShows[0].showId})).ok()).toBe(false);
  expect((await card(third,"programmes",{promotionId:owner.overview.promotion.id})).ok()).toBe(false);
  expect((await card(third,"contracts",{promotionId:owner.overview.promotion.id})).ok()).toBe(false);
  expect((await third.request.get(host.origin+"/api/admin")).status()).toBe(403);
  await goto(third,"settings");
  await expect(third.getByRole("heading",{name:"World invitations"})).toHaveCount(0);
  const oldSession=await managerPage(390);
  await oldSession.context().addCookies(await third.context().cookies(host.origin));
  const otherTab=await third.context().newPage();
  await goto(otherTab,"book");
  await expect(otherTab.getByRole("heading",{name:"Show Planner",exact:true})).toBeVisible();
  await button(third,"Leave World").click();
  await third.getByRole("dialog",{name:"Leave the World?"}).getByRole("button",{name:"Leave World",exact:true}).click();
  await expect(button(third,"Sign in")).toBeVisible();
  expect((await oldSession.request.get(host.origin+"/api/session")).status()).toBe(401);
  process.env.PPW_MPR9_ENABLED="0";
  try{
   expect((await oldSession.request.get(host.origin+"/api/session")).status()).toBe(401);
   expect((await signedPost(page,"/api/join",{})).status()).toBe(409);
   expect((await card(page,"talentSharing")).ok()).toBe(true);
  }finally{process.env.PPW_MPR9_ENABLED="1";}
  await otherTab.reload();
  await expect(button(otherTab,"Sign in")).toBeVisible();
  expect((await oldSession.request.post(host.origin+"/api/auth",{headers:{origin:host.origin},
   data:{invited:true,accessCode:previousKey}})).status()).toBe(401);

  await readiness(page,4);
  await goto(page,"settings");
  const outgoing=page.locator(".ppw-invitation-desk .ppw-home-recovery-row").filter({hasText:"Invited manager 3"});
  await expect(outgoing).toContainText("Revoked");
  if(evidence)await page.locator(".ppw-invitation-desk").screenshot({
   path:resolve(evidence,"owner-invitations-390.png")});
  await outgoing.getByRole("button",{name:"Issue fresh code"}).click();
  const replacement=page.getByLabel("New invitation code");
  await expect(replacement).toBeVisible();
  await activate(third,await replacement.inputValue());
  await button(page,"Hide invitation code").click();
  await onboarding(third,"Third Manager",companies[2]!);
  const restored=await session(third);
  expect(restored.controlTenure).not.toBe(owned.controlTenure);
  expect(await (await card(third,"planner")).text()).not.toContain(privateNote);
  expect((await card(third,"saveCreativeOutline",outline)).ok()).toBe(false);
  expect((await oldSession.request.get(host.origin+"/api/session")).status()).toBe(401);
  expect(restored.overview.promotion.cash).toBe(owned.overview.promotion.cash);
  expect(restored.overview.promotion.latestShows.map((item:{showId:string})=>item.showId))
   .toEqual(owned.overview.promotion.latestShows.map((item:{showId:string})=>item.showId));
  await readiness(third,5);
  for(const [i,width] of [320,390,430].entries()){
   const guest=invited[i]!;
   const panel=await readiness(guest,5);
   await panel.evaluate(node=>node.scrollIntoView({block:"center"}));
   if(evidence)await guest.screenshot({path:resolve(evidence,"five-managers-"+width+".png")});
  }
  for(const guest of invited){
   const response=await signedPost(guest,"/api/join?membership=leave",{confirm:true});
   expect(response.ok()).toBe(true);
   expect((await response.json()).result.transferPending).toBe(false);
  }
  await readiness(page,2);
  expect((await (await card(page,"talentSharing")).json()).pact).toEqual(signedLoan);
  expect((await (await card(page,"sharedSupershow")).json()).event)
   .toMatchObject({id:joint.showId,approvedYou:true,approvedPartner:true});
  const rivalState=await session(rival);
  const loggedOut=await managerPage(320);
  await loggedOut.context().addCookies(await rival.context().cookies(host.origin));
  expect((await rival.request.delete(host.origin+"/api/auth",{
   headers:{origin:host.origin,"x-ppw-csrf":rivalState.csrfToken}
  })).ok()).toBe(true);
  expect((await loggedOut.request.get(host.origin+"/api/session")).status()).toBe(401);
  const suspended=await signedPost(page,"/api/join?membership=manage",{
   action:"REVOKE",id:"account:"+rivalManagerId,generation:0,
  });
  expect((await suspended.json()).result.transferPending).toBe(true);
  process.env.PPW_MPR9_ENABLED="0";
  try{
   expect((await rival.request.post(host.origin+"/api/auth",{headers:{origin:host.origin},
    data:{playerId:rivalManagerId,accessCode}})).status()).toBe(401);
   expect((await (await card(page,"talentSharing")).json()))
    .toMatchObject({hasOtherHumanController:true,partnerAvailable:false,partners:[],pact:signedLoan});
  }finally{process.env.PPW_MPR9_ENABLED="1";}
  const [clock]=await withSqlClient(db.pool,tx=>tx.query(
   "SELECT week,phase FROM ppw_worlds WHERE world_id=$1",[worldId]));
  expect(clock).toEqual({week:2,phase:"OPEN"});
  expect(host.providerRequests).toBe(0);
  expect(host.overlappingSqlQueries).toBe(0);
 }finally{
  await Promise.all(contexts.map(context=>context.close()));
  await host.close();await db.close();
 }
});
