import {revealAllOwnedResults} from "../fixtures/reveal-results.js";
import {resolve} from "node:path";
import {expect,test} from "@playwright/test";
import {capture} from "../fixtures/milestone11-capture.js";
import {startMilestone8Host} from "../fixtures/milestone8-local-host.js";
import {accessCode,disposableDatabaseUrl,managerId,promotionId} from "../fixtures/milestone8-local-world.js";

const worldId=process.env.PPW_M8_EXISTING_WORLD;
const baseline=process.env.PPW_M8_BASELINE==="1";
test.skip(!worldId||!process.env.PPW_M8_DATABASE_URL||!process.env.PPW_M8_EVIDENCE,
 "Use an existing disposable signed career World and a local evidence directory.");

test("the signed career journey is readable in Office, Talent Market, Ringside and the public wire",async({page})=>{
 const host=await startMilestone8Host(resolve(process.env.PPW_M8_APP_ROOT??"."),
  disposableDatabaseUrl(process.env.PPW_M8_DATABASE_URL).href,worldId!);
 try{
  const go=(route:string)=>page.goto(host.origin+"/#/"+route);
  await go("home");
  await page.getByRole("textbox",{name:"Player ID"}).fill(managerId);
  await page.getByRole("textbox",{name:"Private access code"}).fill(accessCode);
  await page.getByRole("button",{name:"Sign in",exact:true}).tap();
  await expect(page.getByRole("heading",{name:"Promoter’s Office"})).toBeVisible();
  await capture(page,"office");
  const session=await (await page.request.get(host.origin+"/api/session")).json();
  const headers={origin:host.origin,"x-ppw-csrf":session.csrfToken};
  async function card(method:string,fields:Record<string,unknown>={}){
   const response=await page.request.post(host.origin+"/api/card",{headers,
    data:{method,worldId,promotionId,showId:"tv-13",...fields}});
   expect(response.ok()).toBe(true);
   return response.json();
  }
  const profile=await card("wrestlerProfile",{personId:"will-ospreay"});
  const staff=await card("staff");
  let scout=staff.employees.find((member:{role:string})=>member.role==="SCOUT");
  if(!scout){
   scout=staff.market.find((candidate:{role:string})=>candidate.role==="SCOUT");
   expect(scout).toBeTruthy();
   expect(await card("hireStaff",{requestId:"hire-scout-for-visual-review",expectedRevision:profile.worldRevision,
    staffId:scout.staffId,weeklySalary:scout.weeklySalary,termWeeks:52})).toMatchObject({status:"APPLIED"});
  }
  await go("staff");
  const brief=page.locator(".ppw-staff-meeting-brief").filter({hasText:scout.name});
  await brief.locator("summary").click();
  await expect(brief.getByText("Mara Vale",{exact:true})).toBeVisible();
  await capture(page,"scouting",brief.locator(".ppw-staff-scout-pick").first());

  await go("market");
  await page.getByRole("searchbox",{name:"Search wrestlers"}).fill("Mara Vale");
  const recruit=page.locator(".ppw-directory-card").filter({hasText:"Mara Vale"});
  await recruit.locator("summary").click();
  await expect(recruit.getByRole("button",{name:/Make contract offer/})).toBeVisible();
  if(!baseline)await expect(recruit.getByText("Development outlook")).toBeVisible();
  await capture(page,"market",recruit.locator("summary"));

  const week=profile.careerBreakthrough?.week??4;
  await go("results");
  const event=page.getByRole("button",{name:new RegExp("^Y1 W"+week+" Ascension")});
  await event.click();
  if(!baseline)await revealAllOwnedResults(page);
  await expect(page.getByRole("heading",{name:"The moments that mattered"})).toBeVisible();
  if(!baseline)await expect(page.getByRole("heading",{name:"Will Ospreay breaks through"})).toBeVisible();
  await capture(page,"ringside",page.locator(".ppw-ringside-moments"));
  await page.getByRole("button",{name:"After the Bell"}).click();
  await expect(page.locator(".ppw-post-show-brief")).toBeVisible();
  await capture(page,"after-the-bell",page.locator(".ppw-post-show-brief"));

  await go("news");
  await expect(page.getByRole("button",{name:"Official News"})).toBeVisible();
  const thread=page.locator(".ppw-news-official .ppw-hot-tag-thread:visible").first();
  await expect(thread).toBeVisible();
  await capture(page,"news");
  await thread.locator("summary").click();
  await expect(thread.locator(".ppw-hot-tag-news-post").first()).toBeVisible();
  await capture(page,"hot-tag",thread);
  await page.getByRole("button",{name:"Dirt Sheets"}).click();
  await expect(page.getByRole("button",{name:"Dirt Sheets"})).toHaveAttribute("aria-current","page");
  await capture(page,"dirt-sheets");
  expect(host.providerRequests).toBe(0);
 }finally{await host.close();}
});
