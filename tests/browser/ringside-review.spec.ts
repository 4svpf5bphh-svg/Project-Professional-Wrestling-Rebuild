import {revealAllOwnedResults} from "../fixtures/reveal-results.js";
import {test,expect,type Locator} from "@playwright/test";
import {mkdirSync} from "node:fs";
const images="test-results/presentation-screenshots";
mkdirSync(images,{recursive:true});
const overview={world:{revision:4,name:"Genesis",year:1,week:5,phase:"OPEN"},
 membership:"ACTIVE",promotion:{id:"aew",name:"AEW",tier:"GLOBAL",cash:5000000,debt:0}};
const session={worldId:"genesis",playerId:"booker",csrfToken:"fixture",
 overview,availablePromotions:[]};
const show={showId:"omega-night",showName:"Dynamite",bookingClass:"REGULAR",
 year:1,week:4,crowdResponse:84,matchCount:1,angleCount:1,
 staffReport:{reporter:"Alex Stone",staffId:"agent",headline:"A strong main event",
  praise:"The main event delivered.",concern:"Keep the next card tighter.",
  recommendation:"Give the rivalry room to grow.",strongestMatchId:"omega-match",reviewedMatches:1},
 entries:[
  {slotId:"omega-match",position:0,type:"MATCH",headline:"Kenny Omega def. Samoa Joe",
   summary:"Omega won by a clean pinfall",crowdResponse:89,outcome:"CLEAN_PIN",
   actorIds:["omega","joe"],targetIds:[],
   matchContext:{format:"SINGLES",intent:"COMPETITIVE",plannedMinutes:18,
    sides:[["Kenny Omega"],["Samoa Joe"]],
    sideParticipants:[[{personId:"omega",name:"Kenny Omega"}],
     [{personId:"joe",name:"Samoa Joe"}]],winnerNames:["Kenny Omega"],
    championshipContested:false,isMainEvent:true},
   fallout:{ratingStars:4.5,actualMinutes:18,injuries:[],eliminations:[]},
   audienceReaction:{taste:"TECHNIQUE",reason:"STYLE_FIT",investment:77,
    performers:[{personId:"omega",kind:"HEEL_CHEERS"}]},
   performerIdentities:[{personId:"omega",ringName:"Kenny Omega",character:"The Cleaner",
    style:"ALL_ROUNDER",signatureMoves:["V-Trigger","Snap Dragon Suplex"],
    finishingMoves:["One Winged Angel"],source:"WORLD_RECORD"}]},
  {slotId:"angle",position:1,type:"SEGMENT",headline:"Ringside confrontation",
   summary:"The challenge took place",outcome:"HAPPENS",crowdResponse:74,
   actorIds:[],targetIds:[],segmentKind:"PROMO"}
 ]};
const review={showHeadline:"Omega gives Dynamite its spark",
 opening:"The show built around a heated singles encounter with an undeniable main event.",
 closing:"The main event delivered where the early card occasionally lacked urgency.",
 slots:[{slotId:"omega-match",headline:"Omega takes the win",
  recap:"Joe threw heavy leather, but Omega's V-Trigger opened the door to the One Winged Angel and a clean pin."},
 {slotId:"angle",headline:"A challenge made",recap:"A pointed microphone exchange held the audience's attention."}]};

test("Results line up competitors in singles, tag, triple threat and four-way draws",async({page})=>{
 const wrestlers=["The International Junior Heavyweight Champion", "Okada", "Místico", "Joe"];
 const examples=[{format:"SINGLES",sides:[[0],[1]],winner:[0]},
  {format:"TAG",sides:[[0,1],[2,3]],winner:[2,3]},
  {format:"TRIPLE_THREAT",sides:[[0],[1],[2]],winner:[1]},
  {format:"FATAL_FOUR_WAY",sides:[[0],[1],[2],[3]],winner:[]}];
 const result={...show,angleCount:0,matchCount:examples.length,entries:examples.map(({format,sides,winner},position)=>({
  ...show.entries[0],slotId:"format-"+position,position,outcome:winner.length?"CLEAN_PIN":"TIME_LIMIT_DRAW",
  matchContext:{format,sideParticipants:sides.map(side=>side.map(i=>({personId:"fixture-"+i,name:wrestlers[i]}))),
   sides:sides.map(side=>side.map(i=>wrestlers[i])),winnerNames:winner.map(i=>wrestlers[i]),isMainEvent:position===3},
 }))};
 await page.route("**/api/session",route=>route.fulfill({json:session}));
 await page.route("**/api/card",route=>route.fulfill({json:
  route.request().postDataJSON().method==="resultsArchive"?{items:[{...result,entries:undefined}],nextCursor:null}:result}));
 await page.route("**/api/results-commentary",route=>route.fulfill({json:{status:"unavailable"}}));
 await page.goto("/#/results");
 await page.getByRole("button",{name:/Read ringside report/}).click();
 await revealAllOwnedResults(page);
 const lineups=page.getByLabel("Match competitors");
 await expect(lineups).toHaveCount(4);
 for(const width of [320,390,430]){
  await page.setViewportSize({width,height:844});
  for(const [index,{winner,sides}] of examples.entries()){
   const lineup=lineups.nth(index);
   await expect(lineup.getByText("WINNER",{exact:true})).toHaveCount(winner.length);
   const boxes=await lineup.locator(".ppw-result-competitor").evaluateAll(nodes=>nodes.map(node=>({
    portrait:node.querySelector(".ppw-result-photo")!.getBoundingClientRect().top,
    name:node.querySelector(".ppw-result-competitor-name")!.getBoundingClientRect().top,
   })));
   expect(boxes).toHaveLength(sides.flat().length);
   const rows=sides.length>2?[boxes.slice(0,2),boxes.slice(2)]:[boxes];
   for(const row of rows){
    for(const box of row){
     expect(Math.abs(box.portrait-row[0]!.portrait)).toBeLessThanOrEqual(1);
     expect(Math.abs(box.name-row[0]!.name)).toBeLessThanOrEqual(1);
    }
   }
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
 }
});

async function textContrast(locator:Locator){
 return locator.evaluate(element=>{
  const channels=(color:string)=>color.match(/[\d.]+/g)!.map(Number);
  const paint=(front:number[],back:number[])=>{
   const alpha=front[3]??1;
   return back.map((value,index)=>front[index]!*alpha+value*(1-alpha));
  };
  const luminance=(color:number[])=>color.slice(0,3).reduce((sum,value,index)=>{
   const channel=value/255;
   return sum+[.2126,.7152,.0722][index]!*
    (channel<=.04045?channel/12.92:((channel+.055)/1.055)**2.4);
  },0);
  const layers:number[][][]=[];
  for(let node:Element|null=element;node;node=node.parentElement){
   const style=getComputedStyle(node);
   const background=channels(style.backgroundColor);
   // Check every gradient stop as well as translucent paint on ancestor surfaces.
   const stops=style.backgroundImage.match(/rgba?\([^)]+\)/g)?.map(channels)??[];
   layers.unshift([background],...(stops.length?[stops]:[]));
   if((background[3]??1)===1||stops.length&&stops.every(stop=>(stop[3]??1)===1))break;
  }
  const backgrounds=layers.reduce((colors,layer)=>
   colors.flatMap(back=>layer.map(front=>paint(front,back))),[[255,255,255]]);
  const foreground=channels(getComputedStyle(element).color);
  return Math.min(...backgrounds.map(back=>{
   const levels=[luminance(paint(foreground,back))+.05,luminance(back)+.05].sort((a,b)=>b-a);
   return levels[0]!/levels[1]!;
  }));
 });
}

for(const skin of [null,"TERRITORY_TV","FIGHT_NIGHT","UNDERGROUND_ZINE","RETRO_BOOKER_02"]){
 for(const bookingClass of ["REGULAR","PREMIUM"] as const){
  const premium=bookingClass==="PREMIUM";
  test(`Results text and selected section contrast · ${skin??"Default"} · ${premium?"PPV":"TV"}`,
   async({page})=>{
    await page.setViewportSize({width:390,height:844});
    let resultReads=0,commentaryReads=0;
    let releaseReview!:()=>void;
    const pendingReview=new Promise<void>(resolve=>{releaseReview=resolve;});
    const showName=premium?"The Lottery":show.showName;
    const audience=premium?{format:"PPV",ppvBuys:18000,householdRating:null,estimatedViewers:null}:
     {format:"TV",householdRating:.8,estimatedViewers:1350000,ppvBuys:null};
    const result={...show,showName,bookingClass,audience,promotionName:"AEW",resultsSkin:skin,
     broadcastPackage:"PRIZEFIGHT",eventPosterStyle:premium?"INFERNO":null};
    await page.route("**/api/session",r=>r.fulfill({json:session}));
    await page.route("**/api/card",r=>{
     const method=r.request().postDataJSON().method;
     if(method==="results")resultReads++;
     return r.fulfill({json:method==="resultsArchive"?{
      items:[{...result,entries:undefined}],nextCursor:null}:result});
    });
    await page.route("**/api/results-commentary",async r=>{
     commentaryReads++;
     await pendingReview;
     return r.fulfill({json:{status:"ready",review}});
    });
    await page.goto("/#/results");
    await page.getByRole("button",{name:/Read ringside report/}).click();
    await revealAllOwnedResults(page);
    const report=page.locator(".ppw-results");
    const editorialStatus=report.locator(".ppw-ringside-ai-status");
    const story=report.locator(".ppw-result-match .ppw-ringside-slot").first();
    const angle=report.locator(".ppw-result-angle .ppw-ringside-slot").first();
    try{
     await expect(story).toBeVisible();
     await expect(story).not.toHaveText("");
     await expect(angle).toBeVisible();
     expect.soft(await textContrast(story),"fallback match narrative").toBeGreaterThanOrEqual(4.5);
     expect.soft(await textContrast(angle),"fallback segment narrative").toBeGreaterThanOrEqual(4.5);
     expect.soft(await textContrast(editorialStatus),"article loading label").toBeGreaterThanOrEqual(4.5);
     const nav=report.getByRole("navigation",{name:"Show report sections"});
     const full=nav.getByRole("button",{name:"Full show",exact:true});
     const after=nav.getByRole("button",{name:"After the Bell",exact:true});
     await expect(full).toHaveAttribute("aria-pressed","true");
     await expect(after).toHaveAttribute("aria-pressed","false");
     const light=await full.evaluate(el=>getComputedStyle(el).backgroundColor);
     const dark=await after.evaluate(el=>getComputedStyle(el).backgroundColor);
     expect.soft(light,"selected and unselected backgrounds").not.toBe(dark);
     expect.soft(await textContrast(full),"selected tab label").toBeGreaterThanOrEqual(4.5);
     expect.soft(await textContrast(after),"unselected tab label").toBeGreaterThanOrEqual(4.5);
     await after.click();
     await expect(after).toHaveAttribute("aria-pressed","true");
     await expect(full).toHaveAttribute("aria-pressed","false");
     await expect(after).toHaveCSS("background-color",light);
     await expect(full).toHaveCSS("background-color",dark);
     await expect(report.locator('.ppw-results-page[data-page="after"]')).toBeVisible();
     const cheers=report.getByRole("region",{name:"Post-show review"}).getByText("They cheered Kenny Omega",{exact:true});
     await expect(cheers).toBeVisible();
     expect.soft(await textContrast(cheers),"individual crowd reaction").toBeGreaterThanOrEqual(4.5);
     await report.getByRole("heading",{name:"The night in numbers"}).click();
     const counts=report.locator('.ppw-results-page[data-page="after"] .ppw-result-pulse-stat').first();
     expect.soft(await textContrast(counts.locator("strong")),"post-show count").toBeGreaterThanOrEqual(4.5);
     expect.soft(await textContrast(counts.locator("span")),"post-show count label").toBeGreaterThanOrEqual(4.5);
     await full.click();
     const certifiedScore=report.locator(".ppw-result-meter").first();
     expect.soft(await textContrast(certifiedScore),"certified entry crowd score").toBeGreaterThanOrEqual(4.5);
     await expect(report.locator(".ppw-pulse-night-ribbon")).toHaveCount(0);
     if(premium){
      const poster=report.locator(".ppw-results-event-poster .ppw-event-poster");
      await expect(poster).toHaveAttribute("data-poster","inferno");
      await expect(poster.locator(".ppw-ep-title")).toHaveText("The Lottery");
      await expect(report.locator(".ppw-tv-opening-wrap")).toHaveCount(0);
     }else{
      await expect(report.locator(".ppw-tv-opening-wrap .ppw-tv-frame"))
       .toHaveAttribute("data-broadcast-package","prizefight");
      await expect(report.locator(".ppw-tv-opening-wrap .ppw-tv-red-label")).toHaveText("LIVE BROADCAST");
      await expect(report.locator(".ppw-results-event-poster")).toHaveCount(0);
     }
     if(skin){
      await expect(report).toHaveAttribute("data-results-skin",skin.toLowerCase().replaceAll("_","-"));
      await expect(report).not.toHaveAttribute("data-premium-poster");
     }else if(premium){
      await expect(report).toHaveAttribute("data-premium-poster","inferno");
     }
    }finally{releaseReview();}
    const headline=story.getByRole("heading",{name:"Omega takes the win"});
    const paragraph=story.locator(".ppw-ringside-slot-paragraph").first();
    await expect(headline).toBeVisible();
    await expect(paragraph).toContainText("One Winged Angel");
    expect.soft(await textContrast(headline),"provider narrative headline").toBeGreaterThanOrEqual(4.5);
    expect.soft(await textContrast(paragraph),"provider match narrative").toBeGreaterThanOrEqual(4.5);
    const angleParagraph=angle.locator(".ppw-ringside-slot-paragraph").first();
    const conclusion=report.locator(".ppw-ringside-conclusion p");
    expect.soft(await textContrast(angleParagraph),"provider segment narrative").toBeGreaterThanOrEqual(4.5);
    expect.soft(await textContrast(conclusion),"provider closing paragraph").toBeGreaterThanOrEqual(4.5);
    expect.soft(await textContrast(editorialStatus),"verified article label").toBeGreaterThanOrEqual(4.5);
    expect(resultReads).toBe(1);
    expect(commentaryReads).toBe(1);
   });
 }
}
for(const width of [320,390]){
 test(`Ringside ${width}px: visible finish, editorial and crowd coexist without Booker Breakdown`,async({page})=>{
  await page.setViewportSize({width,height:844});
  let resultReads=0,groqCalls=0;
  await page.route("**/api/session",r=>r.fulfill({json:session}));
  await page.route("**/api/card",r=>{
   const method=r.request().postDataJSON().method;
   if(method==="results")resultReads++;
   return r.fulfill({json:method==="resultsArchive"?{
    items:[{showId:"omega-night",year:1,week:4,showName:"Dynamite",
     bookingClass:"REGULAR",crowdResponse:84,matchCount:1,angleCount:1}],
    nextCursor:null}:show});
  });
  await page.route("**/api/results-commentary",r=>{
   groqCalls++;
   const request=r.request().postDataJSON();
   expect(request).toMatchObject({worldId:"genesis",promotionId:"aew",
    showId:"omega-night"});
   return r.fulfill({json:{status:"ready",review}});
  });
  await page.goto("/#/results");
  await page.getByRole("button",{name:/Read ringside report/}).click();
  await revealAllOwnedResults(page);
  await expect(page.getByRole("heading",{name:"Omega gives Dynamite its spark"})).toBeVisible();
  await expect(page.getByRole("heading",{name:"Full show",exact:true})).toBeVisible();
  await expect(page.locator(".ppw-results-steps")).toHaveCount(0);
  // Editorial follows three chapters via the bottom Next actions.
  await expect(page.getByRole("heading",{name:"HOT TAG"})).toBeHidden();
  await page.getByRole("button",{name:"After the Bell"}).click();
  await expect(page.getByRole("heading",{name:"HOT TAG"})).toBeVisible();
  await page.getByRole("button",{name:"Full show",exact:true}).click();
  await expect(page.locator(".ppw-show-breakdown,.ppw-show-transition")).toHaveCount(0);
  await expect(page.locator(".ppw-result-entry")).toHaveCount(2);
  await expect(page.locator(".ppw-results")).toHaveClass(/ppw-editorial-ready/);
   await expect(page.locator(".ppw-results")).not.toHaveAttribute("data-results-skin");
  await expect(page.locator(".ppw-result-meter").first()).toContainText(Math.round(show.entries[0]!.crowdResponse)+" / 100");
  await expect(page.locator(".ppw-ringside-slot").first()).toContainText("One Winged Angel");
  await expect(page.getByRole("heading",{name:"Omega takes the win"})).toBeVisible();
  await expect(page.locator(".ppw-ringside-conclusion")).toContainText("The main event delivered");
  await expect(page.locator(".ppw-verified-finish-details")).toHaveCount(0);
  await expect(page.locator(".ppw-result-trail").first()).toContainText("Pinfall");
  await expect(page.locator(".ppw-final-bell")).not.toContainText("The main event delivered");
  await expect(page.locator(".ppw-result-verdict, .ppw-result-competitor[data-winner]").first()).toContainText("Kenny Omega");
  await expect(page.locator(".ppw-result-trail").first()).toContainText("Pinfall");
  await expect(page.locator(".ppw-result-lineup .ppw-result-competitor")).toHaveCount(2);
  await expect(page.locator(".ppw-result-competitor-name")).toHaveText(["Kenny Omega","Samoa Joe"]);
  await expect(page.locator(".ppw-result-rating").first()).toHaveText("★ 4.50 / 5");
  await page.getByRole("button",{name:"After the Bell"}).click();
  await expect(page.getByRole("heading",{name:"HOT TAG"})).toBeVisible();
  await expect(page.locator(".ppw-pop-wrestler-post")).toHaveCount(1);
  await expect(page.locator(".ppw-pop-wrestler-post")).toContainText("Kenny Omega");
  await expect(page.locator(".ppw-pop-wrestler-post .ppw-pop-wrestler-action")).toHaveCount(3);
  await expect(page.getByRole("button",{name:"See moment"})).toBeVisible();
  await expect(page.getByRole("button",{name:"View dossier"})).toBeVisible();
  const fans=page.locator(".ppw-pop-post:not(.ppw-pop-wrestler-post)");
  await expect(fans).toHaveCount(2);
  await expect(fans.locator(".ppw-pop-avatar")).toHaveCount(2);
  await expect(fans.locator(".ppw-pop-metrics")).toHaveCount(2);
  await expect(fans.locator(".ppw-pop-handle").first()).toContainText("@");
  await expect(page.locator(".ppw-pop-social")).toContainText("Wrestler voices and fans react");
   await expect(fans.first()).toHaveCSS("color","rgb(255, 243, 238)");
   await expect(fans.locator(".ppw-pop-copy").first())
    .toHaveCSS("color","rgb(255, 244, 242)");
  await expect(page.getByRole("heading",{name:"POST-SHOW MANAGEMENT BRIEF"})).toBeVisible();
  await expect(page.getByRole("heading",{name:"What needs your attention"})).toHaveCount(0);
  await expect(page.getByRole("heading",{name:"The night in numbers"})).toBeVisible();
  await expect(page.getByRole("group",{name:"The night in numbers"})).not.toHaveAttribute("open");
  await page.getByRole("heading",{name:"The night in numbers"}).click();
  await expect(page.locator(".ppw-manager-snapshot-fact").first()).toBeVisible();
  await expect(page.locator(".ppw-manager-snapshot-fact").first()).toContainText("4.50★");
  await expect(page.getByRole("button",{name:"Meet the press"})).toHaveCount(0);
  await page.getByText("Crew and Gorilla notes",{exact:true}).click();
  await expect(page.getByRole("heading",{name:"Alex Stone · Road Agent"})).toBeVisible();
  await expect(page.locator(".ppw-post-show-road-agent")).toHaveCount(1);
  await expect(page.locator(".ppw-results-analysis")).toHaveCount(0);
  
  await expect(page.locator(".ppw-flow-track")).toHaveCount(2);
  await expect(page.locator(".ppw-booker-breakdown")).toHaveCount(0);
  await expect(page.getByText("Generate AI Review")).toHaveCount(0);
  expect(resultReads).toBe(1);expect(groqCalls).toBe(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
  await page.screenshot({path:images+"/ringside-"+width+".png",fullPage:true});
 });
}
test("Ringside unavailable: canonical facts are readable with no manual generation action",async({page})=>{
 await page.setViewportSize({width:320,height:844});
 await page.route("**/api/session",r=>r.fulfill({json:session}));
 await page.route("**/api/card",r=>r.fulfill({json:r.request().postDataJSON().method==="resultsArchive"?
  {items:[{showId:"omega-night",year:1,week:4,showName:"Dynamite",crowdResponse:84,
   matchCount:1,angleCount:1}],nextCursor:null}:show}));
 await page.route("**/api/results-commentary",r=>r.fulfill({json:{status:"unavailable"}}));
 await page.goto("/#/results");
 await page.getByRole("button",{name:/Read ringside report/}).click();
 await revealAllOwnedResults(page);
 await expect(page.locator(".ppw-ringside-slot").first()).toContainText("Kenny Omega");
 await expect(page.locator(".ppw-result-entry")).toHaveCount(2);
 await expect(page.locator(".ppw-results")).not.toHaveClass(/ppw-editorial-ready/);
 await expect(page.locator(".ppw-result-meter").first()).not.toHaveCSS("display","none");
 await expect(page.locator(".ppw-result-trail").first()).toContainText("Pinfall");
 await expect(page.locator(".ppw-ringside-conclusion")).toHaveCount(0);
 await expect(page.locator(".ppw-booker-breakdown")).toHaveCount(0);
 await expect(page.locator(".ppw-result-trail").first()).toContainText("Pinfall");
 await expect(page.getByText("Generate AI Review")).toHaveCount(0);
});

test("Fictional fan disagreement links to the certified finish on a 320px iPhone",async({page})=>{
 await page.setViewportSize({width:320,height:844});
 const dirty={...show,entries:[{
  ...show.entries[0],summary:"Omega won on a disqualification",
  outcome:"DISQUALIFICATION",
  fallout:{...show.entries[0]!.fallout,finishCheaterName:"Samoa Joe"}
 },show.entries[1]]};
 let resultsReads=0,providerReads=0;
 await page.route("**/api/session",r=>r.fulfill({json:session}));
 await page.route("**/api/card",r=>{
  if(r.request().postDataJSON().method==="results")resultsReads++;
  return r.fulfill({json:r.request().postDataJSON().method==="resultsArchive"?{
   items:[{showId:"omega-night",year:1,week:4,showName:"Dynamite",
    crowdResponse:84,matchCount:1,angleCount:1}],nextCursor:null
  }:dirty});
 });
 await page.route("**/api/results-commentary",r=>{
  providerReads++;return r.fulfill({json:{status:"unavailable"}});
 });
 await page.goto("/#/results");
 await page.getByRole("button",{name:/Read ringside report/}).click();
 await revealAllOwnedResults(page);
  await page.getByRole("button",{name:"After the Bell"}).click();
 const post=page.locator(".ppw-crowd-noise-card:not(.ppw-pop-wrestler-post)").first();
 await expect(post.locator(".ppw-crowd-noise-reply")).toContainText("The ref can be right");
 await post.click();
 await expect(page.locator(".ppw-result-match")).toHaveAttribute("open","");
 await expect(page.locator(".ppw-result-trail").first()).toContainText("Disqualification");
 expect(resultsReads).toBe(1);expect(providerReads).toBe(1);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
  .toBeLessThanOrEqual(1);
});

for(const width of [320,390]){
 test(`Post-show handoff ${width}px routes certified medical and title history without extra results reads`,async({page})=>{
  await page.setViewportSize({width,height:844});
  let reads=0;
  const receipt={...show,entries:[{
   ...show.entries[0],audienceReaction:undefined,
   fallout:{...show.entries[0]!.fallout,
    programmeSignal:"COOL_PROGRAMME",
    injuries:[{personName:"Samoa Joe",severity:"MODERATE",weeksOut:3,
     stoppage:false}],
    title:{name:"World Title",winnerName:"Kenny Omega",
     priorHolderName:"Samoa Joe",changed:true}}
  },show.entries[1]]};
  await page.route("**/api/session",r=>r.fulfill({json:session}));
  await page.route("**/api/card",r=>{
   const method=r.request().postDataJSON().method;
   if(method==="results")reads++;
   return r.fulfill({json:method==="resultsArchive"?
    {items:[{showId:"omega-night",year:1,week:4,
      showName:"Dynamite",crowdResponse:84,matchCount:1,angleCount:1}],
     nextCursor:null}:receipt});
  });
  await page.route("**/api/results-commentary",r=>r.fulfill({json:{status:"unavailable"}}));
  await page.goto("/#/results");
  await page.getByRole("button",{name:/Read ringside report/}).click();
  await revealAllOwnedResults(page);
  await page.getByRole("button",{name:"After the Bell"}).click();
  await expect(page.getByRole("heading",{name:"POST-SHOW MANAGEMENT BRIEF"})).toBeVisible();
  await expect(page.locator(".ppw-next-show-choice")).toHaveCount(3);
  await expect(page.getByRole("button",{name:"Check roster"})).toBeVisible();
  await expect(page.getByRole("button",{name:"View championships"})).toBeVisible();
  await expect(page.getByRole("button",{name:"Review programmes"})).toBeVisible();
  await expect(page.getByRole("button",{name:"Plan a show"})).toHaveCount(0);
  await expect(page.locator(".ppw-next-show-actions button")).toHaveCount(3);
  await expect(page.getByRole("button",{name:"Open wrestler dossier"})).toHaveCount(0);
  await expect(page.getByText(/who holds it now before planning/)).toBeVisible();
  await expect(page.locator(".ppw-post-show-road-agent")).toHaveCount(1);
  expect(reads).toBe(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
   .toBeLessThanOrEqual(1);
  await page.getByRole("button",{name:"View championships"}).click();
  await expect(page).toHaveURL(/#\/championships$/);
 });
 test(`Post-show handoff ${width}px keeps clean-card evidence without inventing a booking task`,async({page})=>{
  await page.setViewportSize({width,height:844});
  const one={...show,entries:[{...show.entries[0],audienceReaction:undefined,
   fallout:{...show.entries[0]!.fallout,programmeSignal:null}
  },show.entries[1]]};
  await page.route("**/api/session",r=>r.fulfill({json:session}));
  await page.route("**/api/card",r=>r.fulfill({json:
   r.request().postDataJSON().method==="resultsArchive"?
   {items:[{showId:"omega-night",year:1,week:4,
    showName:"Dynamite",crowdResponse:84,matchCount:1,angleCount:1}],nextCursor:null}:one}));
  await page.route("**/api/results-commentary",r=>r.fulfill({json:{status:"unavailable"}}));
  await page.goto("/#/results");
  await page.getByRole("button",{name:/Read ringside report/}).click();
  await revealAllOwnedResults(page);
  await page.getByRole("button",{name:"After the Bell"}).click();
  await expect(page.locator(".ppw-manager-snapshot-fact").first())
   .toContainText("4.50★");
  await expect(page.getByText(/4.50 verified stars/)).toBeVisible();
  await expect(page.locator(".ppw-next-show-choice")).toHaveCount(0);
  await expect(page.getByRole("button",{name:"Open show planner"})).toHaveCount(0);
  await expect(page.getByRole("heading",{name:"The night in numbers"})).toBeVisible();
  await page.getByText("Crew and Gorilla notes",{exact:true}).click();
  await expect(page.locator(".ppw-post-show-road-agent"))
   .toContainText("The main event delivered.");
  await expect(page).toHaveURL(/#\/results$/);
 });
}

test("premium PPV press opens on demand, saves one answer and replays without another write",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 let reads=0,answers=0,dismissals=0,stored:number|null=null,dismissed=false;
 const ppv={...show,bookingClass:"PREMIUM",showName:"Starlight PPV"};
 await page.route("**/api/session",r=>r.fulfill({json:session}));
 await page.route("**/api/card",r=>r.fulfill({json:r.request().postDataJSON().method==="resultsArchive"?
  {items:[{showId:"omega-night",year:1,week:4,showName:"Starlight PPV",
   bookingClass:"PREMIUM",crowdResponse:84,matchCount:1,angleCount:1}],
   nextCursor:null}:ppv}));
 await page.route("**/api/results-commentary",r=>r.fulfill({json:{status:"unavailable"}}));
 await page.route("**/api/media-scrum",r=>{
  const request=r.request().postDataJSON();
  expect(request).toMatchObject({promotionId:"aew",showId:"omega-night"});
  expect(r.request().headers()["x-ppw-csrf"]).toBe("fixture");
  if(request.action==="READ"){
   reads++;return r.fulfill({json:{showId:"omega-night",showName:"Starlight PPV",
    dismissed,questions:[{id:"MAIN_EVENT",journalist:"Mara Finch",
     question:"What did you make of the main event?",
     answers:["The wrestlers spoke for themselves.",
      "There will be conversations backstage.","Tune in next week."],
     answerIndex:stored}]}});
  }
  if(request.action==="DISMISS"){
   dismissals++;dismissed=true;
   return r.fulfill({json:{dismissed:true,saved:dismissals===1}});
  }
  expect(request).toMatchObject({action:"ANSWER",questionId:"MAIN_EVENT",answerIndex:1});
  answers++;stored=1;
  return r.fulfill({json:{
   questionId:"MAIN_EVENT",answerIndex:1,
   answer:"There will be conversations backstage.",saved:true
  }});
 });
 await page.goto("/#/results");
 await page.getByRole("button",{name:/Read ringside report/}).click();
 await revealAllOwnedResults(page);
 await expect(page.getByRole("heading",{name:"Full show",exact:true})).toBeVisible();
 expect(reads).toBe(0);
 await page.getByRole("button",{name:"Back to previous screen"}).click();
 await expect(page.getByRole("heading",{name:"Meet the Press"})).toHaveCount(0);
 expect(reads).toBe(0);
 await page.goto("/#/results");
 await page.getByRole("button",{name:/Read ringside report/}).click();
 await expect(page.getByRole("button",{name:"View full show",exact:true})).toHaveCount(0);
 await page.getByRole("button",{name:"After the Bell"}).click();
 await page.getByRole("button",{name:"Start press conference"}).click();
 await expect(page.getByRole("heading",{name:"Meet the Press"})).toBeVisible();
 await expect(page.getByText("What did you make of the main event?")).toBeVisible();
 await page.getByRole("button",{name:"There will be conversations backstage."}).click();
 await expect(page.getByRole("heading",{name:"AFTER THE BELL",exact:true})).toBeVisible();
 expect(reads).toBe(1);expect(answers).toBe(1);expect(dismissals).toBe(1);
 await page.getByRole("button",{name:"Revisit press conference"}).click();
 await expect(page.locator(".ppw-press-quote")).toContainText(
  "There will be conversations backstage.");
 await page.getByRole("button",{name:"Finish"}).click();
 await expect(page.getByRole("heading",{name:"AFTER THE BELL",exact:true})).toBeVisible();
 expect(reads).toBe(2);expect(answers).toBe(1);expect(dismissals).toBe(1);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
  .toBeLessThanOrEqual(1);
});

test("Ringside: partial cached article falls back to canonical results",async({page})=>{
 await page.setViewportSize({width:320,height:844});
 let reads=0,commentary=0;
 await page.route("**/api/session",r=>r.fulfill({json:session}));
 await page.route("**/api/card",r=>{
  if(r.request().postDataJSON().method==="results")reads++;
  return r.fulfill({json:r.request().postDataJSON().method==="resultsArchive"?{
   items:[{showId:"omega-night",year:1,week:4,showName:"Dynamite",
    crowdResponse:84,matchCount:1,angleCount:1}],nextCursor:null}:show});
 });
 await page.route("**/api/results-commentary",r=>{
  commentary++;
  return r.fulfill({json:{status:"ready",review:{
   ...review,slots:[review.slots[0]]
  }}});
 });
 await page.goto("/#/results");
 await page.getByRole("button",{name:/Read ringside report/}).click();
 await revealAllOwnedResults(page);
 await expect(page.locator(".ppw-ringside-dispatch")).toHaveAttribute("data-ai-status","fallback");
 await expect(page.locator(".ppw-result-entry")).toHaveCount(2);
 await expect(page.locator(".ppw-ringside-slot").first()).toContainText("Kenny Omega");
 await expect(page.locator(".ppw-result-trail").first()).toContainText("Pinfall");
 await expect(page.locator(".ppw-results")).not.toHaveClass(/ppw-editorial-ready/);
 expect(reads).toBe(1);expect(commentary).toBe(1);
});

for(const width of [320,390]){
 test(`Territory TV ${width}px: dark names on cream, readable HOT TAG, private brief and one results read`,async({page})=>{
  await page.setViewportSize({width,height:844});
  let reads=0,editorials=0;
  await page.route("**/api/session",r=>r.fulfill({json:session}));
  await page.route("**/api/card",r=>{
   const method=r.request().postDataJSON().method;
   if(method==="results")reads++;
   return r.fulfill({json:method==="resultsArchive"?{
    items:[{showId:"omega-night",year:1,week:4,showName:"Dynamite",
     bookingClass:"REGULAR",crowdResponse:84,matchCount:1,angleCount:1}],
    nextCursor:null}:{...show,resultsSkin:"TERRITORY_TV"}});
  });
  await page.route("**/api/results-commentary",r=>{
   editorials++;return r.fulfill({json:{status:"ready",review}});
  });
  await page.goto("/#/results");
  await page.getByRole("button",{name:/Read ringside report/}).click();
  await revealAllOwnedResults(page);
  const themed=page.locator(".ppw-results[data-results-skin='territory-tv']");
  await expect(themed).toBeVisible();
  await expect(themed.locator(".ppw-results-edition").first()).toContainText("PPW Territory Television");
  await expect(page.getByRole("heading",{name:"Ringside Report",exact:true})).toBeVisible();
  const names=page.locator(".ppw-result-competitor-name");
  await expect(names).toHaveText(["Kenny Omega","Samoa Joe"]);
  await expect(names.first()).toHaveCSS("color","rgb(41, 35, 29)");
  await expect(page.locator(".ppw-result-match > summary")).toHaveCSS(
   "background-color","rgb(233, 221, 198)");
  await expect(page.locator(".ppw-ringside-slot").first()).toContainText("One Winged Angel");
  await expect(page.locator(".ppw-result-verdict, .ppw-result-competitor[data-winner]")).toContainText("Kenny Omega");
  await page.getByRole("button",{name:"After the Bell"}).click();
  await expect(page.getByRole("heading",{name:"The aftermath"})).toBeVisible();
  await expect(page.locator(".ppw-pop-social .ppw-pop-post").first()).toHaveCSS(
   "background-color","rgb(233, 221, 198)");
  await expect(page.locator(".ppw-pop-copy").first()).toHaveCSS("color","rgb(41, 35, 29)");
  await expect(page.locator(".ppw-post-show-brief")).toHaveCSS(
   "background-color","rgb(244, 236, 218)");
  await expect(page.locator(".ppw-post-show-road-agent")).toContainText("The main event delivered.");
  expect(reads).toBe(1);expect(editorials).toBe(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
   .toBeLessThanOrEqual(1);
 });
}

for(const width of [320,390]){
 test(`Fight Night ${width}px: charcoal report, light wrestler names, red accents and readable HOT TAG`,async({page})=>{
  await page.setViewportSize({width,height:844});
  let resultsReads=0,providerReads=0;
  await page.route("**/api/session",route=>route.fulfill({json:session}));
  await page.route("**/api/card",route=>{
   const method=route.request().postDataJSON().method;
   if(method==="results")resultsReads++;
   return route.fulfill({json:method==="resultsArchive"?{
    items:[{showId:"omega-night",year:1,week:4,showName:"Dynamite",
     bookingClass:"REGULAR",crowdResponse:84,matchCount:1,angleCount:1}],
    nextCursor:null}:{...show,resultsSkin:"FIGHT_NIGHT"}});
  });
  await page.route("**/api/results-commentary",route=>{
   providerReads++;return route.fulfill({json:{status:"ready",review}});
  });
  await page.goto("/#/results");
  await page.getByRole("button",{name:/Read ringside report/}).click();
  await revealAllOwnedResults(page);
  const report=page.locator(".ppw-results[data-results-skin='fight-night']");
  await expect(report).toBeVisible();
  await expect(report.locator(".ppw-results-edition-masthead").first()).toContainText("PPW / Fight Night");
  
  await expect(report.getByRole("heading",{name:"Omega gives Dynamite its spark"})).toBeVisible();
  await expect(report.getByRole("heading",{name:"Fight Night",exact:true})).toBeVisible();
  const names=report.locator(".ppw-result-competitor-name");
  await expect(names).toHaveText(["Kenny Omega","Samoa Joe"]);
  await expect(names.first()).toHaveCSS("color","rgb(245, 246, 248)");
  await expect(report.locator(".ppw-result-match > summary")).toHaveCSS(
   "background-color","rgb(41, 46, 54)");
  await expect(report.locator(".ppw-result-vs")).toHaveCSS(
   "color","rgb(255, 155, 171)");
  await expect(report.locator(".ppw-ringside-slot").first()).toContainText("One Winged Angel");
  await expect(report.locator(".ppw-result-verdict, .ppw-result-competitor[data-winner]")).toContainText("Kenny Omega");
  await expect(report.locator(".ppw-result-trail").first()).toBeVisible();
  await page.getByRole("button",{name:"After the Bell"}).click();
  await expect(report.locator(".ppw-results-edition").last()).toContainText("After the bell");
  await expect(report.locator(".ppw-pop-post").first()).toHaveCSS(
   "background-color","rgb(41, 46, 54)");
  await expect(report.locator(".ppw-pop-copy").first()).toHaveCSS(
   "color","rgb(245, 246, 248)");
  await expect(report.locator(".ppw-post-show-brief")).toHaveCSS(
   "background-color","rgb(32, 36, 42)");
  await expect(report.locator(".ppw-post-show-road-agent")).toContainText(
   "The main event delivered.");
  expect(resultsReads).toBe(1);expect(providerReads).toBe(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
   .toBeLessThanOrEqual(1);
 });
}

for(const width of [320,390]){
 test(`Underground Zine ${width}px has dark names, readable fan HOT TAG and accurate official results`,async({page})=>{
  await page.setViewportSize({width,height:844});
  let reads=0,commentaries=0;
  await page.route("**/api/session",route=>route.fulfill({json:session}));
  await page.route("**/api/card",route=>{
   const method=route.request().postDataJSON().method;
   if(method==="results")reads++;
   return route.fulfill({json:method==="resultsArchive"?{
    items:[{showId:"omega-night",year:1,week:4,showName:"Dynamite",
     bookingClass:"REGULAR",crowdResponse:84,matchCount:1,angleCount:1}],
    nextCursor:null}:{...show,resultsSkin:"UNDERGROUND_ZINE"}});
  });
  await page.route("**/api/results-commentary",route=>{
   commentaries++;return route.fulfill({json:{status:"ready",review}});
  });
  await page.goto("/#/results");
  await page.getByRole("button",{name:/Read ringside report/}).click();
  await revealAllOwnedResults(page);
  const report=page.locator(".ppw-results[data-results-skin='underground-zine']");
  await expect(report).toBeVisible();
  await expect(report.locator(".ppw-results-edition-masthead").first()).toContainText("PPW / Underground Zine");
  await expect(report.locator(".ppw-results-show-intro h1")).toContainText("Dynamite");
  await expect(report.getByRole("heading",{name:"Underground Zine",exact:true})).toBeVisible();
  const names=report.locator(".ppw-result-competitor-name");
  await expect(names).toHaveText(["Kenny Omega","Samoa Joe"]);
  await expect(names.first()).toHaveCSS("color","rgb(25, 38, 27)");
  await expect(report.locator(".ppw-result-match > summary")).toHaveCSS(
   "background-color","rgb(220, 229, 205)");
  await expect(report.locator(".ppw-result-vs")).toHaveCSS("color","rgb(60, 84, 41)");
  await expect(report.locator(".ppw-ringside-slot").first()).toContainText("One Winged Angel");
  await expect(report.locator(".ppw-result-verdict, .ppw-result-competitor[data-winner]").first()).toContainText("Kenny Omega");
  await page.getByRole("button",{name:"After the Bell"}).click();
  await expect(report.locator(".ppw-results-edition").last()).toContainText("After the bell!");
  await expect(report.locator(".ppw-pop-post").first()).toHaveCSS(
   "background-color","rgb(220, 229, 205)");
  await expect(report.locator(".ppw-pop-copy").first()).toHaveCSS(
   "color","rgb(25, 38, 27)");
  await expect(report.locator(".ppw-post-show-brief")).toHaveCSS(
   "background-color","rgb(239, 243, 231)");
  await expect(report.locator(".ppw-post-show-road-agent")).toContainText("The main event delivered.");
  expect(reads).toBe(1);expect(commentaries).toBe(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
   .toBeLessThanOrEqual(1);
 });
}

/* Real regression from the owner's 2026-10-31 screenshots:
   navy portrait names, rivalry-history copy and Road Agent prose were almost
   black on navy because the skin paper palette won CSS specificity. */
for(const skin of [
 {value:"TERRITORY_TV",attribute:"territory-tv"},
 {value:"FIGHT_NIGHT",attribute:"fight-night"},
 {value:"UNDERGROUND_ZINE",attribute:"underground-zine"},
]){
 for(const width of [320,390]){
  test(`${skin.value} ${width}px theme inserts keep lineup and Road Agent text readable`,async({page})=>{
   await page.setViewportSize({width,height:844});
   const programme={programmeId:"story-1",sideA:"Kenny Omega",sideB:"Samoa Joe",
    precedingMatches:1,precedingAngles:1,previousWinner:"A" as const,
    previousMatchWeek:3,currentWinner:"A" as const};
   const withRivalry={...show,resultsSkin:skin.value,
    entries:show.entries.map(entry=>({...entry,programmeChapters:[programme]}))};
   await page.route("**/api/session",route=>route.fulfill({json:session}));
   await page.route("**/api/card",route=>route.fulfill({json:
    route.request().postDataJSON().method==="resultsArchive"?{
     items:[{showId:"omega-night",year:1,week:4,showName:"Dynamite",
      bookingClass:"REGULAR",crowdResponse:84,matchCount:1,angleCount:1}],
     nextCursor:null}:withRivalry}));
   await page.route("**/api/results-commentary",route=>
    route.fulfill({json:{status:"ready",review}}));
   await page.goto("/#/results");
   await page.getByRole("button",{name:/Read ringside report/}).click();
   await revealAllOwnedResults(page);
   const root=page.locator(`.ppw-results[data-results-skin="${skin.attribute}"]`);
   const names=root.locator(".ppw-result-lineup .ppw-result-competitor-name");
   const portraitNameColour=skin.value==="TERRITORY_TV"?"rgb(41, 35, 29)":
    skin.value==="FIGHT_NIGHT"?"rgb(245, 246, 248)":"rgb(25, 38, 27)";
   const vsColour=skin.value==="TERRITORY_TV"?"rgb(115, 60, 52)":
    skin.value==="FIGHT_NIGHT"?"rgb(255, 155, 171)":"rgb(60, 84, 41)";
   await expect(names.first()).toHaveCSS("color",portraitNameColour);
   await expect(root.locator(".ppw-result-lineup .ppw-result-vs")).toHaveCSS(
    "color",vsColour);
   const ink=skin.value==="TERRITORY_TV"?"rgb(41, 35, 29)":
    skin.value==="FIGHT_NIGHT"?"rgb(245, 246, 248)":"rgb(25, 38, 27)";
   const accent=skin.value==="TERRITORY_TV"?"rgb(115, 60, 52)":
    skin.value==="FIGHT_NIGHT"?"rgb(255, 155, 171)":"rgb(60, 84, 41)";
   await expect(root.locator(".ppw-rivalry-at-ringside")).toHaveCount(0);
   await expect(root.locator(".ppw-result-verdict, .ppw-result-competitor[data-winner]").first()).toBeVisible();
   await page.getByRole("button",{name:"After the Bell"}).click();
   await page.getByText("Crew and Gorilla notes",{exact:true}).click();
   const agent=root.locator(".ppw-post-show-road-agent");
   await expect(agent).toContainText("The main event delivered");
   await expect(agent.locator(".ppw-road-agent-voice").first()).toHaveCSS(
    "color",ink);
   await expect(agent.locator("h3")).toHaveCSS("color",accent);
   await expect(agent.locator(".ppw-road-agent-observation")).toHaveCount(0);
   await expect(agent.locator(".ppw-road-agent-voice").first()).toBeVisible();
   expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
    .toBeLessThanOrEqual(1);
  });
 }
}

/* Retro's blue PC-style panels must never inherit dark ink from grey report paper. */
for(const width of [320,390]){
 test(`Retro Booker 02 ${width}px: certified card, contrast, POP and post-show`,async({page})=>{
  await page.setViewportSize({width,height:844});
  let resultsReads=0,providerReads=0;
  const programme={programmeId:"story-1",sideA:"Kenny Omega",sideB:"Samoa Joe",
   precedingMatches:1,precedingAngles:1,previousWinner:"A" as const,
   previousMatchWeek:3,currentWinner:"A" as const};
  const withRivalry={...show,resultsSkin:"RETRO_BOOKER_02",
   entries:show.entries.map(entry=>({...entry,programmeChapters:[programme]}))};
  await page.route("**/api/session",route=>route.fulfill({json:session}));
  await page.route("**/api/card",route=>{
   const method=route.request().postDataJSON().method;
   if(method==="results")resultsReads++;
   return route.fulfill({json:method==="resultsArchive"?{
    items:[{showId:"omega-night",year:1,week:4,showName:"Dynamite",
     bookingClass:"REGULAR",crowdResponse:84,matchCount:1,angleCount:1}],
    nextCursor:null}:withRivalry});
  });
  await page.route("**/api/results-commentary",route=>{
   providerReads++;return route.fulfill({json:{status:"ready",review}});
  });
  await page.goto("/#/results");
  await page.getByRole("button",{name:/Read ringside report/}).click();
  await revealAllOwnedResults(page);
  const report=page.locator('.ppw-results[data-results-skin="retro-booker-02"]');
  await expect(report).toBeVisible();
  const edition=report.locator(".ppw-results-edition").first();
  await expect(edition.locator(".ppw-results-edition-masthead")).toContainText("PPW / Event Report");
  await expect(edition.locator(".ppw-results-edition-footer")).toContainText("Report 004");
  await expect(report.locator(".ppw-results-show-intro h1")).toContainText("Dynamite");
  await expect(report.getByRole("heading",{name:"Retro Booker ’02",exact:true})).toBeVisible();
  await expect(report.locator(".ppw-result-competitor-name"))
   .toHaveText(["Kenny Omega","Samoa Joe"]);
  await expect(report.locator(".ppw-result-lineup .ppw-result-competitor-name").first())
   .toHaveCSS("color","rgb(252, 250, 255)");
  await expect(report.locator(".ppw-result-lineup .ppw-result-vs"))
   .toHaveCSS("color","rgb(255, 212, 160)");
  await expect(report.locator(".ppw-result-verdict, .ppw-result-competitor[data-winner]").first()).toContainText("Kenny Omega");
  await expect(report.locator(".ppw-ringside-slot").first()).toContainText("One Winged Angel");
  await expect(report.locator(".ppw-rivalry-at-ringside")).toHaveCount(0);
  await expect(report.locator(".ppw-result-verdict, .ppw-result-competitor[data-winner]").first()).toBeVisible();
  await page.getByRole("button",{name:"After the Bell"}).click();
  await expect(report.locator(".ppw-results-edition").last()).toContainText("After the show");
  await expect(report.locator(".ppw-pop-post").first()).toHaveCSS(
   "background-color","rgb(18, 28, 100)");
  await expect(report.locator(".ppw-pop-copy").first()).toHaveCSS(
   "color","rgb(252, 250, 255)");
  const agent=report.locator(".ppw-post-show-road-agent");
  await expect(agent).toContainText("The main event delivered.");
  await expect(agent.locator(".ppw-road-agent-voice").first()).toHaveCSS(
   "color","rgb(252, 250, 255)");
  expect(resultsReads).toBe(1);expect(providerReads).toBe(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
   .toBeLessThanOrEqual(1);
 });
}

for(const width of [320,390]){
 test("broadcast opening can be skipped without changing retro results narrative at "+width+"px",async({page})=>{
  await page.setViewportSize({width,height:844});
  let reads=0;
  await page.route("**/api/session",r=>r.fulfill({json:session}));
  await page.route("**/api/card",r=>{
   const request=r.request().postDataJSON() as {method:string};
   if(request.method==="results")reads++;
   return r.fulfill({json:request.method==="resultsArchive"?{
    items:[{showId:"omega-night",year:1,week:4,showName:"Dynamite",
     bookingClass:"REGULAR",crowdResponse:84,matchCount:1,angleCount:1}],
    nextCursor:null
   }:{...show,broadcastPackage:"PRIZEFIGHT",promotionName:"AEW",
    resultsSkin:"RETRO_BOOKER_02"}});
  });
  await page.route("**/api/results-commentary",r=>r.fulfill({json:{status:"unavailable"}}));
  await page.goto("/#/results");
  await page.getByRole("button",{name:/Read ringside report/}).click();
  await revealAllOwnedResults(page);
  // The purchased programme's true identity opens the full broadcast rather
  // than being hidden on an optional Headlines page.
  const opening=page.locator(".ppw-tv-opening-wrap");
  await expect(opening).toBeVisible();
  await page.getByRole("button",{name:"After the Bell"}).click();
  await expect(opening).toBeVisible();
  await page.getByRole("button",{name:"Full show",exact:true}).click();
  await expect(opening).toBeVisible();
  await expect(opening.locator(".ppw-tv-frame")).toHaveAttribute("data-broadcast-package","prizefight");
  await expect(opening.locator(".ppw-tv-title")).toHaveText("Dynamite");
  await expect(opening.locator(".ppw-tv-promotion")).toHaveText("AEW");
  await expect(page.locator(".ppw-results")).toHaveAttribute("data-results-skin","retro-booker-02");
  await expect(opening.getByRole("button",{name:"Skip opening"})).toHaveCount(0);

  await expect(page.locator(".ppw-results")).toHaveAttribute("data-results-skin","retro-booker-02");
  await expect(page.getByRole("heading",{name:"Full show",exact:true})).toBeVisible();
  await expect(page.locator(".ppw-result-entry").first()).toContainText("Kenny Omega");
  expect(reads).toBe(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
   .toBeLessThanOrEqual(1);
 });
}

test("renamed PPV preserves its poster choice and the equipped Results skin",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.route("**/api/session",r=>r.fulfill({json:session}));
 await page.route("**/api/card",r=>{
  const method=r.request().postDataJSON().method;
  return r.fulfill({json:method==="resultsArchive"?{
   items:[{showId:"armageddon",year:1,week:14,showName:"Armageddon",
    bookingClass:"PREMIUM",crowdResponse:84,matchCount:1,angleCount:1}],
   nextCursor:null
  }:{...show,showId:"armageddon",showName:"The Lottery",year:1,week:14,
   promotionName:"Chaotic Wrestling Alliance",bookingClass:"PREMIUM",
   eventPosterStyle:"INFERNO",resultsSkin:"RETRO_BOOKER_02",
   broadcastPackage:"MIDNIGHT_FREQUENCY"}});
 });
 await page.route("**/api/results-commentary",r=>r.fulfill({json:{status:"unavailable"}}));
 await page.goto("/#/results");
 await expect(page.getByRole("button",{name:/Read ringside report/})).toBeVisible();
 await page.getByRole("button",{name:/Read ringside report/}).click();
 await revealAllOwnedResults(page);
 await expect(page.locator(".ppw-results")).toHaveAttribute("data-results-skin","retro-booker-02");
 const artwork=page.locator(".ppw-results-event-poster .ppw-event-poster");
 await expect(artwork).toHaveAttribute("data-poster","inferno");
 await expect(artwork.locator(".ppw-ep-title")).toHaveText("The Lottery");
 await expect(artwork.locator(".ppw-ep-main-label")).toHaveText("MAIN EVENT");
 await expect(artwork.locator(".ppw-ep-main")).toHaveText("Kenny Omega vs Samoa Joe");
 await expect(artwork).not.toContainText("TO BE ANNOUNCED");
 await expect(page.locator(".ppw-tv-opening-wrap")).toHaveCount(0);
 await expect(page.locator(".ppw-results-page[data-page=full]")).toBeVisible();
 await expect(page.locator("body")).toHaveCSS("background-color","rgb(11, 23, 36)");
 expect(await page.locator("body").evaluate(body=>
  getComputedStyle(body).getPropertyValue("--report-paper").trim())).toBe("");
 await page.getByRole("button",{name:"After the Bell",exact:true}).click();
 await expect(page.locator(".ppw-results-page[data-page=after]")).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
  .toBeLessThanOrEqual(1);
});

test("430px Ringside makes event motion optional and keeps the title result and press actions accessible",async({page})=>{
 await page.setViewportSize({width:430,height:844});
 const championship={name:"World Title",division:"SINGLES",championshipId:"world",
  winnerName:"Kenny Omega",priorHolderName:"Samoa Joe",changed:true};
 const result={...show,bookingClass:"PREMIUM",showName:"The Lottery",eventPosterStyle:"INFERNO",
  promotionName:"AEW",entries:[{...show.entries[0],fallout:{...show.entries[0]!.fallout,title:championship}},show.entries[1]]};
 const calls:string[]=[];
 await page.route("**/api/session",r=>r.fulfill({json:session}));
 await page.route("**/api/card",r=>{
  const method=r.request().postDataJSON().method;
  calls.push(method);
  return r.fulfill({json:method==="resultsArchive"?
   {items:[{...result,entries:undefined}],nextCursor:null}:result});
 });
 await page.route("**/api/results-commentary",r=>r.fulfill({json:{status:"unavailable"}}));
 await page.goto("/#/results");
 await page.getByRole("button",{name:/Read ringside report/}).tap();
 await revealAllOwnedResults(page);
 const opening=page.locator(".ppw-ringside-opening");
 await expect(page.getByRole("heading",{name:"Show Results",exact:true})).toBeVisible();await expect(page.getByRole("button",{name:/Tape Library/})).toBeVisible();
 const title=page.locator(".ppw-ringside-title-change");
 await expect(title).toContainText("Kenny Omega captures World Title from Samoa Joe");
 await expect(title.locator("img")).toHaveAttribute("src","/belts/aew-world.svg");
 await expect(page.getByRole("heading",{name:"Full show",exact:true})).toBeVisible();
 await expect(opening).not.toHaveAttribute("data-playing");
 await expect(opening.getByRole("button",{name:"Play show opening"})).toHaveCount(0);
 const poster=opening.locator(".ppw-event-poster");
 const effect=poster.locator(".ppw-ep-layer").first();
 await poster.scrollIntoViewIfNeeded();
 await expect(poster).toHaveAttribute("data-visible","true");
 await expect(effect).toHaveCSS("animation-play-state","running");
 await page.getByRole("button",{name:"After the Bell",exact:true}).scrollIntoViewIfNeeded();
 await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
 await expect(poster).toHaveAttribute("data-visible","false");
 await expect(effect).toHaveCSS("animation-play-state","paused");
 await page.emulateMedia({reducedMotion:"reduce"});
 await expect(poster).toBeVisible();
 await expect(effect).toHaveCSS("animation-name","none");
 await expect(page.getByRole("heading",{name:"Full show",exact:true})).toBeVisible();
 await page.getByRole("button",{name:"After the Bell",exact:true}).tap();
 await expect(page.getByRole("heading",{name:"AFTER THE BELL",exact:true})).toBeFocused();
 await expect(page.getByRole("button",{name:"View championships"})).toBeVisible();
 expect(calls).toEqual(["resultsArchive","results"]);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
});

test("post-show evidence links reopen the certified match, without a second results read",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 let reads=0;
 const complete={...show,entries:[{
  ...show.entries[0],
  fallout:{...show.entries[0]!.fallout,
   programmeSignal:"COOL_PROGRAMME",
   executionQuality:44,actualMinutes:27,
   injuries:[{personName:"Samoa Joe",severity:"MODERATE",weeksOut:3,stoppage:false}]}
 },show.entries[1]]};
 await page.route("**/api/session",r=>r.fulfill({json:session}));
 await page.route("**/api/card",r=>{
  const method=r.request().postDataJSON().method;
  if(method==="results")reads++;
  return r.fulfill({json:method==="resultsArchive"?
   {items:[{showId:"omega-night",year:1,week:4,
    showName:"Dynamite",crowdResponse:84,matchCount:1,angleCount:1}],
    nextCursor:null}:complete});
 });
 await page.route("**/api/results-commentary",r=>r.fulfill({json:{status:"unavailable"}}));
 await page.goto("/#/results");
 await page.getByRole("button",{name:/Read ringside report/}).click();
 await revealAllOwnedResults(page);
 await page.getByRole("button",{name:"After the Bell"}).click();
 await expect(page.locator(".ppw-road-agent-observation")).toHaveCount(3);
 await expect(page.locator(".ppw-road-agent-observation").first()).toContainText("Medical comes first");
 await expect(page.locator(".ppw-road-agent-observation").nth(1)).toContainText("9 minutes");
 await page.getByText("Crew and Gorilla notes",{exact:true}).click();
 await page.locator(".ppw-road-agent-observation").first()
  .getByRole("button",{name:"See the recorded moment"}).click();
 await expect(page.getByRole("heading",{name:"Full show",exact:true})).toBeVisible();
 await expect(page.locator(".ppw-result-match")).toHaveAttribute("open","");
 expect(reads).toBe(1);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
  .toBeLessThanOrEqual(1);
});

test("post-show direct wrestler dossier keeps the completed broadcast cached",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 let resultsReads=0,profileReads=0;
 const completed={...show,entries:[{
  ...show.entries[0],
  fallout:{...show.entries[0]!.fallout,
   injuries:[{personName:"Samoa Joe",severity:"MODERATE",weeksOut:3,stoppage:false}]}
 },show.entries[1]]};
 await page.route("**/api/session",r=>r.fulfill({json:session}));
 await page.route("**/api/card",r=>{
  const method=r.request().postDataJSON().method;
  if(method==="results")resultsReads++;
  if(method==="wrestlerProfile")profileReads++;
  return r.fulfill({json:method==="resultsArchive"?
   {items:[{showId:"omega-night",year:1,week:4,
    showName:"Dynamite",crowdResponse:84,matchCount:1,angleCount:1}],
    nextCursor:null}:method==="wrestlerProfile"?{error:"Dossier unavailable in fixture"}:completed});
 });
 await page.route("**/api/results-commentary",r=>r.fulfill({json:{status:"unavailable"}}));
 await page.goto("/#/results");
 await page.getByRole("button",{name:/Read ringside report/}).click();
 await revealAllOwnedResults(page);
 await page.getByRole("button",{name:"After the Bell"}).click();
 await page.locator(".ppw-next-show-choice").first()
  .getByRole("button",{name:"Check roster",exact:true}).click();
 await expect(page.getByRole("dialog",{name:"Wrestler dossier"})).toBeVisible();
 expect(resultsReads).toBe(1);expect(profileReads).toBe(1);
});

test("A certified HOT TAG wrestler post opens focused Programmes without booking or a second results read",async({page})=>{
 await page.setViewportSize({width:320,height:740});
 const methods:string[]=[];
 await page.route("**/api/session",r=>r.fulfill({json:session}));
 await page.route("**/api/card",r=>{
  const req=r.request().postDataJSON() as {method:string};
  methods.push(req.method);
  if(req.method==="resultsArchive")return r.fulfill({json:{
   items:[{showId:"omega-night",year:1,week:4,showName:"Dynamite",
    crowdResponse:84,matchCount:1,angleCount:1}],nextCursor:null}});
  if(req.method==="results")return r.fulfill({json:show});
  if(req.method==="programmes")return r.fulfill({json:{
   year:1,week:5,worldRevision:4,canEdit:true,
   people:[{kind:"PERSON",refId:"omega",name:"Kenny Omega"},
    {kind:"PERSON",refId:"joe",name:"Samoa Joe"}],
   teams:[],championships:[],programmes:[]}});
  return r.fulfill({json:{}});
 });
 await page.route("**/api/results-commentary",r=>
  r.fulfill({json:{status:"unavailable"}}));
 await page.goto("/#/results");
 await page.getByRole("button",{name:/Read ringside report/}).click();
 await revealAllOwnedResults(page);
 await page.getByRole("button",{name:"After the Bell"}).click();
 const wrestler=page.locator(".ppw-pop-wrestler-post");
 await expect(wrestler).toContainText("Kenny Omega");
 await wrestler.getByRole("button",{name:"Develop programme"}).click();
 await expect(page).toHaveURL(/#\/programmes$/);
 await expect(page.getByRole("heading",{name:"Programmes"})).toBeVisible();
 await expect(page.locator(".ppw-programme-create-fold")).toHaveAttribute("open","");
 await expect(page.getByRole("button",{name:/^Side [AB] participant/}).first())
  .toContainText("Kenny Omega");
 expect(methods).toEqual(["resultsArchive","results","programmes"]);
 expect(methods).not.toContain("startProgramme");
 expect(methods).not.toContain("saveCard");
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
  .toBeLessThanOrEqual(1);
});

for(const width of [320,390]){
 test("Broadcast opening has one real show title and returns to Full Show at "+width+"px",async({page})=>{
  await page.setViewportSize({width,height:width===320?720:844});
  const named={...show,showName:"Ascension",broadcastPackage:"MIDNIGHT_FREQUENCY"};
  await page.route("**/api/session",r=>r.fulfill({json:session}));
  await page.route("**/api/card",r=>{
   const q=r.request().postDataJSON() as {method:string};
   return r.fulfill({json:q.method==="resultsArchive"?
    {items:[{showId:"omega-night",year:1,week:4,showName:"Ascension",
     crowdResponse:84,matchCount:1,angleCount:1}],nextCursor:null}:named});
  });
  await page.route("**/api/results-commentary",r=>
   r.fulfill({json:{status:"unavailable"}}));
  await page.goto("/#/results");
  await page.getByRole("button",{name:/Read ringside report/}).click();
  await revealAllOwnedResults(page);
  // Play-by-play must open with the real certified broadcaster's package.
  // Headlines may then focus on editorial stories without duplicating it.
  const opening=page.locator(".ppw-tv-opening-wrap .ppw-tv-frame");
  await expect(opening).toBeVisible();
  await expect(opening).toContainText("Ascension");
  await page.getByRole("button",{name:"After the Bell"}).click();
  await expect(opening).toBeVisible();
  await page.getByRole("button",{name:"Full show",exact:true}).click();
  await expect(opening).toBeVisible();
  await expect(page.locator(".ppw-result-hero")).toHaveCount(0);
  await expect(page.locator(".ppw-headlines-show-name")).toHaveCount(0);
  await expect(page.locator(".ppw-broadcast-highlights")).toHaveCount(0);

  // The real broadcaster graphic owns the show title in Full Show.
  // Do not require a redundant h1 alongside its verified OPEN frame.
  await expect(opening.locator(".ppw-tv-title")).toHaveText("Ascension");
  await expect(page.locator(".ppw-headlines-show-name")).toHaveCount(0);
  await expect(page.getByRole("heading",{name:"Full show",exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
   .toBeLessThanOrEqual(1);
 });
}

for(const width of [320,390]){
 test("a certified angle shows its earned temperature and original score at "+width+"px",async({page})=>{
  await page.setViewportSize({width,height:width===320?720:844});
  let resultReads=0;
  const rated={...show,entries:[show.entries[0],
   {...show.entries[1],segmentRatingStars:3.75}]};
  await page.route("**/api/session",r=>r.fulfill({json:session}));
  await page.route("**/api/card",r=>{
   const m=r.request().postDataJSON().method;
   if(m==="results")resultReads++;
   return r.fulfill({json:m==="resultsArchive"?{
    items:[{showId:"omega-night",year:1,week:4,showName:"Dynamite",
     crowdResponse:84,matchCount:1,angleCount:1}],nextCursor:null}:rated});
  });
  await page.route("**/api/results-commentary",r=>r.fulfill({json:{status:"unavailable"}}));
  await page.goto("/#/results");
  await page.getByRole("button",{name:/Read ringside report/}).click();
  await revealAllOwnedResults(page);
  const angle=page.locator(".ppw-result-angle");
  await expect(angle.locator(".ppw-pulse-temperature-copy strong")).toHaveText("Hot");
  await expect(angle.locator(".ppw-result-angle-grade")).toHaveCount(0);
  await expect(angle.locator(".ppw-segment-score-detail"))
   .toContainText("3.75 / 5");
  await expect(angle.locator(".ppw-pulse-thermometer")).toHaveAttribute("data-temperature","hot");
  await expect(angle.locator(".ppw-pulse-thermometer-fill")).toHaveAttribute("style","height: 75%;");
  const rating=page.locator(".ppw-result-match .ppw-pulse-star");
  await expect(rating).toHaveCount(5);
  await expect(rating.nth(4)).toHaveAttribute("style","--fill: 50%;");
  await expect(page.locator(".ppw-result-match .ppw-pulse-winner")).toHaveCount(1);
  await expect(angle.locator(".ppw-result-meter")).toHaveText("74 / 100 crowd response");
  await expect(page.locator(".ppw-result-match .ppw-result-rating"))
   .toHaveText("★ 4.50 / 5");
  await expect(angle).toContainText("74 / 100");
  expect(resultReads).toBe(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))
   .toBeLessThanOrEqual(1);
 });
}

test("A concurrent Terra report shows certified facts without another API request or false failure",async({page})=>{
 await page.setViewportSize({width:320,height:844});
 let requests=0;
 await page.route("**/api/session",r=>r.fulfill({json:session}));
 await page.route("**/api/card",r=>r.fulfill({json:r.request().postDataJSON().method==="resultsArchive"?
  {items:[{showId:"omega-night",year:1,week:4,showName:"Dynamite",crowdResponse:84,
   matchCount:1,angleCount:1}],nextCursor:null}:show}));
 await page.route("**/api/results-commentary",r=>{
  requests++;return r.fulfill({status:202,json:{status:"pending"}});
 });
 await page.goto("/#/results");
 await page.getByRole("button",{name:/Read ringside report/}).click();
 await revealAllOwnedResults(page);
 await expect(page.locator(".ppw-ringside-ai-status")).toHaveText("Ringside article · Preparing");
 await expect(page.locator(".ppw-ringside-slot").first()).toBeVisible();
 await expect(page.locator(".ppw-ringside-slot").first()).toContainText("Kenny Omega");
 expect(requests).toBe(1);
});

test("Slow Terra delivery leaves the verified match readable before replacing it with the article",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 let requests=0,release!:()=>void;
 const held=new Promise<void>(resolve=>{release=resolve;});
 await page.route("**/api/session",r=>r.fulfill({json:session}));
 await page.route("**/api/card",r=>r.fulfill({json:r.request().postDataJSON().method==="resultsArchive"?
  {items:[{showId:"omega-night",year:1,week:4,showName:"Dynamite",crowdResponse:84,
   matchCount:1,angleCount:1}],nextCursor:null}:show}));
 await page.route("**/api/results-commentary",async r=>{
  requests++;await held;await r.fulfill({json:{status:"ready",review}});
 });
 await page.goto("/#/results");
 try{
  await page.getByRole("button",{name:/Read ringside report/}).click();
  await revealAllOwnedResults(page);
  await expect(page.locator(".ppw-ringside-slot").first()).toBeVisible();
  await expect(page.locator(".ppw-ringside-slot").first()).toContainText("Kenny Omega");
  await expect(page.locator(".ppw-ringside-await")).toBeVisible();
  await expect(page.locator(".ppw-results")).not.toHaveClass(/ppw-editorial-ready/);
 }finally{release();}
 await expect(page.getByRole("heading",{name:"Omega gives Dynamite its spark"})).toBeVisible();
 await expect(page.locator(".ppw-ringside-slot").first()).toContainText("One Winged Angel");
 await expect(page.locator(".ppw-ringside-await")).toHaveCount(0);
 expect(requests).toBe(1);
});

test("Arena Pulse offers only certified five-star and career moments, with no eager media or duplicate playback",async({page})=>{
 const result={...show,matchCount:2,careerBreakthroughs:[{personId:"omega",name:"Kenny Omega",slotId:"omega-match"}],
  entries:[{...show.entries[0]!,fallout:{ratingStars:5,actualMinutes:18,injuries:[],eliminations:[]}},
   {...show.entries[0]!,slotId:"almost",position:1,fallout:{ratingStars:4.99,actualMinutes:18,injuries:[],eliminations:[]}},
   {...show.entries[1]!,position:2,segmentRatingStars:5}]};
 let mediaReads=0,resultReads=0;
 const mediaPaths=new Set<string>();
 await page.route("**/api/session",r=>r.fulfill({json:session}));
 await page.route("**/api/card",r=>{
  const method=r.request().postDataJSON().method;
  if(method==="results")resultReads++;
  return r.fulfill({json:method==="resultsArchive"?{items:[{...result,entries:undefined}],nextCursor:null}:result});
 });
 await page.route("**/api/results-commentary",r=>r.fulfill({json:{status:"unavailable"}}));
 await page.route(url=>/^\/cinematics\/[^/]+\.mp4$/.test(url.pathname),route=>{
  const url=new URL(route.request().url());
  mediaReads++;mediaPaths.add(url.pathname+url.search);
  return route.abort();
 });
 await page.goto("/#/results");
 await page.getByRole("button",{name:/Read ringside report/}).click();
 await revealAllOwnedResults(page);
 const five=page.getByRole("button",{name:"Watch the Five-Star Club cinematic"});
 const star=page.getByRole("button",{name:"Watch A Star Is Born · Kenny Omega"});
 await expect(five).toHaveCount(1);await expect(star).toHaveCount(1);
 expect(mediaReads).toBe(0);expect(resultReads).toBe(1);
 await five.click();
 await expect(page.locator(".ppw-cinematic-offer")).toContainText(["Film unavailable · certified moment shown",""],{timeout:10000});
 await expect(page.getByRole("dialog",{name:"The Five-Star Club cinematic"})).toHaveCount(0);
 await expect(five).toHaveCount(0);
 expect(mediaReads).toBeGreaterThan(0);expect(resultReads).toBe(1);
 expect([...mediaPaths]).toEqual(["/cinematics/five-star.mp4?v=2bc56882"]);
 await page.reload();
 await expect(star).toHaveCount(1);await expect(five).toHaveCount(0);
 await page.emulateMedia({reducedMotion:"reduce"});await page.reload();
 await expect(page.locator(".ppw-result-entry")).toHaveCount(3);
 await expect(star).toHaveCount(0);
});

for(const width of [320,390,430,1280]){
 test(`Ringside reveal stays with the active player and show at ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:844});
  await page.emulateMedia({reducedMotion:"reduce"});
  const tv={showId:show.showId,showName:show.showName,year:1,week:4,bookingClass:"REGULAR",broadcastFormat:"TV"};
  const ppv={...tv,showId:"lottery",showName:"The Lottery",bookingClass:"PREMIUM",broadcastFormat:"PPV"};
  let playerId="booker";
  let resultsReads=0,commentaryReads=0;
  const home={...overview,promotion:{...overview.promotion,latestShows:[tv,ppv],
   competition:{ownLatestShow:{year:1,week:4,showName:tv.showName,tvRating:9.73}},
   attention:{titleNews:[{id:"title",titleName:"World title",winnerName:"Kenny Omega",year:1,week:4}],
    injuryNews:[{id:"injury",name:"Samoa Joe",severity:"MAJOR",originalWeeksOut:6,year:1,week:4}]}}};
  await page.route("**/api/session",r=>r.fulfill({json:{...session,playerId,overview:home}}));
  await page.route("**/api/card",r=>{
   const {method,showId}=r.request().postDataJSON();
   if(method==="overview")return r.fulfill({json:home});
   if(method==="resultsArchive")return r.fulfill({json:{items:[{...show}],nextCursor:null}});
   if(method!=="results")return r.fulfill({json:{}});
   resultsReads++;
   if(showId===ppv.showId)return r.fulfill({json:{...show,...ppv,weekShows:[tv,ppv],
    resultsSkin:"FIGHT_NIGHT",eventPosterStyle:"INFERNO"}});
   return r.fulfill({json:{...show,weekShows:[tv,ppv],
    audience:{format:"TV",householdRating:9.73,estimatedViewers:50000,ppvBuys:null}}});
  });
  await page.route("**/api/results-commentary",r=>{
   commentaryReads++;
   return r.fulfill({json:{status:"unavailable"}});
  });
  await page.goto("/#/home");
  await expect(page.getByText("Kenny Omega won World title")).toBeHidden();
  await expect(page.getByText("Samoa Joe suffered an injury")).toBeHidden();
  await expect(page.getByText("9.73",{exact:true})).toHaveCount(0);
  const openTv=page.getByRole("button",{name:"Read Dynamite · TV"});
  await openTv.click();
  const report=page.locator(".ppw-results");
  const story=report.locator(".ppw-result-entry");
  const next=report.getByRole("button",{name:"Reveal next segment",exact:true});
  const after=report.getByRole("button",{name:"After the Bell",exact:true});
  await expect(next).toBeVisible();
  await expect(story).toHaveCount(0);
  await expect(report.locator(".ppw-ringside-dispatch,.ppw-manager-snapshot")).toHaveCount(0);
  await expect(report.getByText(/Kenny Omega wins|A strong main event/)).toHaveCount(0);
  const requestCount=resultsReads;
  await next.focus();
  await page.keyboard.press("Enter");
  await expect(story).toHaveCount(1);
  await expect(story.first().locator("summary").first()).toBeFocused();
  const opening=await story.first().textContent();
  expect(opening).toContain("Kenny Omega");
  expect(opening).toContain("4.50");
  await expect(report.getByText("Ringside confrontation")).toHaveCount(0);
  await expect(after).toHaveCount(0);
  expect(resultsReads).toBe(requestCount);
  await expect.poll(()=>commentaryReads).toBe(1);
  await page.reload();
  await expect(story).toHaveCount(1);
  expect(await story.first().textContent()).toBe(opening);
  await next.click();
  await expect(story).toHaveCount(2);
  await expect(after).toBeVisible();
  expect(await story.first().textContent()).toBe(opening);
  const numbers=report.getByRole("group",{name:"The night in numbers"});
  await expect(numbers).toBeHidden();
  await after.click();
  await expect(numbers).toBeVisible();
  await report.getByRole("button",{name:/PPV The Lottery/}).click();
  await expect(report.locator(".ppw-event-poster")).toHaveAttribute("data-poster","inferno");
  await expect(next).toBeVisible();
  await expect(story).toHaveCount(0);
  await revealAllOwnedResults(report);
  await expect(after).toBeVisible();
  await report.getByRole("button",{name:"Back to previous screen"}).click();
  await expect(story).toHaveCount(2);
  await expect(after).toBeVisible();
  // A different account on this browser does not inherit any TV progress.
  playerId="other-player";
  await page.reload();
  await expect(next).toBeVisible();
  await expect(story).toHaveCount(0);
  expect(await report.evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
 });
}

const broadcastFilms=[
 {id:"arena-pulse",width:320},
 {id:"prime-time-combat",width:390,tv:"PRIME_TIME_COMBAT"},
 {id:"saturday-night-territory",width:430,tv:"SATURDAY_NIGHT_TERRITORY"},
 {id:"midnight-frequency",width:320,tv:"MIDNIGHT_FREQUENCY"},
 {id:"prizefight",width:390,tv:"PRIZEFIGHT"},
 {id:"renegade-tv",width:430,tv:"RENEGADE_TV"},
 {id:"the-grand-stage",width:320,tv:"THE_GRAND_STAGE"},
 {id:"bookervision-2002",width:390,tv:"BOOKERVISION_2002"},
 {id:"strong-style-network",width:430,tv:"STRONG_STYLE_NETWORK"},
 {id:"lucha-fiesta",width:320,tv:"LUCHA_FIESTA"},
 {id:"premium-live",width:390,poster:"INFERNO"},
 {id:"vegas-lights",width:430,poster:"VEGAS_LIGHTS"},
];

test("an off-air regular show reveals the first segment without a TV film",async({page})=>{
 const live={...show,broadcastPackage:"ARENA_PULSE",audience:null};
 const media:string[]=[];
 page.on("request",request=>{
  if(new URL(request.url()).pathname.startsWith("/cinematics/broadcast-v1/"))media.push(request.url());
 });
 await page.route("**/api/session",route=>route.fulfill({json:session}));
 await page.route("**/api/card",route=>route.fulfill({json:route.request().postDataJSON().method==="resultsArchive"?
  {items:[live],nextCursor:null}:live}));
 await page.route("**/api/results-commentary",route=>route.fulfill({json:{status:"unavailable"}}));
 await page.goto("/#/results");
 await page.getByRole("button",{name:/Read ringside report/}).click();
 await page.getByRole("button",{name:"Reveal next segment"}).click();
 await expect(page.locator(".ppw-result-entry")).toHaveCount(1);
 await expect(page.getByRole("dialog",{name:"Broadcast introduction"})).toHaveCount(0);
 expect(media).toEqual([]);
});

for(const film of broadcastFilms){
 test(`Approved ${film.id} plays and brands Ringside at ${film.width}px`,async({page,context},info)=>{
  const height=844;
  await page.setViewportSize({width:film.width,height});
  const cdp=await context.newCDPSession(page);
  await cdp.send("Emulation.setSafeAreaInsetsOverride",{insets:{top:47,bottom:34}});
  const showName=film.id==="vegas-lights"?"The Lottery":
   film.width===320?"Saturday Night Wrestling\nInternational Championship Showcase":"Ascension";
  const promotionName=film.width===320?"International Professional Wrestling Alliance":"Crown Wrestling";
  const result={...show,showName,promotionName,bookingClass:film.poster?"PREMIUM":"REGULAR",
   audience:!film.poster?{format:"TV",householdRating:.86,estimatedViewers:861000,ppvBuys:null}:undefined,
   eventPosterStyle:film.poster,broadcastPackage:film.tv,resultsSkin:"RETRO_BOOKER_02"};
  const media=new Set<string>();
  let views=0;
  page.on("request",request=>{
   const path=new URL(request.url()).pathname;
   if(path.startsWith("/cinematics/broadcast-v1/"))media.add(path);
  });
  await page.route("**/api/session",route=>route.fulfill({json:session}));
  await page.route("**/api/card",route=>{
   const method=route.request().postDataJSON().method;
   if(method==="results")views++;
   return route.fulfill({json:method==="resultsArchive"?{items:[result],nextCursor:null}:result});
  });
  await page.route("**/api/results-commentary",route=>route.fulfill({json:{status:"unavailable"}}));
  await page.goto("/#/results");
  await page.getByRole("button",{name:/Read ringside report/}).click();
  const reveal=page.getByRole("button",{name:"Reveal next segment"});
  const entries=page.locator(".ppw-result-entry");
  await expect(reveal).toBeVisible();
  expect(media.size).toBe(0);
  await expect(entries).toHaveCount(0);
  await reveal.click();
  const intro=page.getByRole("dialog",{name:"Broadcast introduction"});
  const video=intro.locator("video");
  const names=intro.locator(".ppw-broadcast-intro-names");
  await expect(intro).toHaveAttribute("data-broadcast-intro",film.id);
  await expect(names).toBeHidden();
  await expect.poll(()=>video.evaluate((node:HTMLVideoElement)=>
   node.currentTime>0&&node.readyState>=2&&node.videoWidth===540&&node.videoHeight===960&&node.muted&&node.playsInline
  )).toBe(true);
  expect([...media]).toEqual([`/cinematics/broadcast-v1/intro-${film.id}.mp4`]);
  await video.evaluate((node:HTMLVideoElement)=>{node.currentTime=node.duration-2.7;});
  await expect(names).toBeVisible();
  await expect(names.locator(".ppw-broadcast-intro-promotion")).toHaveText(promotionName);
  expect(await names.locator(".ppw-broadcast-intro-show").textContent()).toBe(showName);
  const fits=await intro.evaluate(dialog=>{
   const frame=dialog.querySelector(".ppw-broadcast-intro-frame")!.getBoundingClientRect();
   const names=dialog.querySelector(".ppw-broadcast-intro-names")!;
   const box=names.getBoundingClientRect();
   const controls=dialog.querySelector(".ppw-cinematic-controls")!.getBoundingClientRect();
   return box.top>=frame.top&&box.bottom<=frame.bottom&&box.left>=frame.left&&box.right<=frame.right&&
    names.scrollWidth<=names.clientWidth&&controls.top>=frame.bottom&&controls.bottom<=innerHeight-34;
  });
  expect(fits).toBe(true);
  await expect(entries).toHaveCount(0);
  await page.screenshot({path:info.outputPath(`intro-${film.id}-${film.width}.png`)});
  if(film.id!=="premium-live")await intro.getByRole("button",{name:"Skip intro"}).click();
  await expect(intro).toHaveCount(0);
  await expect(entries).toHaveCount(1);
  expect(views).toBe(1);
 });
}

test("single owner Results separates live response from story investment and clears the dock",async({page,context},info)=>{
 await page.emulateMedia({reducedMotion:"reduce"});
 const cdp=await context.newCDPSession(page);
 await cdp.send("Emulation.setSafeAreaInsetsOverride",{insets:{top:47,bottom:34}});
 const reaction={taste:"TECHNIQUE",reason:"STYLE_FIT",investment:56};
 const [main,promo]=show.entries;
 const result={...show,resultsSkin:"FIGHT_NIGHT",angleCount:2,
  audience:{format:"TV",householdRating:.86,estimatedViewers:861000,ppvBuys:null},
  entries:[
   {...main,crowdResponse:100,audienceReaction:reaction},
   {...promo,headline:"Omega makes his challenge",summary:"Kenny Omega delivered the booked promo.",
    crowdResponse:78,audienceReaction:reaction,segmentContext:{actorNames:["Kenny Omega"],targetNames:[],
    scene:{location:"IN_RING",visual:"NONE",purpose:"SET_UP_MATCH"}}},
   {...promo,slotId:"interview",position:2,segmentKind:"INTERVIEW",headline:"A moment to explain",
    summary:"Samoa Joe gave the booked interview.",
    crowdResponse:41,audienceReaction:reaction,segmentContext:{actorNames:["Samoa Joe"],targetNames:[],
     scene:{location:"INTERVIEW_AREA",visual:"NONE",purpose:"REVEAL_MOTIVATION"}}}
  ]};
 const item={...show,entries:undefined};
 await page.route("**/api/session",route=>route.fulfill({json:{
  ...session,overview:{...overview,promotion:{...overview.promotion,latestShows:[item]}}
 }}));
 await page.route("**/api/card",route=>route.fulfill({json:route.request().postDataJSON().method==="resultsArchive"?
  {items:[item,...Array.from({length:4},(_,index)=>({...item,showId:"old-"+index,showName:"Earlier broadcast "+index}))],
   nextCursor:null}:result}));
 await page.route("**/api/results-commentary",route=>route.fulfill({json:{status:"unavailable"}}));
 await page.goto("/#/results");
 const report=page.locator(".ppw-results");
 const backToTop=report.getByRole("button",{name:"Back to top",exact:true});
 const dock=page.locator(".ppw-bottom-navigation");
 async function verifyDock(width:number,label:string){
  await page.setViewportSize({width,height:740});
  await page.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:"instant"}));
  await expect(backToTop).toBeInViewport();
  const geometry=await backToTop.evaluate(control=>{
   const button=control.getBoundingClientRect();
   const nav=document.querySelector(".ppw-bottom-navigation")!.getBoundingClientRect();
   return {gap:nav.top-button.bottom,height:button.height,overflow:document.documentElement.scrollWidth-innerWidth};
  });
  expect(geometry.gap).toBeGreaterThan(0);
  expect(geometry.height).toBeGreaterThanOrEqual(44);
  expect(geometry.overflow).toBeLessThanOrEqual(1);
  await expect(dock).toBeVisible();
  await page.screenshot({path:info.outputPath(label+"-"+width+".png")});
  await backToTop.focus();
  await backToTop.press("Enter");
  await expect(report.getByRole("heading",{level:1,name:label==="archive-nav"?"THE TAPE LIBRARY":"Show Results",exact:true})).toBeFocused();
 }
 await expect(page.getByRole("button",{name:/Dynamite.*Read ringside report/})).toBeVisible();
 await verifyDock(320,"archive-nav");
 await page.getByRole("button",{name:/Dynamite.*Read ringside report/}).click();
 await expect(report.locator(".ppw-ringside-meta")).toHaveText("Year 1 · Week 4 · TV");
 await expect(report).toHaveAttribute("data-results-skin","fight-night");
 await expect(report.getByRole("navigation",{name:"Certified shows this week"})).toHaveCount(0);
 await expect(report.getByRole("button",{name:"View full show",exact:true})).toHaveCount(0);
 await expect(report.locator(".ppw-result-entry")).toHaveCount(0);
 await revealAllOwnedResults(report);
 const match=report.locator(".ppw-result-match");
 const angles=report.locator(".ppw-result-angle");
 await expect(match.locator(".ppw-result-meter")).toHaveText("100 / 100 crowd response");
 await expect(match.locator(".ppw-ringside-investment")).toHaveText("Story investment · Steady");
 await expect(angles.nth(0).locator(".ppw-ringside-audience-note")).toHaveText(/promo drew a strong.*set up a future match/i);
 await expect(angles.nth(1).locator(".ppw-ringside-audience-note")).toHaveText(/interview drew a muted.*reveal their motivation/i);
 await expect(angles.getByText(/technical wrestling/i)).toHaveCount(0);
 await page.setViewportSize({width:390,height:740});
 await match.scrollIntoViewIfNeeded();
 await match.screenshot({path:info.outputPath("response-investment-390.png")});
 await angles.first().screenshot({path:info.outputPath("promo-feedback-390.png")});
 await angles.last().screenshot({path:info.outputPath("interview-feedback-390.png")});
 for(const width of [320,390,430]){
  await report.getByRole("button",{name:"After the Bell"}).click();
  await verifyDock(width,"results-nav");
  await report.getByRole("button",{name:"Full show",exact:true}).click();
 }
 await report.getByRole("button",{name:"Tape Library"}).click();
 await expect(page.getByRole("button",{name:/Dynamite.*Read ringside report/}).locator(".ppw-archive-score")).toBeVisible();
 await page.getByRole("button",{name:/Dynamite.*Read ringside report/}).click();
 await expect(report.locator(".ppw-result-entry")).toHaveCount(3);
});

test("Arena Pulse gates championship and crowd moments, then restores a static tape",async({page})=>{
 const match=show.entries[0]!,angle=show.entries[1]!;
 const result={...show,arenaSnapshot:{version:1,venueId:"Meridian",venueName:"The Meridian",
  promotionName:"Crown Pro",showName:show.showName,productionLevel:"PREMIUM",capacity:8000,
  style:{color:4,stage:4,mat:0,ropes:4,lights:4,eventApron:false}},
  economics:{attendance:6800,gateRevenue:"0",venueCost:"0",productionCost:"0",travelCost:"0",netResult:"0"},
  entries:[{...match,matchContext:{...match.matchContext,championshipContested:true},
   fallout:{...match.fallout,title:{name:"World Championship",changed:true,division:"SINGLES",
    priorHolderName:"Samoa Joe",winnerName:"Kenny Omega"}}},
   {...angle,segmentKind:"PROMO",crowdResponse:97,segmentRatingStars:3.75,
    segmentContext:{actorNames:["Samoa Joe"],targetNames:[],targetPresence:"MENTIONED"}}]};
 await page.route("**/api/session",route=>route.fulfill({json:session}));
 await page.route("**/api/card",route=>route.fulfill({json:route.request().postDataJSON().method==="resultsArchive"?
  {items:[{...result,entries:undefined}],nextCursor:null}:result}));
 await page.route("**/api/results-commentary",route=>route.fulfill({json:{status:"unavailable"}}));
 await page.goto("/#/results");
 await page.getByRole("button",{name:/Read ringside report/}).click();
 const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
 await click("Start show");
 await page.evaluate(()=>document.querySelector<HTMLButtonElement>("dialog[open] .ppw-cinematic-skip")?.click());
 await expect(page.locator(".cinematic")).toContainText("6,800");
 await click("Continue");
 await expect(page.locator(".bill")).toContainText("World Championship");
 await expect(page.locator(".moment,[data-winner],.ppw-ringside-slot")).toHaveCount(0);
 await click("Reveal result");
 await expect(page.locator(".moment")).toContainText("Kenny Omega");
 await page.locator(".moment button").click();
 await expect(page.locator(".moment")).toHaveCount(0);
 await click("Reveal next segment");
 await click("Reveal result");
 await expect(page.locator(".meter").last()).toHaveClass(/charging/);
 await expect(page.locator(".meter .reaction").last()).toHaveText("MEGA POP!");
 await expect(page.locator(".meter .number").last()).toBeVisible();
 await expect(page.locator(".ppw-segment-score-detail")).toContainText("3.75");
 await page.reload();
 await expect(page.locator(".meter")).toHaveCount(2);
 await expect(page.locator(".moment,.charging")).toHaveCount(0);
});

test("A PPV opens cold on its main event and gives that match its own entrance",async({page})=>{
 await page.setViewportSize({width:320,height:720});
 const result={...show,bookingClass:"PREMIUM",showName:"Starlight PPV",
  arenaSnapshot:{version:1,venueId:"Meridian",venueName:"The Meridian",
  promotionName:"Crown Pro",showName:"Starlight PPV",productionLevel:"PREMIUM",capacity:8000,
  style:{color:4,stage:4,mat:0,ropes:4,lights:4,eventApron:false}},
  economics:{attendance:6800,gateRevenue:"0",venueCost:"0",productionCost:"0",travelCost:"0",netResult:"0"}};
 await page.route("**/api/session",route=>route.fulfill({json:session}));
 await page.route("**/api/card",route=>route.fulfill({json:route.request().postDataJSON().method==="resultsArchive"?
  {items:[{...result,entries:undefined}],nextCursor:null}:result}));
 await page.route("**/api/results-commentary",route=>route.fulfill({json:{status:"unavailable"}}));
 await page.goto("/#/results");
 await page.getByRole("button",{name:/Read ringside report/}).click();
 const click=(name:string)=>page.getByRole("button",{name,exact:true}).click();
 await click("Start show");
 await page.evaluate(()=>document.querySelector<HTMLButtonElement>("dialog[open] .ppw-cinematic-skip")?.click());
 await expect(page.locator(".cinematic .coldopen")).toHaveText("Tonight · Kenny Omega vs Samoa Joe");
 await click("Continue");
 await expect(page.locator(".ppv-main-entrance")).toContainText("Main event · Starlight PPV");
 await expect(page.locator(".ppv-main-entrance")).toContainText("6,800 fans are on their feet");
 await expect(page.locator(".bill")).toHaveCount(0);
 await click("Continue");
 await expect(page.locator(".bill")).toContainText("Main event");
 await click("Reveal result");
 await expect(page.locator(".ppv-main-entrance")).toHaveCount(0);
 // The angle after the main event goes straight to its bill.
 await click("Reveal next segment");
 await expect(page.locator(".ppv-main-entrance")).toHaveCount(0);
 await expect(page.locator(".bill").last()).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
});

test("Head-to-Head Night compares both human shows from the same night after the bell",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const headToHead={own:{promotionName:"AEW",showName:"Dynamite",crowd:84,rating:0.41,entries:[90,78]},
  rival:{promotionName:"Rival Wrestling",showName:"Thunder",crowd:80,rating:0.37,entries:[70,88]},
  line:[{own:90,rival:70},{own:84,rival:79}],winner:"OWN",measure:"TV",margin:0.04,swings:0,
  verdict:"AEW won the night by 0.04 in the ratings."};
 const night={...show,headToHead,audience:{format:"TV",householdRating:0.41,estimatedViewers:null,ppvBuys:null}};
 await page.route("**/api/session",r=>r.fulfill({json:session}));
 await page.route("**/api/card",r=>r.fulfill({json:r.request().postDataJSON().method==="resultsArchive"?
  {items:[{showId:"omega-night",year:1,week:4,showName:"Dynamite",crowdResponse:84,matchCount:1,angleCount:1}],nextCursor:null}:night}));
 await page.route("**/api/results-commentary",r=>r.fulfill({json:{status:"unavailable"}}));
 await page.goto("/#/results");
 await page.getByRole("button",{name:/Read ringside report/}).click();
 await revealAllOwnedResults(page);
 await page.getByRole("button",{name:"After the Bell"}).click();
 const panel=page.getByRole("region",{name:"Head-to-Head Night"});
 await expect(panel).toBeVisible();
 await expect(panel).toContainText("Rival Wrestling");
 await expect(panel).toContainText("0.37 rating");
 await expect(panel.locator(".ppw-h2h-verdict")).toHaveText("AEW won the night by 0.04 in the ratings.");
 await expect(panel.locator("polyline")).toHaveCount(2);
 const box=await panel.boundingBox();
 expect(box!.width).toBeLessThanOrEqual(390);
 await panel.screenshot({path:images+"/head-to-head-night-390.png"});
});

test("Share show card saves a poster of the certified show after the bell",async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const night={...show,audience:{format:"TV",householdRating:0.41,estimatedViewers:null,ppvBuys:null}};
 await page.route("**/api/session",r=>r.fulfill({json:session}));
 await page.route("**/api/card",r=>r.fulfill({json:r.request().postDataJSON().method==="resultsArchive"?
  {items:[{showId:"omega-night",year:1,week:4,showName:"Dynamite",crowdResponse:84,matchCount:1,angleCount:1}],nextCursor:null}:night}));
 await page.route("**/api/results-commentary",r=>r.fulfill({json:{status:"unavailable"}}));
 await page.goto("/#/results");
 await page.getByRole("button",{name:/Read ringside report/}).click();
 await revealAllOwnedResults(page);
 await page.getByRole("button",{name:"After the Bell"}).click();
 const [download]=await Promise.all([page.waitForEvent("download"),
  page.getByRole("button",{name:"Share show card"}).click()]);
 expect(download.suggestedFilename()).toMatch(/dynamite-y1-w4\.png$/);
 await download.saveAs(images+"/share-show-card.png");
 await expect(page.locator(".ppw-share-show-status")).toHaveText(/Show card saved as .*\.png\./);
});
