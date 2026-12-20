/** Private owner review surface. Uses the integration's real renderers with
 * the approved laboratory's synthetic receipt. No API transport is mounted. */
import "../../../apps/web/src/workspace-styles.js";
import "../../../apps/web/screen.css";
import "../../../apps/web/polish.css";
import "../../../apps/web/arena.css";
import "../../../apps/web/broadcast-art.css";
import "../../../apps/web/presentation-recovery.css";
import "../../../apps/web/graphic-collections.css";
import "../../../apps/web/type-led.css";
import "../../../apps/web/ringside-editorial.css";
import "../../../apps/web/ppw-brand.css";
import "../../../apps/web/premium-controls.css";
import "../../../apps/web/arena-pulse-cinematic.css";
import "../../../apps/web/arena-pulse-shell.css";
import "../../../apps/web/arena-pulse-production.css";
import "../../../apps/web/arena-pulse-broadcast.css";
import "../../../apps/web/arena-pulse-management.css";
import "../../../apps/web/arena-pulse-world.css";
import "../../../apps/web/arena-pulse-talent-v22.css";
import "../../../apps/web/arena-pulse-management-v22.css";
import {mountShowResults} from "../../../src/ui/show-results.js";
import {openMotionAnnouncement} from "../../../src/ui/motion-announcement-dialog.js";
import {createWrestlerPortrait} from "../../../src/ui/wrestler-portrait.js";
import {historyHero} from "../../../src/ui/history-v22.js";
import {BROADCAST_PACKAGES} from "../../../src/domain/broadcast-packages.js";
import {EVENT_POSTER_SKINS} from "../../../src/domain/event-poster-skins.js";
import {closeCinematic,cinematicPreferences} from "../../../src/ui/cinematic-player.js";
import {readRingsideProgress,writeRingsideProgress} from "../../../src/ui/ringside-progress.js";
import type {CompletedShowView} from "../../../src/db/show-results-view.js";
import type {MotionAnnouncement} from "../../../src/ui/motion-announcements.js";
import fixture from "./ignition.json" with {type:"json"};
import "./preview.css";

const base=fixture as unknown as CompletedShowView;
const scope={worldId:"mpr13-owner-preview",playerId:"fixture-owner"};
const root=document.querySelector<HTMLElement>("#fixture-report")!;
const selector=document.querySelector<HTMLSelectElement>("#presentation")!;
const variants:readonly {label:string;style:Partial<CompletedShowView>}[]=[
 {label:"Arena Pulse · standard TV",style:{}},
 ...BROADCAST_PACKAGES.map(({label,style})=>({label,style:{broadcastPackage:style}})),
 {label:"Premium Live · standard PPV",style:{bookingClass:"PREMIUM"}},
 ...EVENT_POSTER_SKINS.map(({label,style})=>({label,style:{bookingClass:"PREMIUM" as const,eventPosterStyle:style}})),
 ...(["fit","crop"] as const).map(fit=>({label:"Custom PPV poster · "+fit,style:{
  bookingClass:"PREMIUM" as const,eventPosterStyle:"VEGAS_LIGHTS",
  customPoster:{id:"ignition-review-poster",promotionId:"preview",fit},
 }})),
 {label:"Territory TV",style:{resultsSkin:"TERRITORY_TV"}},
 {label:"Fight Night",style:{resultsSkin:"FIGHT_NIGHT"}},
 {label:"Underground Zine",style:{resultsSkin:"UNDERGROUND_ZINE"}},
 {label:"Retro Booker ’02",style:{resultsSkin:"RETRO_BOOKER_02"}},
];
variants.forEach(({label},index)=>selector.add(new Option(label,String(index))));
const settings=document.createElement("details");
const settingsLabel=document.createElement("summary");
settingsLabel.textContent="Opening film settings";
const preferences=cinematicPreferences(scope);
settings.append(settingsLabel,...Array.from(preferences.querySelectorAll("label")).slice(-2));
document.querySelector(".preview-controls")!.append(settings);
function rerender(replay=false){
 closeCinematic();
 const variant=variants[selector.selectedIndex]!;
 const isPpv=variant.style.bookingClass==="PREMIUM";
 const show:CompletedShowView={...base,...variant.style,showId:"ignition-fixture-"+selector.value,
  audience:isPpv?{format:"PPV",householdRating:null,estimatedViewers:null,ppvBuys:24_300}:base.audience};
 if(replay){
  const prior=readRingsideProgress(scope,show.showId);
  writeRingsideProgress(scope,show.showId,{revealed:0,full:false,introHandled:prior.introHandled});
 }
 void mountShowResults(root,{cinematicScope:scope,load:async()=>show,
  posterSource:()=>"/branding/arena-pulse/weekly-match.webp",
  commentary:async()=>({status:"unavailable"}),
  rightHand:async()=>({character:"BRICK",editorialOptIn:false,weekIndex:11,items:[],
   secondOpinion:{character:"SYBLE",category:"BOOK",title:"Build the next main event",
    copy:"I’d start with the next main event and give the audience a reason to come back."}}),
 });
}
selector.onchange=()=>rerender();
document.querySelector<HTMLButtonElement>("#replay")!.onclick=()=>rerender(true);
rerender();

const wire=()=>{
 const art=document.createElement("img");art.src="/branding/arena-pulse/wire.webp";art.alt="PPW Wire";return art;
};
const examples:MotionAnnouncement[]=[
 {id:"example-signing",label:"Contract signed",title:"Francesco Akira",description:"PPW\nLimited dates · 13 weeks\n6 dates · $2,000 per appearance",
  artwork:()=>createWrestlerPortrait("Francesco Akira",220,"person-0226")},
 {id:"example-trophy",label:"Trophy earned",title:"First Bell",description:"Finish your first certified show. Recorded: 1 show.",
  artwork:()=>historyHero("achievements").querySelector("svg")},
 {id:"example-wire",label:"Breaking news",title:"Oba Femi wins the PPW World Championship",
  description:"Femi pinned Ivar in the main event of Ignition at Grand Hall.",artwork:wire},
 {id:"example-challenge",label:"Promoter challenge",title:"Crown Wrestling",
  description:"An invitation to compare average crowd response over four qualifying weeks.",artwork:wire},
 {id:"example-milestone",label:"Promotion milestone",title:"PPW",description:"Independent → Rising",artwork:wire},
];
const menu=document.querySelector<HTMLElement>("#motion-examples")!;
for(const event of examples){
 const button=document.createElement("button");
 button.type="button";button.textContent=event.label;
 button.onclick=()=>openMotionAnnouncement(menu,button,event);
 menu.append(button);
}
document.querySelector<HTMLButtonElement>("#preview-motion")!.onclick=()=>{menu.hidden=!menu.hidden;};
