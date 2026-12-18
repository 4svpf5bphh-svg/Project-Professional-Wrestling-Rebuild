import {legacyArtwork} from "./legacy-artwork.js";
import {confirmAction} from "./confirm-action.js";
import {HERITAGE_RULES,isHeritageRule,type HeritageRule} from "../domain/championship-heritage-rule.js";
import {createChoiceDialog} from "./choice-dialog.js";
import type {InterimCycleInput} from "../db/interim-championships.js";
import type {VacateChampionshipInput} from "../db/championship-vacancies.js";
/** iPhone-first championship history adapted from original PPW.
 * Opening a belt loads only its first 15 reigns, not the World's history.
 */
import {createWrestlerPortrait} from "./wrestler-portrait.js";
import {wrestlerInitials} from "./wrestler-card.js";
import {promotionBrand} from "./broadcast-identity.js";
import {beltCategory,championshipArtworkSource,premiumChampionshipArtworkSource} from "./championship-artwork.js";
import type {TournamentPort} from "./tournament-desk.js";
import type {ChampionshipDirectory,ChampionshipHistory,ChampionshipCard,ReignCursor}
 from "../db/championship-history.js";
export interface ChampionshipPort extends Partial<TournamentPort> {
 loadDirectory():Promise<ChampionshipDirectory>;
 createChampionship?(input:{requestId:string;expectedRevision:number;
  kind:"SECONDARY_MEN"|"WOMEN_SINGLES";name:string}):Promise<unknown>;
 setChampionshipHeritage?(input:{championshipId:string;rule:HeritageRule|null;requestId:string;expectedRevision:number}):Promise<unknown>;
 changeInterimTitle?(input:Pick<InterimCycleInput,"requestId"|"expectedRevision"|"championshipId"|"action">):Promise<unknown>;
 vacateChampionship?(input:Pick<VacateChampionshipInput,"requestId"|"expectedRevision"|"championshipId"|"reason">):Promise<unknown>;
 loadHistory(promotionId:string,championshipId:string,cursor:ReignCursor|null):Promise<ChampionshipHistory>;
 openWrestler?(id:string):void;
 openTeam?(id:string):void;
 /** This opens an ordinary authorised show and an unsaved editable match. */
 planTitleChallenge?(choice:{championshipId:string;holderId:string;
  holderName:string;challengerId:string;challengerName:string}):void;
}
const element=(tag:string,cls="",text="")=>{
 const e=document.createElement(tag);e.className=cls;e.textContent=text;return e;};
const endReasonLabels:Record<string,string>={
 FAVOUR_EXPIRED:"Favour Agreement Expired",
 VOLUNTARY:"Vacated Voluntarily",
 UNABLE_TO_DEFEND:"Unable To Defend",
 PROMOTION_DECISION:"Stripped By Promotion",
 EXCLUSIVE_DEPARTURE:"Contract Departure",
 TEAM_DISSOLVED:"Team Dissolved",
 RETIRED:"Retired",
};
const label=(s:string)=>endReasonLabels[s]??s.replaceAll("_"," ").toLowerCase()
 .replace(/(^|\s)\S/g,c=>c.toUpperCase());
const week=(index:number)=>"YEAR "+(Math.floor(index/52)+1)+" / WEEK "+(index%52+1);
function championPortraits(holders:readonly {name:string;personId?:string}[]){
 const portraits=element("span","ppw-belt-champion-portraits");
 portraits.setAttribute("aria-hidden","true");
 for(const holder of holders){
  const well=element("span","ppw-belt-champion-well");
  well.append(element("span","ppw-belt-champion-initials",wrestlerInitials(holder.name)));
  const portrait=createWrestlerPortrait(holder.name,180,holder.personId);
  if(portrait){
   portrait.alt="";portrait.loading="lazy";portrait.classList.add("ppw-belt-champion-portrait");
   portrait.onerror=()=>portrait.remove();well.append(portrait);
  }
  portraits.append(well);
 }
 return portraits;
}
export async function mountChampionshipDesk(root:HTMLElement,port:ChampionshipPort,
 onBack?:()=>void,initialScope:"WORLD"|"MINE"="MINE",focusChampionshipId?:string){
 root.classList.add("ppw-editor","ppw-championship-desk");
 root.replaceChildren(element("p","ppw-muted","Opening championship records…"));
 try{
  const directory=await port.loadDirectory();
  const header=element("header","ppw-title-hero");
  const eyebrow=element("span","ppw-eyebrow","PPW / CHAMPIONSHIP DIVISION");
  const titleTop=element("div","ppw-v22-title-top");
  const heading=element("h1","","Championships");heading.setAttribute("aria-label",initialScope==="MINE"?"My Champions":"World Championships");
  const subtitle=element("p","ppw-muted",
   "The gold. The champions. The lineage.");
  if(onBack){
   const back=element("button","ppw-title-back","← Back") as HTMLButtonElement;
   back.type="button";back.onclick=onBack;titleTop.append(back);
  }
  titleTop.append(element("span","ppw-v22-title-top-label","PPW · TITLES"));
  header.append(eyebrow,heading,element("div","ppw-v22-title-rule"),subtitle);

  // A dedicated title-creation screen is distinct from the champion list.
  // Returning to the list reuses the already loaded, bounded directory.
  if(port.createChampionship&&directory.canEdit){
   const current=directory.titles.filter(t=>
    t.promotionId===directory.viewerPromotionId&&t.status==="ACTIVE");
   const canSecondary=!current.some(t=>t.division==="SINGLES"&&
    t.bookingDivision==="MEN"&&t.titleRole==="SECONDARY");
   const canWomen=!current.some(t=>t.division==="SINGLES"&&
    t.bookingDivision==="WOMEN"&&t.titleRole==="PRIMARY");
   const create=element("button","ppw-title-back ppw-title-create-entry",
    "＋ Create Championship") as HTMLButtonElement;
   create.type="button";create.disabled=current.length>=8||!canSecondary&&!canWomen;
   create.onclick=()=>{
    const previous=Array.from(root.childNodes);
    const screen=element("section","ppw-title-create-screen");
    const back=element("button","ppw-title-back","← My Champions") as HTMLButtonElement;
    back.type="button";back.onclick=()=>root.replaceChildren(...previous);
    screen.append(back,element("span","ppw-eyebrow","MY PROMOTION / TITLES"),
     element("h1","","Create Championship"),
     element("p","ppw-muted","Choose the division and name the new title."));
    const types=element("div","ppw-title-create-kinds");
    types.setAttribute("role","group");
    types.setAttribute("aria-label","Championship division");
    type Kind="SECONDARY_MEN"|"WOMEN_SINGLES";
    let selected:Kind=canSecondary?"SECONDARY_MEN":"WOMEN_SINGLES";
    const name=document.createElement("input");
    name.type="text";name.maxLength=90;name.minLength=4;
    name.className="ppw-title-create-name";name.setAttribute("aria-label","Championship name");
    const promotion=directory.titles.find(t=>t.promotionId===directory.viewerPromotionId)?.
     promotionName??"";
    const suggested=(kind:Kind)=>promotion+" "+
     (kind==="WOMEN_SINGLES"?"Women's":"Intercontinental")+" Championship";
    name.value=suggested(selected).trim();
    const choices:[Kind,string,boolean][]=[
     ["SECONDARY_MEN","Men's secondary",canSecondary],
     ["WOMEN_SINGLES","Women's singles",canWomen]
    ];
    for(const [kind,label,allowed] of choices){
     const choose=element("button","ppw-title-create-kind",label) as HTMLButtonElement;
     choose.type="button";choose.disabled=!allowed;
     choose.setAttribute("aria-pressed",String(selected===kind));
     choose.onclick=()=>{
      const original=suggested(selected).trim();
      const auto=name.value.trim()===original;
      selected=kind;if(auto)name.value=suggested(selected).trim();
      types.querySelectorAll("button").forEach(b=>
       b.setAttribute("aria-pressed",String(b===choose)));
     };
     types.append(choose);
    }
    const error=element("p","ppw-alert ppw-error");error.hidden=true;
    const submit=element("button","ppw-title-more","Create vacant title") as HTMLButtonElement;
    submit.type="button";
    submit.onclick=async()=>{
     if(!port.createChampionship)return;
     const proposed=name.value.trim();
     if(proposed.length<4||proposed.length>90){
      error.hidden=false;error.textContent="Use a title name of 4–90 characters.";return;
     }
     submit.disabled=true;error.hidden=true;
     try{
      const result=await port.createChampionship({requestId:crypto.randomUUID(),
       expectedRevision:directory.worldRevision,kind:selected,name:proposed});
      if(result&&typeof result==="object"&&"status" in result&&
       (result as {status:unknown}).status==="STALE")
       throw new Error("Another manager changed the World. Reload and try again.");
      await mountChampionshipDesk(root,port,onBack,"MINE");
     }catch(e){
      error.hidden=false;
      error.textContent=e instanceof Error?e.message:"Could not create championship";
      submit.disabled=false;
     }
    };
    screen.append(types,name,
     element("p","ppw-muted",
      "A new championship begins vacant. The first valid title match crowns its champion."),
     submit,error);
    root.replaceChildren(screen);
   };
   titleTop.append(create);
  }
  const search=document.createElement("input");
  search.type="search";search.placeholder="Find a belt, promotion or champion";
  search.className="ppw-title-search";search.setAttribute("aria-label","Search championships");
  const status=document.createElement("select");status.className="ppw-title-status";
  status.setAttribute("aria-label","Filter championship status");
  for(const [v,t] of [["ALL","All titles"],["ACTIVE","Active"],["INACTIVE","Inactive"]]){
   const o=document.createElement("option");o.value=v;o.textContent=t;status.append(o);
  }
  const division=document.createElement("select");division.className="ppw-title-status";
  division.setAttribute("aria-label","Filter singles or tag championships");
  for(const [v,t] of [["ALL","All divisions"],["SINGLES","Singles"],["TAG","Tag teams"]]){
   const o=document.createElement("option");o.value=v;o.textContent=t;division.append(o);
  }
  const tier=document.createElement("select");tier.className="ppw-title-status";
  tier.setAttribute("aria-label","Filter championship level");
  for(const [value,text] of [["ALL","All title levels"],["PRIMARY","Primary titles"],["SECONDARY","Secondary titles"]]){
   const option=document.createElement("option");option.value=value;option.textContent=text;tier.append(option);
  }
  const facts=element("section","ppw-title-overview");
  let scope=initialScope;
  const scopeTabs=element("nav","ppw-title-scope-tabs");
  scopeTabs.setAttribute("aria-label","Championship scope");
  const mine=element("button","ppw-title-back","My Champions") as HTMLButtonElement;
  const world=element("button","ppw-title-back","World Championships") as HTMLButtonElement;
  mine.type=world.type="button";
  mine.textContent="My titles";mine.setAttribute("aria-label","My Champions");world.textContent="World titles";world.setAttribute("aria-label","World Championships");
  mine.onclick=()=>{scope="MINE";heading.setAttribute("aria-label","My Champions");update();};
  world.onclick=()=>{scope="WORLD";heading.setAttribute("aria-label","World Championships");update();};
  scopeTabs.append(mine,world);
  // The headline totals always match the selected promotion scope.
  const updateFacts=(titles:ChampionshipCard[])=>{
   const live=titles.filter(t=>t.status==="ACTIVE");
   facts.replaceChildren();
   for(const [name,value] of [
    [scope==="MINE"?"MY TITLES":"WORLD TITLES",titles.length],
    ["ACTIVE BELTS",live.length],
    ["REIGNING CHAMPIONS",live.filter(t=>t.holderId!==null).length],
   ] as const){
    const box=element("article","ppw-title-overview-fact");
    box.append(element("small","",name),element("strong","",String(value)));
    facts.append(box);
   }
  };
  const tabs=element("div","ppw-title-filters");
  const refine=document.createElement("details");refine.className="ppw-v22-title-refine";refine.append(element("summary","","Filters & scope totals"),status,division,tier,facts);tabs.append(search,refine);
  const summary=element("p","ppw-title-summary");
  const list=element("section","ppw-title-list");
  const noTitles=element("p","ppw-title-scope-empty",directory.titles.length?
   "No championships match this view.":"No championships have been created in this World.");
  const listHead=element("div","ppw-v22-title-listhead");listHead.append(element("h2","","Championship directory"),summary);
  root.replaceChildren(titleTop,header,scopeTabs,tabs,listHead,list,noTitles);
  const buckets=new Map<string,{card:HTMLElement;title:ChampionshipCard}>();
  function titleCard(title:ChampionshipCard){
   const details=document.createElement("details");
   details.className="ppw-belt-card";
   details.classList.add(title.status==="ACTIVE"?"ppw-belt-active":"ppw-belt-inactive");
   details.classList.add(title.division==="TAG"?"ppw-belt-tag":"ppw-belt-singles");
   details.classList.add(title.titleRole==="SECONDARY"?"ppw-belt-secondary":"ppw-belt-primary");
   if(title.promotionId===directory.viewerPromotionId)details.classList.add("ppw-belt-ours");
   details.dataset.reign=title.currentReignId??"VACANT";
   if(title.holderId&&title.status==="ACTIVE")details.classList.add("ppw-belt-crowned");
   const head=document.createElement("summary");head.className="ppw-belt-summary";
   // Championship presentation is deliberately typographic: 26 existing
   // World titles cannot credibly use one generic illustrated belt template.
   const family=beltCategory(title.name,title.division);
   details.dataset.titleFamily=family;
   details.dataset.promotionBrand=promotionBrand(title.promotionName).key;
   const identity=element("span","ppw-belt-identity");
   identity.append(element("small","ppw-belt-title-kicker",
    family==="tag"?"TAG TEAM CHAMPIONSHIP":
    title.bookingDivision==="WOMEN"||family==="women"?"WOMEN'S CHAMPIONSHIP":
    family==="world"?"WORLD CHAMPIONSHIP":"CHAMPIONSHIP"));
   identity.append(element("strong","ppw-belt-name",title.name));
   const promo=element("span","ppw-belt-promotion",
    title.promotionName+" / "+(title.division==="TAG"?"TAG TEAM":"SINGLES")+
    " · "+(title.titleRole==="SECONDARY"?"SECONDARY TITLE":"PRIMARY TITLE"));
   identity.append(promo);
   const belt=element("img","ppw-v22-belt-art") as HTMLImageElement;
   belt.src=premiumChampionshipArtworkSource(title.name,title.division,title.bookingDivision);
   belt.alt="";belt.loading="lazy";belt.decoding="async";belt.width=720;belt.height=480;
   belt.onerror=()=>{belt.onerror=()=>belt.remove();belt.classList.add("ppw-belt-art-fallback");belt.src=championshipArtworkSource(title.name,title.division,title.promotionName);};
   identity.append(belt);
   const throne=element("span","ppw-belt-current-display");
   let vacancy:HTMLDetailsElement|undefined;
   if(port.vacateChampionship&&initialScope==="MINE"&&directory.canEdit&&
    title.promotionId===directory.viewerPromotionId&&title.currentReignId){
    const change=document.createElement("details");
    change.append(element("summary","ppw-title-back",title.interim?"Vacate lineal championship":"End this reign"));
    const reason=document.createElement("select");
    reason.setAttribute("aria-label","Reason for ending the reign");
    for(const [value,text] of [["VOLUNTARY","Champion vacates voluntarily"],
     ["UNABLE_TO_DEFEND","Champion cannot defend"],["PROMOTION_DECISION","Promotion strips the title"]]){
     const option=document.createElement("option");option.value=value;option.textContent=text;reason.append(option);
    }
    const apply=document.createElement("button");apply.type="button";apply.className="ppw-title-back";
    apply.textContent="Confirm vacancy";
    const feedback=element("p","ppw-muted");feedback.setAttribute("role","status");
    apply.onclick=async()=>{
     if(!await confirmAction("End "+title.holderName+"’s reign and leave the title vacant?"+
      (title.interim?" This also closes the interim cycle.":""),
      {title:"Vacate the championship?",confirm:"End reign",destructive:true})||!apply.isConnected)return;
     apply.disabled=true;
     try{
      const result=await port.vacateChampionship!({requestId:crypto.randomUUID(),expectedRevision:directory.worldRevision,
       championshipId:title.championshipId,reason:reason.value as VacateChampionshipInput["reason"]}) as {status?:string};
      if(result.status==="STALE")throw new Error("The World changed. Reopen Championships to review the current reign.");
      await mountChampionshipDesk(root,port,onBack,initialScope,title.championshipId);
     }catch(error){feedback.textContent=error instanceof Error?error.message:"The reign could not be ended.";apply.disabled=false;}
    };
    change.append(reason,apply,feedback);vacancy=change;
   }
   if(title.holderName){
    throne.append(championPortraits(title.holderMembers??[{
     personId:title.holderType==="PERSON"?title.holderId??undefined:undefined,name:title.holderName
    }]));
   }
   const reign=element("span","ppw-belt-champion-copy");
   reign.append(element("small","ppw-belt-reign-title",title.holderId?title.interim?"LINEAL CHAMPION":"REIGNING CHAMPION":"TITLE VACANT"),
    element("strong","ppw-belt-current",title.holderName??"No current champion"));
   throne.append(reign);identity.append(throne);
   const interimPanel=element("section","ppw-belt-contender-board ppw-interim-title-panel");
   if(title.interim){
    const champion=element("div","ppw-legacy-champion");
    if(title.interim.holderName)champion.append(championPortraits(
     title.interim.holderMembers??[{name:title.interim.holderName}]));
    const copy=element("span","ppw-belt-champion-copy");
    copy.append(element("span","ppw-eyebrow","Interim champion"),
     element("strong","",title.interim.holderName??"Interim championship vacant"));
    champion.append(copy);
    interimPanel.append(element("h3","","Interim championship"),champion);
    const deadline=title.interim.unifyByWeekIndex;
    if(deadline!==null&&title.interim.holderName){
     interimPanel.classList.add("ppw-legacy-art-surface");
     interimPanel.prepend(legacyArtwork("championship-unification"));
    }
    interimPanel.append(element("p","ppw-muted",
     (title.interim.holderName?title.interim.defenses+" certified defence"+(title.interim.defenses===1?"":"s")+" · ":"")+
     (deadline===null?"Awaiting medical clearance":"Unification window through "+week(deadline))));
   }
   if(port.changeInterimTitle&&directory.canEdit&&title.promotionId===directory.viewerPromotionId&&
    (title.interim||title.interimEligible)){
    const action=title.interim?"CANCEL":"OPEN";
    const actionLabel=title.interim?"End interim cycle":"Open interim championship";
    const feedback=element("p","ppw-muted");feedback.setAttribute("role","status");
    const change=element("button","ppw-title-back",actionLabel) as HTMLButtonElement;
    change.type="button";
    change.onclick=async()=>{
     if(!await confirmAction(action==="OPEN"?
      "Keep the current reign and open an interim championship while the champion recovers?":
      "End the interim reign and keep the lineal champion?",
      {title:actionLabel,confirm:actionLabel,destructive:action==="CANCEL"})||!change.isConnected)return;
     change.disabled=true;
     try{
      const result=await port.changeInterimTitle!({requestId:crypto.randomUUID(),
       expectedRevision:directory.worldRevision,championshipId:title.championshipId,action}) as {status?:string};
      if(result.status==="STALE")throw new Error("The World changed. Reopen Championships to review the current reign.");
      await mountChampionshipDesk(root,port,onBack,initialScope,title.championshipId);
     }catch(error){
      feedback.textContent=error instanceof Error?error.message:"The interim championship could not be changed.";
      change.disabled=false;
     }
    };
    interimPanel.append(change,feedback);
   }
   const more=element("span","ppw-belt-meta");
   for(const [label,value] of [["Prestige",String(Math.round(title.prestige))],["Defences",String(title.defenses)]]){const cell=element("span","ppw-v22-belt-fact");cell.append(element("small","",label),element("strong","",value));more.append(cell);}
   head.append(identity,more,element("span","ppw-v22-belt-open","View championship ›"));
   if(title.lastPrestigeChange!==undefined&&title.lastPrestigeChange!==0)
    more.append(element("small","ppw-belt-prestige-change",
     (title.lastPrestigeChange>0?"+":"")+title.lastPrestigeChange.toFixed(2)+" this week"));
   const history=element("div","ppw-belt-history");
   const historyIntro=element("div","ppw-belt-history-heading");
   historyIntro.append(element("h3","","Championship lineage"),
    element("span","",title.status==="ACTIVE"?"ACTIVE LINEAGE":"INACTIVE TITLE"));
   history.append(historyIntro);
   // Ranked contenders exist only for the owner's licensed roster, and only
   // after a genuinely certified match. A celebrity with no result is not #1.
   const contenders=title.promotionId===directory.viewerPromotionId?
    directory.contenders?.[title.championshipId]:undefined;
   const contenderPanel=contenders===undefined?null:
    element("section","ppw-belt-contender-board");
   if(contenderPanel&&contenders){
    contenderPanel.append(element("h3","","Title contenders"),
     element("p","ppw-muted","Last 26 weeks · certified match form"));
    if(contenders.length===0)
     contenderPanel.append(element("p","ppw-muted",
      "No earned contenders yet. Book matches to establish the rankings."));
    for(const candidate of contenders){
     const entry=element("div","ppw-belt-contender");
     const place=element("strong","ppw-belt-contender-rank",
      "#"+candidate.rank);
     const wrestler=element("button","ppw-title-holder ppw-belt-contender-name",
      candidate.name) as HTMLButtonElement;
     wrestler.type="button";
     if(candidate.format==="SINGLES"&&port.openWrestler)
      wrestler.onclick=()=>port.openWrestler!(candidate.id);
     else if(candidate.format==="TAG"&&port.openTeam)
      wrestler.onclick=()=>port.openTeam!(candidate.id);
     else wrestler.disabled=true;
     const form=element("span","ppw-belt-contender-form",
      candidate.wins+"W · "+candidate.losses+"L · "+
      candidate.score.toFixed(1)+" form");
     entry.append(place,wrestler,form);
     if(title.division==="SINGLES"&&!title.interim&&title.holderId&&title.holderName&&
      port.planTitleChallenge&&directory.canEdit){
      const plan=element("button","ppw-title-contender-plan",
       "Plan title challenge") as HTMLButtonElement;
      plan.type="button";
      plan.onclick=()=>port.planTitleChallenge!({
       championshipId:title.championshipId,holderId:title.holderId!,
       holderName:title.holderName!,challengerId:candidate.id,
       challengerName:candidate.name
      });
      entry.append(plan);
     }
     contenderPanel.append(entry);
    }
    history.append(contenderPanel);
   }
   if(title.lastContestWeekIndex!==undefined&&title.lastContestWeekIndex!==null){
    const idleWeeks=Math.max(0,(directory.year-1)*52+directory.week-1-title.lastContestWeekIndex-
     (title.defenceExemptWeeks??0));
    history.append(element("p","ppw-title-heritage-fact",
     title.currentReignId?"Defence clock · "+idleWeeks+" eligible weeks since the last contest":
      "Last certified title contest · "+week(title.lastContestWeekIndex)));
   }
   else history.append(element("p","ppw-title-heritage-fact",
    "No verified championship contest has been recorded yet."));
   details.append(head);
   if(interimPanel.childElementCount)details.append(interimPanel);
   const rules=element("section","ppw-belt-contender-board ppw-interim-title-panel");
   if(title.heritageRule){
    const theme=HERITAGE_RULES[title.heritageRule];
    rules.append(element("h3","",theme.label),element("p","ppw-muted",theme.description));
   }
   if(port.setChampionshipHeritage&&directory.canEdit&&title.status==="ACTIVE"&&title.promotionId===directory.viewerPromotionId){
    const feedback=element("p","ppw-muted");feedback.setAttribute("role","status");
    rules.append(createChoiceDialog("Championship rules",title.heritageRule??"",[
     {value:"",label:"Standard title rules"},
     ...Object.entries(HERITAGE_RULES).map(([value,rule])=>({value,label:rule.label}))
    ],async value=>{
     const rule=isHeritageRule(value)?value:null;
     if(rule===(title.heritageRule??null))return;
     try{
      const result=await port.setChampionshipHeritage!({rule,championshipId:title.championshipId,
       requestId:crypto.randomUUID(),expectedRevision:directory.worldRevision}) as {status?:string};
      if(result.status==="STALE")throw new Error("The World changed. Reopen Championships and review the saved rule.");
      await mountChampionshipDesk(root,port,onBack,initialScope,title.championshipId);
     }catch(error){
      feedback.textContent=error instanceof Error?error.message:"The rule could not be saved.";
     }
    }),feedback);
   }
   if(rules.childElementCount)details.append(rules);
   if(vacancy)details.append(vacancy);
   details.append(history);
   let page:ReignCursor|null=null,loaded=false,busy=false;
   async function loadMore(){
    if(busy)return;
    busy=true;
    const pending=element("p","ppw-muted","Consulting the record books…");
    history.append(pending);
    try{
     const data=await port.loadHistory(title.promotionId,title.championshipId,page);
     pending.remove();
     if(!loaded){
      history.replaceChildren(historyIntro,...(contenderPanel?[contenderPanel]:[]));
      if(!data.reigns.length)history.append(element("p","ppw-muted",
       "No reign recorded yet. The belt is awaiting its first champion."));
     }
     for(const reign of data.reigns){
      const article=element("article","ppw-title-reign");
      const name=element("button","ppw-title-holder",reign.holderName) as HTMLButtonElement;
      name.type="button";
      if(reign.holderType==="PERSON"&&port.openWrestler)
       name.onclick=()=>port.openWrestler!(reign.holderId);
      else if(reign.holderType==="TEAM"&&port.openTeam)
       name.onclick=()=>port.openTeam!(reign.holderId);
      else name.disabled=true;
      if(reign.isCurrent)article.classList.add("ppw-title-reign-current");
      article.append(name,
       element("span","ppw-title-reign-state",
        reign.reignKind==="INTERIM"?reign.status==="ACTIVE"?"INTERIM CHAMPION":"PAST INTERIM REIGN":
        reign.isCurrent?"REIGNING CHAMPION":label(reign.endReason??reign.status)),
       element("span","ppw-title-reign-period",week(reign.startWeekIndex)+
        " → "+(reign.endedWeekIndex===null?"PRESENT":week(reign.endedWeekIndex))),
       element("span","ppw-title-defenses",reign.defenses+
        (reign.defenses===1?" defense":" defenses")));
      history.append(article);
     }
     page=data.nextCursor;loaded=true;
     const old=history.querySelector(".ppw-title-more");old?.remove();
     if(page){
      const more=element("button","ppw-title-more","Older reigns ↓") as HTMLButtonElement;
      more.type="button";more.onclick=()=>void loadMore();history.append(more);
     }
    }catch(err){
     pending.textContent=err instanceof Error?err.message:"Unable to read title history";
     const retry=element("button","ppw-title-more","Retry") as HTMLButtonElement;
     retry.type="button";retry.onclick=()=>{pending.remove();retry.remove();void loadMore();};
     history.append(retry);
    }finally{busy=false;}
   }
   details.addEventListener("toggle",()=>{if(details.open&&!loaded&&!busy)void loadMore();});
   return details;
  }
  for(const title of directory.titles){
   const card=titleCard(title);
   buckets.set(title.promotionId+":"+title.championshipId,{card,title});
   list.append(card);
  }
  const update=()=>{
   const query=search.value.trim().toLocaleLowerCase();
   const scoped=scope==="MINE"?directory.titles.filter(title=>
    title.promotionId===directory.viewerPromotionId):directory.titles;
   let shown=0,active=0;
   for(const {card,title} of buckets.values()){
    const match=(scope==="WORLD"||title.promotionId===directory.viewerPromotionId)&&
     (status.value==="ALL"||status.value===title.status)&&
     (division.value==="ALL"||division.value===title.division)&&
     (tier.value==="ALL"||tier.value===(title.titleRole??"PRIMARY"))&&
     (!query||[title.name,title.promotionName,title.holderName??"",title.interim?.holderName??""]
      .some(s=>s.toLocaleLowerCase().includes(query)));
    card.hidden=!match;
    if(match){
     shown++;
     if(title.status==="ACTIVE")active++;
    }
   }
   mine.setAttribute("aria-pressed",String(scope==="MINE"));
   world.setAttribute("aria-pressed",String(scope==="WORLD"));
   updateFacts(scoped);noTitles.hidden=shown!==0;
   summary.textContent=shown+" of "+scoped.length+" championship"+(scoped.length===1?"":"s")+
    " · "+active+" active";
  };
  search.addEventListener("input",update);
  status.addEventListener("change",update);
  division.addEventListener("change",update);
  tier.addEventListener("change",update);
  update();
  const focused=focusChampionshipId&&buckets.get(directory.viewerPromotionId+":"+focusChampionshipId)?.card;
  if(focused instanceof HTMLDetailsElement){
   focused.open=true;
   focused.querySelector("summary")?.focus({preventScroll:true});
   focused.scrollIntoView({block:"start",behavior:"instant"});
  }
 }catch(e){
  const error=element("p","ppw-alert ppw-error",
   e instanceof Error?e.message:"Championship history unavailable");
  const retry=element("button","ppw-title-more","Try again") as HTMLButtonElement;
  retry.type="button";retry.onclick=()=>void mountChampionshipDesk(root,port,onBack,initialScope,focusChampionshipId);
  root.replaceChildren(error,retry);
 }
}
