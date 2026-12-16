import {test,expect} from "@playwright/test";
import {mockSignedSession} from "../fixtures/browser-session.js";
const overview={world:{revision:5,name:"Genesis",year:3,week:1,phase:"OPEN",
 nextLockEpoch:Date.now()/1000+5000,serverEpoch:Date.now()/1000},
 membership:"ACTIVE",promotion:{id:"home",name:"CWA",tier:"INDEPENDENT",
 cash:2000000,debt:0,lastWeeklyNet:0,financialDistress:"HEALTHY"}};
const stories=[
 {id:"week52:official",year:2,week:52,desk:"OFFICIAL",
  certainty:"CONFIRMED",promotionId:"home",promotionName:"CWA",
  showId:"s52",showName:"Winter Crown",title:"The Year Ends With a Champion",summary:"A certified title change.",
  sourceKind:"TITLE",editorial:{commentary:"The desk expects a difficult first defence."}},
 {id:"signing:brief",year:2,week:52,desk:"OFFICIAL",certainty:"CONFIRMED",promotionId:"rival",promotionName:"Rival Wrestling",showId:"s52",title:"Rival Wrestling signs a prospect",summary:"A public signing, not a debut.",sourceKind:"EVENT"},
 {id:"programme:official:under-card",year:2,week:52,desk:"OFFICIAL",certainty:"CONFIRMED",promotionId:"home",
  promotionName:"CWA",showId:"s52",showName:"Winter Crown",title:"Alix Vale answers a challenge",summary:"Vale responded on screen.",sourceKind:"ANGLE"},
 {id:"week51:official",year:2,week:51,desk:"OFFICIAL",
  certainty:"CONFIRMED",promotionId:"home",promotionName:"CWA",
  showId:"s51",title:"The Road to the Finale",summary:"The official rivalry grew.",
  sourceKind:"MATCH"},
 {id:"week52:dirt",year:2,week:52,desk:"DIRT",
  certainty:"SPECULATION",promotionId:"home",promotionName:"CWA",
  showId:"s52",title:"A Champion With Enemies?",summary:"The rumour mill is busy.",
  sourceKind:"CROWD",editorial:{headline:"A Champion With Enemies?",
   commentary:"Could the new champion face a colder reception after Winter Crown?",
   fans:["Let the champion enjoy the first night.",null,null]}},
 {id:"week51:dirt",year:2,week:51,desk:"DIRT",
  certainty:"SPECULATION",promotionId:"home",promotionName:"CWA",
  showId:"s51",title:"Locker Room Whisper",summary:"Speculation from last week.",
  sourceKind:"CROWD"}
];
for(const width of [320,390]){
 test(`Both News desks distinguish certified This Week from previous weeks at ${width}px`,
 async({page},info)=>{
  await page.setViewportSize({width,height:width===320?568:844});
  const calls:{method:string;desk?:string;edition?:{year:number;week:number}}[]=[];
  await page.addInitScript(showIds=>{
   for(const id of showIds)localStorage.setItem("ppw-ringside:v1:"+JSON.stringify(["world","manager",id]),
    JSON.stringify({revealed:2,full:true}));
  },["s52","s51"]);
  await mockSignedSession(page,{
   worldId:"world",playerId:"manager",csrfToken:"opaque",
   overview,availablePromotions:[],unseenLegendReveal:false
  });
  await page.route("**/api/card",r=>{
   const {method,desk,edition}=r.request().postDataJSON();
   calls.push({method,desk,edition});
   if(method==="industry")return r.fulfill({json:{
    worldName:"Genesis",year:3,week:1,worldRevision:5,ownPromotionId:"home",
    ownPromotionName:"CWA",promotions:[],headlines:[],broadcasts:[]
   }});
   if(method==="industryNews")return r.fulfill({json:{
    latestEdition:{year:2,week:52},selectedEdition:edition??{year:2,week:52},awards:[],annualAwards:[],
    voices:[],stories:[...stories,{...stories[0]!,id:"duplicate-editorial-source"}]
     .filter(s=>s.desk===desk&&s.year===(edition?.year??2)&&s.week===(edition?.week??52))
   }});
   return r.fulfill({json:{}});
  });
  await page.goto("/#/news");
  for(const [desk,current,older] of [
   ["Official News","The Year Ends With a Champion","The Road to the Finale"],
   ["Dirt Sheets","A Champion With Enemies?","Locker Room Whisper"]
  ] as const){
   await page.getByRole("button",{name:desk}).click();
   const news=page.locator(".ppw-news");
   await expect(news.locator(".ppw-news-edition-label")).toHaveText("THIS WEEK");
   await expect(news.locator(".ppw-news-edition-clock"))
    .toHaveText("YEAR 2 · WEEK 52");
   await expect(news.locator(".ppw-news-edition-current")).toContainText(current);
   await expect(news.locator(".ppw-news-edition-current")).not.toContainText(older);
   await expect(news.getByText(older)).toHaveCount(0);
   expect(calls.filter(call=>call.edition)).toHaveLength(desk==="Official News"?0:1);
   if(desk==="Official News"){
    const article=news.locator(".ppw-news-story.ppw-news-lead").first();
    const contrast=await article.evaluate(root=>{
     const rgb=(value:string)=>[...value.matchAll(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/g)]
      .map(match=>match.slice(1,4).map(Number));
     const luminance=(colors:number[])=>colors.map(channel=>channel/255)
      .map(channel=>channel<=0.04045?channel/12.92:((channel+0.055)/1.055)**2.4)
      .reduce((total,channel,i)=>total+channel*[0.2126,0.7152,0.0722][i]!,0);
     const paper=rgb(getComputedStyle(root).backgroundImage).map(luminance);
     const text=[...root.querySelectorAll(":scope > .ppw-news-eyebrow, :scope > .ppw-news-desk, :scope > .ppw-news-story-title, :scope > p, :scope > small")];
     return {paper:paper.length,text:text.map(element=>{
      const color=luminance(rgb(getComputedStyle(element).color)[0]!);
      return {label:element.textContent,
       ratio:Math.min(...paper.map(bg=>(Math.max(color,bg)+0.05)/(Math.min(color,bg)+0.05)))};
     })};
    });
    expect(contrast.paper).toBeGreaterThanOrEqual(2);
    expect(contrast.text.length).toBeGreaterThanOrEqual(4);
    for(const text of contrast.text)expect(text.ratio,text.label??"Official story text").toBeGreaterThanOrEqual(4.5);
    const digest=news.locator(".ppw-news-edition-current .ppw-news-digest");
    await expect(digest).toContainText("ELSEWHERE THIS WEEK");
    await digest.getByText("Rival Wrestling signs a prospect").click();
    await expect(digest.getByText("A public signing, not a debut.")).toBeVisible();
    const signing=digest.locator(".ppw-news-brief").filter({hasText:"Rival Wrestling signs a prospect"});
    await expect(signing.locator(".ppw-hot-tag-thread")).toHaveCount(0);
    await expect(signing.locator(".ppw-legacy-thumb")).toHaveAttribute("src",/news-signing\.webp$/);
    await expect(article.locator(".ppw-legacy-thumb")).toHaveAttribute("src",/news-title-news\.webp$/);
    await expect(digest.locator(".ppw-news-brief").filter({hasText:"Alix Vale answers a challenge"}).locator(".ppw-legacy-thumb")).toHaveAttribute("src",/news-programme-update\.webp$/);
    await digest.getByText("Alix Vale answers a challenge").click();
    const read=digest.getByRole("link",{name:"Read results"});
    await expect(read).toHaveAttribute("href","#/results");
    const bounds=await read.boundingBox();
    expect(bounds?.width).toBeGreaterThanOrEqual(44);expect(bounds?.height).toBeGreaterThanOrEqual(44);
    await read.scrollIntoViewIfNeeded();
    expect(await read.evaluate(link=>{
     const {x,y,width,height}=link.getBoundingClientRect();
     return [4,height/2,height-4].every(offset=>link.contains(document.elementFromPoint(x+width/2,y+offset)));
    })).toBe(true);
    await expect(article).toContainText("Winter Crown");
    await expect(article.getByText("A certified title change.")).toHaveCount(0);
    await expect(article.getByText("Editorial opinion")).toHaveCount(0);
    await expect(article.getByText("The desk expects a difficult first defence.")).toBeVisible();
   }else{
    await expect(news.getByText("Could the new champion face a colder reception after Winter Crown?")).toBeVisible();
    await expect(news.locator(".ppw-news-edition-current .ppw-news-lead .ppw-hot-tag-thread")).toBeVisible();
    await expect(news.locator(".ppw-news-edition-current .ppw-news-lead .ppw-legacy-thumb")).toHaveAttribute("src",/news-dirt-sheets\.webp$/);
   }
   await expect(news.getByText(/View confirmed facts|View source report/)).toHaveCount(0);
   await page.evaluate(()=>window.scrollTo(0,0));
   await page.screenshot({path:info.outputPath((desk==="Official News"?"official-news-":"dirt-sheets-")+width+".png")});
   const safe=await page.evaluate(()=>
    document.documentElement.scrollWidth-innerWidth);
   expect(safe,`No ${desk} iPhone horizontal overflow`).toBeLessThanOrEqual(1);
   await news.getByLabel("Browse published editions").click();
   await news.getByRole("combobox",{name:"Week",exact:true}).selectOption("51");
   await news.getByRole("button",{name:"Open edition"}).click();
   await expect(news.locator(".ppw-news-edition-label")).toHaveText("FROM THE ARCHIVE");
   await expect(news.locator(".ppw-news-edition-current")).toContainText(older);
   await expect(news.getByText(current,{exact:true})).toHaveCount(0);
   await news.getByLabel("Browse published editions").click();
   await news.getByRole("button",{name:"Latest edition"}).click();
   await expect(news.locator(".ppw-news-edition-label")).toHaveText("THIS WEEK");
  }
  expect(calls.filter(call=>call.method==="industryNews").map(call=>[call.desk,call.edition?.week]))
   .toEqual([["OFFICIAL",undefined],["OFFICIAL",51],["OFFICIAL",undefined],
    ["DIRT",undefined],["DIRT",51],["DIRT",undefined]]);
 });
}
