import {test,expect} from "@playwright/test";
const overview={world:{revision:7,name:"PPW World",year:1,week:15,phase:"OPEN",
 nextLockEpoch:Date.now()/1000+10000,serverEpoch:Date.now()/1000},
 membership:"ACTIVE",promotion:{id:"chaotic",name:"Chaotic Wrestling Alliance",
 tier:"LOCAL",cash:200000,debt:0,lastWeeklyNet:0,financialDistress:"HEALTHY"}};
const session={worldId:"world",playerId:"owner",csrfToken:"secret",overview,
 availablePromotions:[]};
test("320px My Championships can create independent women's and secondary titles without crowning anyone",async({page})=>{
 await page.setViewportSize({width:320,height:744});
 const posted:string[]=[];let revision=7;
 const titles=[
  {promotionId:"chaotic",championshipId:"world",name:"Chaotic World Championship",
   promotionName:"Chaotic Wrestling Alliance",division:"SINGLES",bookingDivision:null as string|null,
   titleRole:"PRIMARY",status:"ACTIVE",prestige:50,currentReignId:null,
   holderId:null,holderType:null,holderName:null,defenses:0},
  {promotionId:"chaotic",championshipId:"tag",name:"Chaotic Tag Championship",
   promotionName:"Chaotic Wrestling Alliance",division:"TAG",bookingDivision:null,
   titleRole:"PRIMARY",status:"ACTIVE",prestige:45,currentReignId:null,
   holderId:null,holderType:null,holderName:null,defenses:0}
 ];
 await page.route("**/api/session",r=>r.fulfill({json:session}));
 await page.route("**/api/card",r=>{
  const p=r.request().postDataJSON() as {method:string;kind?:string;
   name?:string;expectedRevision?:number};
  if(p.method==="championships")return r.fulfill({json:{worldName:"PPW World",
   year:1,week:15,worldRevision:revision,canEdit:true,
   viewerPromotionId:"chaotic",titles}});
  if(p.method==="createChampionship"){
   expect(p.expectedRevision).toBe(revision);
   posted.push(String(p.kind));
   const women=p.kind==="WOMEN_SINGLES",id=women?"women":"secondary";
   titles.push({...titles[0]!,championshipId:id,name:String(p.name),
    bookingDivision:women?"WOMEN":"MEN",titleRole:women?"PRIMARY":"SECONDARY"});
   revision++;return r.fulfill({json:{status:"APPLIED",revision}});
  }
  return r.fulfill({json:{}});
 });
 await page.goto("/#/championships");
 await page.getByRole("button",{name:/Create Championship/}).click();
 await expect(page.getByRole("group",{name:"Championship division"})).toBeVisible();
 await expect(page.getByLabel("Championship name")).toHaveValue(/Intercontinental/);
 await page.getByRole("button",{name:"Create vacant title"}).click();
 await expect(page.getByText("Chaotic Wrestling Alliance Intercontinental Championship")).toBeVisible();
 await page.getByRole("button",{name:/Create Championship/}).click();
 await page.getByRole("button",{name:"Women\'s singles",exact:true}).click();
 await page.getByRole("button",{name:"Create vacant title"}).click();
 await expect(page.getByText("Chaotic Wrestling Alliance Women's Championship")).toBeVisible();
 expect(posted).toEqual(["SECONDARY_MEN","WOMEN_SINGLES"]);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
  .toBeLessThanOrEqual(1);
});

for(const width of [320,390,430,1280]){
 test(`Championships show the lineal and interim holders at ${width}px`,async({page},info)=>{
  await page.setViewportSize({width,height:820});
  let active=false;
  const title={promotionId:"chaotic",championshipId:"territory",name:"Territory Championship",
   promotionName:"Chaotic Wrestling Alliance",division:"SINGLES",
   status:"ACTIVE",prestige:65,currentReignId:"lineal",holderId:"lineal-holder",
   holderType:"PERSON",holderName:"The Lineal Champion",defenses:3};
  await page.route("**/api/session",r=>r.fulfill({json:session}));
  await page.route("**/api/card",r=>{
   const p=r.request().postDataJSON();
   switch(p.method){
    case "championships":
     return r.fulfill({json:{worldName:"PPW World",year:1,week:15,worldRevision:active?8:7,
      canEdit:true,viewerPromotionId:"chaotic",titles:[{...title,...(active?{
       interim:{holderName:"The Interim Champion",defenses:2,unifyByWeekIndex:19}
      }:{interimEligible:true})}]}});
    case "changeInterimTitle":
     expect(p).toMatchObject({expectedRevision:7,championshipId:"territory",action:"OPEN"});
     active=true;
     return r.fulfill({json:{status:"APPLIED",revision:8}});
    case "championshipHistory":
     return r.fulfill({json:{championship:title,nextCursor:null,reigns:active?[
      {reignId:"interim",holderId:"interim-holder",holderType:"PERSON",
       holderName:"The Interim Champion",status:"ACTIVE",startWeekIndex:13,endedWeekIndex:null,
       defenses:2,isCurrent:false,reignKind:"INTERIM"},
      {reignId:"lineal",holderId:"lineal-holder",holderType:"PERSON",
       holderName:"The Lineal Champion",status:"ACTIVE",startWeekIndex:10,endedWeekIndex:null,
       defenses:3,isCurrent:true}
     ]:[]}});
    default:return r.fulfill({json:{}});
   }
  });
  await page.goto("/#/championships");
  await page.locator("summary").filter({hasText:"Territory Championship"}).click();
  await page.getByRole("button",{name:"Open interim championship",exact:true}).click();
  const dialogue=page.getByRole("dialog");
  await expect(dialogue).toBeVisible();
  await dialogue.getByRole("button",{name:"Open interim championship",exact:true}).click();
  await expect(page.locator(".ppw-belt-reign-title")).toHaveText("LINEAL CHAMPION");
  await expect(page.getByRole("heading",{name:"Interim championship",exact:true})).toBeVisible();
  await expect(page.getByText("Unification window through", {exact:false})).toBeVisible();
  await expect(page.locator(".ppw-title-reign-state").getByText("INTERIM CHAMPION",{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  await page.screenshot({path:info.outputPath("interim-championship-"+width+".png"),fullPage:true});
 });
}
