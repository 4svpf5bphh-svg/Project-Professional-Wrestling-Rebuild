import {test,expect} from "@playwright/test";
test("Staff Office sounds like distinct named colleagues, and opening advice never refetches",async({page})=>{
 await page.setViewportSize({width:320,height:720});
 const overview={world:{revision:4,name:"Genesis",year:1,week:5,phase:"OPEN",
  nextLockEpoch:Date.now()/1000+5000,serverEpoch:Date.now()/1000},
  membership:"ACTIVE",promotion:{id:"local",name:"Local Wrestling",
   tier:"LOCAL",cash:200000,debt:0}};
 const session={worldId:"genesis",playerId:"owner",csrfToken:"opaque",
  overview,availablePromotions:[]};
 const roles=[
  {role:"CREATIVE",staffName:"Emilia Fox",personality:"ECCENTRIC",urgency:"ACTION",nextStep:"Write a fresh scene with a clear motive.",
   message:"One active story has repeated its recent beats. We need a fresh chapter.",
   target:"programmes"},
  {role:"MEDICAL",staffName:"Dr Hart",personality:"PATIENT",urgency:"CLEAR",
   message:"No contracted wrestlers currently have an active medical restriction on record.",
   target:"roster"},
  {role:"ROAD_AGENT",staffName:null,personality:null,urgency:"CLEAR",
   message:"We have no recent completed match to assess.",target:"gorilla"}
 ];
 const staff={year:1,week:5,worldRevision:4,canEdit:true,
  allowUnfinishedFallback:false,allowLogisticsFallback:false,
  autoRenewSameTerms:false,permittedDays:[],permittedVenueIds:[],
  lockedLogisticsDelegated:false,talentManager:null,
  availableManagers:[],weeklyPayroll:0,promotionCash:200000,
  employees:[],market:[],employmentHistory:[],venues:[],
  meetings:roles,scoutReport:[],notices:[]};
 let reads=0,consultations=0;
 await page.route("**/api/session",r=>r.fulfill({json:session}));
 await page.route("**/api/card",r=>{
  const method=r.request().postDataJSON().method;
  if(method==="staffConsultation"){
   consultations++;
   if(consultations===1)return r.fulfill({json:{status:"PENDING",year:1,week:5,revision:4,items:[]}});
   if(consultations===2)return r.fulfill({json:{status:"UNAVAILABLE",year:1,week:5,revision:4,items:[]}});
   return r.fulfill({json:{status:"READY",year:1,week:5,revision:4,items:[
    {key:"staff-CREATIVE",role:"CREATIVE",staffName:"Emilia Fox",target:"programmes",
     opinion:"I'd rather give the crowd a fresh question than another familiar answer.",
     suggestion:"Write a fresh scene with a clear motive."}]}});
  }
  expect(method).toBe("staff");reads++;
  return r.fulfill({json:staff});
 });
 await page.goto("/#/staff");
 await page.getByText("Other departments",{exact:true}).click();
 const notes=page.locator(".ppw-staff-meeting-brief");
 await notes.first().locator("summary").click();
 await expect(notes.first().locator(".ppw-staff-agenda-headline")).toContainText(
  "Here's the part that caught my eye.");
 await expect(notes.first().locator(".ppw-staff-agenda-headline")).toContainText(
  "One active story has repeated");
 await expect(notes.first().locator(".ppw-staff-voice")).toContainText("Emilia Fox");
 await notes.nth(1).locator("summary").click();
 await expect(notes.nth(1).locator(".ppw-staff-dialogue")).toContainText(
  "For now, let's keep it steady.");
 await notes.nth(2).locator("summary").click();
 await expect(notes.nth(2).locator(".ppw-staff-dialogue")).toContainText(
  "No specialist has been hired");
 await expect(notes.first().locator(".ppw-staff-meeting-boundary")).toBeVisible();
 await expect(notes.nth(2)).toContainText(/never changes/i);
 expect(consultations).toBe(0);
 await page.getByRole("button",{name:"Ask for staff views"}).click();
 await expect(page.getByText("The weekly consultation is in progress.")).toBeVisible();
 expect(consultations).toBe(1);
 await page.getByRole("button",{name:"Check staff views"}).click();
 await expect(page.getByText(/Staff views are unavailable/)).toBeVisible();
 await expect(notes.first().getByRole("button",{name:"Review programmes"})).toBeVisible();
 await page.getByRole("button",{name:"Ask for staff views"}).click();
 await expect(notes.first().locator(".ppw-staff-consultation-note")).toContainText("fresh question");
 await expect(notes.first().locator(".ppw-staff-consultation-note")).toContainText("Emilia Fox");
 await expect(notes.first().locator(".ppw-staff-meeting-recommendation")).toHaveCount(1);
 await expect(notes.first().getByRole("button",{name:"Review programmes"})).toHaveCount(1);
 const nav=page.getByRole("navigation",{name:"Staff Office sections"});
 await nav.getByRole("button",{name:"My Staff"}).click();
 await nav.getByRole("button",{name:"Staff Meeting"}).click();
 await expect(notes.first().locator(".ppw-staff-consultation-note")).toContainText("fresh question");
 await expect(page.getByRole("button",{name:"Ask for staff views"})).toHaveCount(0);
 expect(consultations).toBe(3);
 await notes.nth(2).getByRole("button",{name:"Browse staff for this role"}).click();
 await expect(page.getByRole("button",{name:"Staff Market"}))
  .toHaveAttribute("aria-current","page");
 expect(reads).toBe(1);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
  .toBeLessThanOrEqual(1);
});
