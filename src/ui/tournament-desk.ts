import {legacyArtwork} from "./legacy-artwork.js";
import {talentWorkspaceFrame} from "./talent-workspace-frame.js";
/** Compact four/eight-person tournament archive in the existing
 * Championships workspace. No new root navigation or client polling.
 */
import {createChoiceDialog} from "./choice-dialog.js";
import {confirmAction} from "./confirm-action.js";
import {roundRobinRules,tournamentBoutLabel,type TournamentFormat,type TournamentSize}
 from "../domain/tournament-bracket.js";
import type {readTournamentWorkspace,createTournament,cancelTournament,replaceTournamentEntrant}
 from "../db/tournament-workspace.js";
type View=Awaited<ReturnType<typeof readTournamentWorkspace>>;
type Heritage=View["heritage"][number];
type Result=Awaited<ReturnType<typeof createTournament>>;
type CancelResult=Awaited<ReturnType<typeof cancelTournament>>;
export interface TournamentPort{
 loadTournaments(selectedId?:string):Promise<View>;
 createTournament(input:{requestId:string;expectedRevision:number;
  name:string;division:"MEN"|"WOMEN";entrants:string[];
  championshipId:string|null;format?:TournamentFormat;annual?:true;contractPrize?:true;interimPrize?:true}):Promise<Result>;
 cancelTournament(input:{requestId:string;expectedRevision:number;
  tournamentId:string}):Promise<CancelResult>;
 replaceEntrant?(input:{requestId:string;expectedRevision:number;tournamentId:string;
  outgoingId:string;incomingId:string}):ReturnType<typeof replaceTournamentEntrant>;
 planTitleChallenge?(choice:{championshipId:string;holderId:string;
  holderName:string;challengerId:string;challengerName:string;titleOpportunityId?:string;titleOpportunityDefence?:true}):void;
}
const el=(tag:string,cls="",value="")=>{
 const node=document.createElement(tag);
 node.className=cls;node.textContent=value;return node;
};
const button=(label:string,click:()=>void)=>{
 const x=el("button","ppw-title-back",label) as HTMLButtonElement;
 x.type="button";x.onclick=click;return x;
};
export async function mountTournamentDesk(root:HTMLElement,
 port:TournamentPort,onBack:()=>void,selectedId?:string){
 root.classList.add("ppw-editor","ppw-tournament-desk");
 root.replaceChildren(el("p","ppw-muted","Opening your tournament brackets…"));
 let view:View;
 try{view=await port.loadTournaments(selectedId);}
 catch(e){root.replaceChildren(button("← Promotion",onBack),
  el("p","ppw-alert ppw-error",e instanceof Error?e.message:"Unable to load tournaments"));return;}
 const head=el("header","ppw-title-hero ppw-legacy-art-surface");
 head.append(legacyArtwork("tournaments"),button("← Promotion",onBack),
  el("span","ppw-eyebrow","MY PROMOTION / TOURNAMENTS"),
  el("h1","","The Road to the Final"),
  el("p","ppw-muted","Book the matches on your ordinary shows. Winners advance only after certified results."));
 root.replaceChildren(head,talentWorkspaceFrame("tournaments",head));
 const history=el("section","ppw-tournament-heritage");
 history.append(el("h2","","The Tournament Record Book"),
  el("p","ppw-muted","Traditions are earned through completed editions in different World seasons, not bought or awarded for simply creating a draw."));
 if(view.historyTruncated)history.append(el("p","ppw-muted",
  "Showing heritage from the latest 200 tournaments only — older results remain in the World but aren't included in these counts."));
 const hasActive=view.tournaments.some(t=>t.status==="ACTIVE");
 let prepareEdition:(heritage:Heritage)=>void=()=>{};
 const older=el("details","ppw-tournament-more");
 older.append(el("summary","","More tournament traditions"));
 for(const [seriesIndex,heritage] of (view.heritage??[]).slice(0,12).entries()){
  const item=el("article","ppw-tournament-legacy");
  item.append(el("span","ppw-eyebrow",heritage.legacy),
   el("h3","",heritage.name),
   el("p","ppw-muted",heritage.division+" · "+heritage.completedEditions+
    (heritage.completedEditions===1?" completed edition":" completed editions")+
    " · "+heritage.seasons+(heritage.seasons===1?" season":" seasons")));
  if(heritage.latestChampion){
   item.append(el("p","ppw-tournament-legacy-winner",
    "Defending tournament winner: "+heritage.latestChampion.name));
   if(heritage.leaders.length){
    const leaders=heritage.leaders.slice(0,3).map(x=>
     x.name+" ("+x.wins+(x.wins===1?" win":" wins")+")");
    item.append(el("p","ppw-muted","Record winners: "+leaders.join(" · ")));
   }
   if(heritage.lastFinalRatingStars!==null)
    item.append(el("p","ppw-muted","Last final: "+
     heritage.lastFinalRatingStars.toFixed(2)+" ★ (verified match rating)"));
  }else item.append(el("p","ppw-muted","First champion still to be crowned."));
  if(view.canEdit&&!hasActive&&heritage.completedEditions>0)
   item.append(button("Plan another edition",()=>prepareEdition(heritage)));
  if(seriesIndex<3)history.append(item);else older.append(item);
 }
 if(older.children.length>1)history.append(older);
 if(view.heritageTruncated||(view.heritage??[]).length>12)history.append(el("p","ppw-muted",
  "Showing 12 tournament series from the recent history window."));
 if(!view.heritage?.length)history.append(el("p","ppw-muted",
  "Complete a tournament to begin your promotion's record book."));
 const archiveTitle=el("h2","ppw-tournament-archive-title","Recent Tournaments");
 root.append(archiveTitle);
 for(const t of [...view.tournaments].sort((a,b)=>Number(b.status==="ACTIVE")-Number(a.status==="ACTIVE"))){
  const block=t.format==="ROUND_ROBIN";
  const tags=t.format==="TAG_ELIMINATION";
  const crossover=t.format==="TWO_BLOCKS";
  const entrants=tags?" teams":" wrestlers";
  const card=el("article","ppw-tournament-card");
  if(t.tournamentId===selectedId)card.dataset.focusedTournament="true";
  card.append(el("span","ppw-eyebrow",
   t.status==="COMPLETE"?"TOURNAMENT COMPLETE":
    t.status==="CANCELLED"?"TOURNAMENT CANCELLED":"TOURNAMENT IN PROGRESS"),
   el("h2","",t.name),
   el("p","ppw-muted","Year "+(Math.floor(t.createdWeekIndex/52)+1)+
    " · "+t.entrantsCount+entrants+" · "+t.division+
    " · "+(t.championshipName?(block?"Title opportunity at ":"Prize: ")+t.championshipName:"Tournament honours")));
  if(t.detailsLoaded===false){
   const open=button("Load recorded fixtures",()=>{void mountTournamentDesk(root,port,onBack,t.tournamentId);});
   open.setAttribute("aria-label","Load recorded fixtures for "+t.name);
   card.append(open);
  }else{
   const progress=t.bouts.filter(b=>b.resolvedWeekIndex!=null||!!b.winnerPersonId||!!b.winnerTeamId).length;
   card.append(el("p","ppw-muted",progress+" / "+t.bouts.length+
    " certified tournament matches"));
   const meter=document.createElement("progress");
   meter.className="ppw-pulse-tournament-progress";meter.max=Math.max(1,t.bouts.length);meter.value=progress;
   meter.setAttribute("aria-label",t.name+" certified match progress");card.append(meter);
   const tables=t.crossover??(block&&t.standings?[t.standings]:[]);
   for(const [index,rows] of tables.entries()){
    const standing=el("div","ppw-tournament-standings");
    const name=crossover?"Block "+(index===0?"A":"B"):"Block standings";
    standing.append(el("h3","",name),el("p","ppw-muted",roundRobinRules));
    const table=document.createElement("table");
    table.setAttribute("aria-label",t.name+" "+(crossover?name+" ":"")+"standings");
    const head=table.createTHead().insertRow();
    for(const label of ["Entrant","W–D–L","Pts"]){
     const cell=el("th","",label);
     cell.setAttribute("scope","col");head.append(cell);
    }
    const body=table.createTBody();
    for(const row of rows){
     const line=body.insertRow();
     line.insertCell().textContent=row.name;
     line.insertCell().textContent=row.wins+"–"+row.draws+"–"+row.losses+
      (row.noContests?" · "+row.noContests+" NC":"");
     line.insertCell().textContent=String(row.points);
    }
    standing.append(table);card.append(standing);
   }
   const rounds=t.status==="ACTIVE"&&!block&&!crossover?card:
    el("details","ppw-tournament-archived-rounds");
   if(rounds!==card){
    rounds.append(el("summary","",(block?"View block fixtures":"View recorded bracket")+" ("+t.bouts.length+" matches)"));
    (rounds as HTMLDetailsElement).open=t.tournamentId===selectedId;
    card.append(rounds);
   }
   for(const bout of t.bouts){
    const round=bout.boutNo;
    const row=el("div","ppw-tournament-bout");
    row.append(el("small","",block?"ROUND "+bout.round:tournamentBoutLabel(t.entrantsCount,round,t.format).toUpperCase()),
     el("strong","",(bout.nameA??(t.entrantsCount===8&&round<7?
       "Awaiting quarterfinal winner":"Awaiting first finalist"))+" vs "+
      (bout.nameB??(t.entrantsCount===8&&round<7?
       "Awaiting quarterfinal winner":"Awaiting second finalist"))),
     el("span","",bout.winnerName?"Winner: "+bout.winnerName:
      bout.resolvedWeekIndex!=null?bout.noContest?"Medical no-contest":"Time-limit draw":
      bout.showId?"Booked — awaiting certified show":
      bout.personA&&bout.personB?
       block&&t.bouts.some(b=>b.round!==null&&bout.round!==null&&b.round<bout.round&&b.resolvedWeekIndex==null)?
        "Waiting for the earlier round":"Check availability in Booking":

      t.entrantsCount===8&&round<7?"Waiting for quarterfinal results":
      "Waiting for the semifinals"));
    rounds.append(row);
   }
  }
  if(t.editionYear!==undefined)card.append(el("p","ppw-muted","Annual edition · Year "+t.editionYear+
   (t.editionPrestige!=null?" · "+t.editionPrestige.toFixed(1)+" prestige":"")));
  if(t.winnerName){
   const finish=t.finalResolvedWeekIndex;
   card.append(el("p","ppw-tournament-winner",
    "🏆 "+t.winnerName+" wins "+t.name+
    (finish!==null?" · Year "+(Math.floor(finish/52)+1):"")));
   if(t.finalRatingStars!==null)card.append(el("p","ppw-muted",
    "Certified final rating: "+t.finalRatingStars.toFixed(2)+" ★"));
  }
  if(t.prizeChallenge&&port.planTitleChallenge){
   const prize=t.prizeChallenge;
   card.append(button(prize.titleOpportunityId?"Redeem title opportunity":"Book earned title match",
    ()=>port.planTitleChallenge!(prize)));
   if(prize.titleOpportunityId){
    const holder=view.roster.find(person=>person.personId===prize.challengerId);
    const opponents=holder?view.roster.filter(person=>person.division===holder.division&&
     ![prize.challengerId,prize.holderId].includes(person.personId)):[];
    if(opponents.length)card.append(createChoiceDialog("Defend title opportunity","",[
     {value:"",label:"Choose challenger"},...opponents.map(person=>({value:person.personId,label:person.name}))
    ],value=>{
     const challenger=opponents.find(person=>person.personId===value);
     if(challenger)port.planTitleChallenge!({...prize,holderId:prize.challengerId,holderName:prize.challengerName,
      challengerId:challenger.personId,challengerName:challenger.name,titleOpportunityDefence:true});
    }));
   }
  }else if(t.prizeUsed)card.append(el("p","ppw-muted","The winner’s title match has been used."));
  else if(t.opportunity?.expired)
   card.append(el("p","ppw-muted","The title opportunity expired."));
  else if((block||t.opportunity)&&t.status==="COMPLETE"&&t.championshipName)
   card.append(el("p","ppw-muted","The title opportunity is on record. The champion and challenger need eligible dates."));
  if(t.opportunity?.expiresWeek!=null&&!t.opportunity.expired&&!t.prizeUsed){
   const expiry=t.opportunity.expiresWeek;
   card.append(el("p","ppw-muted","Available through Year "+(Math.floor(expiry/52)+1)+" · Week "+(expiry%52+1)));
  }
  if(t.canReplaceEntrant&&t.seedOrder?.length&&view.canEdit&&port.replaceEntrant){
   const seeds=t.seedOrder;
   const roster=(tags?(view.tagTeams??[]).map(team=>({id:team.teamId,name:team.name,division:team.division})):
    view.roster.map(person=>({id:person.personId,name:person.name,division:person.division})))
    .filter(e=>e.division===t.division&&!seeds.includes(e.id));
   if(roster.length){
    const panel=document.createElement("details");
    panel.className="ppw-tournament-replacement";
    panel.append(el("summary","","Replace an entrant"));
    const fields=el("div","ppw-tournament-seeds");
    const status=el("p","ppw-muted","The replacement inherits the original seed.");
    status.setAttribute("role","status");
    let outgoingId="",incomingId="",busy=false;
    const submit=button("Confirm replacement",()=>{void(async()=>{
     if(busy||!incomingId||!outgoingId)return;
     busy=true;submit.disabled=true;
     try{
      const result=await port.replaceEntrant!({requestId:crypto.randomUUID(),expectedRevision:view.worldRevision,
       tournamentId:t.tournamentId,outgoingId,incomingId});
      if(result.status==="STALE")throw Error("The World changed. Reopen the tournament before replacing a seed.");
      await mountTournamentDesk(root,port,onBack);
     }catch(err){
      busy=false;submit.disabled=false;
      status.textContent=err instanceof Error?err.message:"Unable to replace entrant";
     }
    })();});
    const choices=seeds.map((id,index)=>({value:id,label:"Seed "+(index+1)+" · "+
     (t.bouts.find(b=>b.personA===id)?.nameA??t.bouts.find(b=>b.personB===id)?.nameB??id)}));
    const redraw=()=>{
     submit.disabled=busy||!outgoingId||!incomingId;
     fields.replaceChildren(
      createChoiceDialog("Outgoing entrant",outgoingId,choices,value=>{outgoingId=value;redraw();}),
      createChoiceDialog("Replacement",incomingId,roster.map(e=>({value:e.id,label:e.name})),
       value=>{incomingId=value;redraw();})
     );
    };
    redraw();panel.append(fields,submit,status);card.append(panel);
   }
  }
  if(t.status==="ACTIVE"&&view.canEdit){
   const cancel=button("Cancel tournament",()=>{void(async()=>{
    if(!await confirmAction("Certified results stay on record. First remove unfinished tournament matches from planned cards.",{
     title:"Cancel this tournament?",confirm:"Cancel tournament",destructive:true,
    }))return;
    cancel.disabled=true;
    try{
     await port.cancelTournament({requestId:crypto.randomUUID(),
      expectedRevision:view.worldRevision,tournamentId:t.tournamentId});
     await mountTournamentDesk(root,port,onBack);
    }catch(e){
     cancel.disabled=false;
     card.append(el("p","ppw-alert ppw-error",
      e instanceof Error?e.message:"Unable to cancel this tournament"));
    }
   })();});
   card.append(cancel);
  }
  root.append(card);
 }
 if(!view.tournaments.length)
  root.append(el("p","ppw-muted","No tournaments yet."));
 root.append(history);
 if(selectedId){
  const focused=root.querySelector<HTMLElement>("[data-focused-tournament]");
  if(focused){focused.tabIndex=-1;focused.focus({preventScroll:true});focused.scrollIntoView({block:"start"});}
 }
 if(!view.canEdit||view.tournaments.some(t=>t.status==="ACTIVE"))return;
 const form=el("section","ppw-tournament-create");
 form.append(el("h2","","Create a tournament"));
 const name=document.createElement("input");
 name.type="text";name.maxLength=64;name.placeholder="Tournament name";name.className="ppw-tournament-name";
 name.setAttribute("aria-label","Tournament name");
 const fields=el("div","ppw-tournament-seeds");
 const error=el("p","ppw-alert");
 error.setAttribute("role","status");
 let format:TournamentFormat="SINGLES_ELIMINATION";
 let division:"MEN"|"WOMEN"="MEN";
 let size:TournamentSize=4;
 let entrants:string[]=[];
 let prize="";
 let annual=false;
 const formatNames:Record<TournamentFormat,string>={
  SINGLES_ELIMINATION:"Singles elimination",TAG_ELIMINATION:"Tag-team elimination",ROUND_ROBIN:"Round robin",TWO_BLOCKS:"Two blocks and crossover finals"
 };
 const teams=()=>format==="TAG_ELIMINATION";
 const block=()=>format==="ROUND_ROBIN";
 const drawFields=(restore?:string)=>{
  const entrantKind=teams()?"team":"wrestler";
  const roster=teams()?(view.tagTeams??[]).map(t=>({id:t.teamId,name:t.name,division:t.division})):
   view.roster.map(p=>({id:p.personId,name:p.name,division:p.division}));
  const choices=roster.filter(p=>p.division===division);
  const sizes=block()?[4,6]:format==="TWO_BLOCKS"?[8]:[4,8,16];
  const interim=block()?[]:(view.interimTitles??[]).filter(t=>t.format===(teams()?"TAG":"SINGLES")&&
   (!t.division||t.division===division));
  const titles=(block()?(view.contenderTitles??[]):teams()?(view.vacantTagTitles??[]):view.vacantTitles)
   .filter(t=>!t.division||t.division===division);
  const opportunities=teams()?[]:(view.contenderTitles??[]).filter(t=>!t.division||t.division===division);
  fields.replaceChildren(
   createChoiceDialog("Schedule",annual?"ANNUAL":"ONE_OFF",
    [{value:"ONE_OFF",label:"One-off tournament"},{value:"ANNUAL",label:"Annual edition"}],
    value=>{annual=value==="ANNUAL";drawFields("Schedule");}),
   createChoiceDialog("Competition format",format,Object.entries(formatNames).map(([value,label])=>({value,label})),
    value=>{format=value as TournamentFormat;size=format==="TWO_BLOCKS"?8:4;entrants=[];prize="";drawFields("Competition format");}),
   createChoiceDialog("Tournament division",division,[{value:"MEN",label:"Men’s division"},{value:"WOMEN",label:"Women’s division"}],
    value=>{division=value as "MEN"|"WOMEN";entrants=[];prize="";drawFields("Tournament division");}),
   createChoiceDialog("Draw size",String(size),sizes.map(value=>({value:String(value),
    label:value+" "+entrantKind+"s"})),value=>{size=Number(value) as TournamentSize;
    entrants.length=Math.min(entrants.length,size);drawFields("Draw size");}),
   ...Array.from({length:size},(_,i)=>{
    const label="Seed "+(i+1);
    return createChoiceDialog(label,entrants[i]??"",
     [{value:"",label:"Choose "+entrantKind},...choices.map(c=>({value:c.id,label:c.name,
      disabled:entrants.some((id,j)=>i!==j&&id===c.id)}))],
     value=>{entrants[i]=value;drawFields(label);});
   }),
   createChoiceDialog(block()?"Contender prize":"Vacant championship prize",prize,[
    {value:"",label:"Tournament honours"},
    ...titles.map(t=>({value:t.championshipId,label:t.name})),
    ...interim.map(t=>({value:JSON.stringify([t.championshipId]),label:"Interim "+t.name})),
    ...opportunities.map(t=>({value:JSON.stringify(["OPPORTUNITY",t.championshipId]),
     label:"Title opportunity · "+t.name}))
   ],value=>{prize=value;drawFields(block()?"Contender prize":"Vacant championship prize");}),
   el("p","ppw-muted",block()?roundRobinRules:format==="TWO_BLOCKS"?
    "Seeds 1–4 form Block A and seeds 5–8 form Block B. The top two in each block cross over in the semifinals.":
    "Both bouts feeding a round must be certified before that round opens."),
   el("p","ppw-muted","Replace an entrant before any fixture is booked. Clear reservations first if needed. Once a result is certified, the field is fixed and injured entrants must wait for clearance.")
  );
  if(restore)fields.querySelector<HTMLElement>('[data-choice-label="'+restore+'"] button')?.focus();
 };
 drawFields();
 prepareEdition=(heritage)=>{
  name.value=heritage.name;division=heritage.division;annual=true;
  format=heritage.format??"SINGLES_ELIMINATION";size=heritage.latestEntrantsCount;
  const returning=heritage.latestChampion&&(teams()?
   (view.tagTeams??[]).some(t=>t.teamId===heritage.latestChampion!.personId&&t.division===division):
   view.roster.some(p=>p.personId===heritage.latestChampion!.personId&&p.division===division));
  entrants=returning?[heritage.latestChampion!.personId]:[];
  prize="";
  drawFields();
  error.textContent=returning?"Returning winner selected as Seed 1.":"Choose the entrants for the new draw.";
  name.focus({preventScroll:true});
  form.scrollIntoView({block:"start"});
 };
 const submit=button("Create tournament",()=>{void(async()=>{
  const seeds=Array.from({length:size},(_,i)=>entrants[i]??"");
  if(name.value.trim().length<3||new Set(seeds).size!==size||seeds.some(id=>!id)){
   error.textContent="Enter a name and choose "+size+" distinct signed "+(teams()?"teams.":"wrestlers.");return;
  }
  submit.disabled=true;error.textContent="";
  try{
   const isInterim=(view.interimTitles??[]).find(t=>JSON.stringify([t.championshipId])===prize);
   const opportunity=(view.contenderTitles??[]).find(t=>JSON.stringify(["OPPORTUNITY",t.championshipId])===prize);
   const result=await port.createTournament({requestId:crypto.randomUUID(),
    expectedRevision:view.worldRevision,name:name.value.trim(),division,format,entrants:seeds,
    championshipId:(opportunity?.championshipId??isInterim?.championshipId??prize)||null,
    ...(isInterim?{interimPrize:true as const}:{}),...(opportunity?{contractPrize:true as const}:{}),
    ...(annual?{annual:true as const}:{})});
   if(result.status==="STALE")throw Error("The World changed. Reopen the competition to review the current field.");
   await mountTournamentDesk(root,port,onBack);
  }catch(e){
   error.textContent=e instanceof Error?e.message:"Unable to create tournament";
   submit.disabled=false;
  }
 })();});
 form.append(name,fields,submit,error);
 root.append(form);
}
