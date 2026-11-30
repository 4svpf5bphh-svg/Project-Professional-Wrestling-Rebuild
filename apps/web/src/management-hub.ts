import type {HostSection} from "../../../src/web/host-navigation.js";
type Destination=readonly [HostSection,string,string];
type Department={id:string;name:string;description:string;accent:string;glow:string;icon:string;destinations:readonly Destination[]};
const departments:readonly Department[]=[
 {id:"production",name:"Show production",description:"Creative & live events",accent:"#6ad8f0",glow:"#214861",icon:"clapper",destinations:[
 ["planner","Show Planner","Production board and exact event setup"],["results","Tape Library","Certified reports and highlights"],["calendar","Calendar","Weekly TV and PPV schedule"],["programmes","Programmes","Storylines and upcoming chapters"],["showtime","Showtime","World readiness and certification"]]},
 {id:"backstage",name:"Backstage",description:"People & staff",accent:"#c2a6f7",glow:"#40345e",icon:"headset",destinations:[["backstage","Backstage","Conversations and commitments"],["staff","Staff Office","Your management team"]]},
 {id:"talent",name:"Talent & titles",description:"Roster & championships",accent:"#f6d17e",glow:"#4b3c29",icon:"belt",destinations:[["roster","My Roster","Signed talent and career development"],["contracts","Contract Desk","Agreements, renewals and offers"],["market","Talent Market","Discover and recruit talent"],["championships","My Champions","Belts and title lineage"],["teams","Tag Teams","Tag partnerships"],["stables","Stables","Factions and alliances"],["connections","Connections","Working relationships"],["tournaments","Tournaments","Brackets and winners"]]},
 {id:"business",name:"Business",description:"Money & growth",accent:"#83e4bc",glow:"#214b46",icon:"chart",destinations:[["business","Company","Company overview and position"],["finances","Finances","Cash, commitments and outlook"],["commercials","Broadcasters & Sponsors","TV networks and sponsorship"],["ratings-war","Ratings War","Compare certified TV ratings"],["business-standing","Standing","Promotion status and growth"],["business-activity","Activity","Recent income and expenditure"],["business-events","Event Accounts","Settled show accounts"],["business-territories","Territories","Markets and local reach"]]},
 {id:"industry",name:"The industry",description:"News & competition",accent:"#7ebcf7",glow:"#24456b",icon:"globe",destinations:[["industry","Wrestling World","Industry overview"],["news","PPW Wire & Hot Tag","Official News, Dirt Sheets and Hot Tag"],["promotions","Promotions","Explore rival companies"],["broadcasts","Recent Broadcasts","Completed shows"],["records","Record Book","Verified wrestling records"],["hall-of-fame","Hall of Fame","Retired wrestling greats"],["annual-awards","Annual Awards","End-of-year honours"],["world-moments","World Moments","Historic highlights"]]},
 {id:"collection",name:"Legacy & rewards",description:"Prestige & collections",accent:"#f2b48a",glow:"#513a34",icon:"trophy",destinations:[["kayfabe","Kayfabe Points & Cosmetics","Wallet, rewards and cosmetics"],["legends","Legends Vault","Unlock wrestling legends"],["collection","My Collection","Your permanent album"],["achievements","Trophy Room","Promoter prestige and milestones"]]}
];
const art:Record<string,string>={
 production:'<path class="soft" d="M8 64 86 20M2 48 68 8M30 82 98 41"/><path class="fill" d="m19 37 40-19 29 5-40 22zM19 37l29 8v29l-29-9zM48 45l40-22v30L48 74z"/><path class="line" d="m19 37 29 8 40-22M19 51l29 9 40-21M30 31l12 7m11-17 12 7m-9 27v13"/>',
 backstage:'<circle class="soft" cx="57" cy="43" r="34"/><path class="line" d="M24 46v-8a33 33 0 0 1 66 0v8M24 43h10v25H24q-7-1-7-7V50q0-7 7-7Zm56 0h10q7 0 7 7v11q0 7-7 7H80zM86 69q-4 12-21 11H55"/><path class="fill" d="M34 21h11v4H34zM54 77h12v6H54z"/>',
 talent:'<path class="soft" d="M9 18h88M9 70h88M17 10v68m72-68v68"/><path class="fill" d="M9 32h23v24H9zM75 32h23v24H75zM32 26l21-10 22 10v35L53 73 32 61z"/><path class="line" d="M9 32h23m43 0h23v24H75M9 32v24h23M32 26l21-10 22 10v35L53 73 32 61zM53 29l4 10 11 1-8 7 2 11-9-6-9 6 2-11-8-7 11-1z"/>',
 business:'<path class="soft" d="M13 17h79M13 32h79M13 47h79M13 62h79M13 77h79"/><path class="fill" d="M20 64h14v13H20zM42 49h14v28H42zM64 33h14v44H64z"/><path class="line" d="M12 10v67h86M22 50 41 35 54 42 80 17m-10 0h10v10"/><circle class="fill" cx="80" cy="17" r="8"/>',
 industry:'<circle class="fill" cx="61" cy="43" r="33"/><circle class="line" cx="61" cy="43" r="33"/><ellipse class="line" cx="61" cy="43" rx="15" ry="33"/><path class="line" d="M28 43h66M34 26h54M34 60h54"/><path class="soft" d="M8 63 98 9M14 79 104 25"/><circle cx="34" cy="26" r="4" fill="currentColor"/><circle cx="76" cy="60" r="4" fill="currentColor"/>',
 collection:'<path class="soft" d="m13 19 29-10 30 20-29 10zM13 19v52l30 11V39m29-10v53H43"/><path class="fill" d="m36 23 46-11 15 58-47 12z"/><path class="line" d="m36 23 46-11 15 58-47 12zM49 32l25-6 8 31-25 6zM61 38l4 6 8-1-5 6 3 7-7-3-6 4v-8l-6-4 8-1zM58 70l22-5"/>'
};
const icons:Record<string,string>={
 clapper:'M3 10h18v11H3zM3 10 2 6l17-4 1 4-17 4M6 5l4 3m3-5 4 3M3 15h18',
 headset:'M3 13v-2a9 9 0 0 1 18 0v2M3 13h4v7H3zm14 0h4v7h-4zm4 7q-2 3-7 3',
 belt:'M2 8h5v8H2zm15 0h5v8h-5zM7 7l5-3 5 3v10l-5 3-5-3zm5 1 1 3 3 1-3 1-1 3-1-3-3-1 3-1z',
 chart:'M3 3v18h18M6 16l5-6 4 3 6-8m-5 0h5v5',
 globe:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM2 12h20M12 2c-7 6-7 14 0 20 7-6 7-14 0-20',
 trophy:'M7 3h10v7a5 5 0 0 1-10 0zm0 3H3v3q0 4 5 4m9-7h4v3q0 4-5 4M12 15v6m-5 0h10',
 chat:'M3 3h18v14H9l-6 4zm4 5h10M7 12h7',
 tv:'M3 6h18v13H3zM8 2l4 4 4-4m-7 21h6',
 coin:'M3 5c0-5 18-5 18 0s-18 5-18 0zm0 0v6c0 5 18 5 18 0V5M3 11v6c0 5 18 5 18 0v-6',
 search:'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm5 12 6 6',
 chev:'M9 5l7 7-7 7',
 settings:'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm-2-6h4l1 4 4 1 3 4-3 3-1 4-4 1-2 3-3-3-4-1-1-4-3-3 3-4 4-1z'
};
const el=(tag:string,cls="",text="")=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;};
function icon(name:string){const n=document.createElementNS("http://www.w3.org/2000/svg","svg");n.setAttribute("class","ppw-v22-icon");n.setAttribute("viewBox","0 0 24 24");n.setAttribute("aria-hidden","true");const p=document.createElementNS(n.namespaceURI!,"path");p.setAttribute("d",icons[name]??icons.chev!);n.append(p);return n;}
function tileArt(id:string){const n=document.createElementNS("http://www.w3.org/2000/svg","svg");n.setAttribute("class","ppw-v22-art");n.setAttribute("viewBox","0 0 108 90");n.setAttribute("aria-hidden","true");n.innerHTML=art[id]??"";return n;}
function button(cls:string,action:()=>void){const n=el("button",cls) as HTMLButtonElement;n.type="button";n.onclick=action;return n;}
export interface HubOptions{
 section:HostSection;promotionName:string;unread:number;operator:boolean;showtime:boolean;
 close():void;link(label:string,section:HostSection,cls:string):HTMLAnchorElement;
 openLatest():void;
}
/** V22 management hub: approved layout and artwork, authoritative host links.
 * All browsing and search operate on a fixed route catalogue, never on Neon. */
export function createManagementHub(options:HubOptions){
 const root=el("section","ppw-nav-drawer ppw-v22-hub");root.setAttribute("role","dialog");root.setAttribute("aria-modal","true");root.setAttribute("aria-label","More");
 const groups=departments.map(d=>({...d,destinations:d.destinations.filter(v=>v[0]!=="showtime"||options.showtime)}));
 const admin:Destination=["admin","Administration","Authorised World operator only"];
 const entries=groups.flatMap(d=>d.destinations.map(destination=>({destination,department:d})));
 const heading=(subtitle:string,back:()=>void,department=false)=>{
  const row=el("header","ppw-v22-hub-top"),copy=el("div");
  copy.append(el("div","ppw-v22-eyebrow","PROMOTER’S OFFICE / "+options.promotionName),el("h2","","Management hub"),el("p","",subtitle));
  const close=button("ppw-nav-drawer-close ppw-v22-hub-back",back);
  close.setAttribute("aria-label",department?"Back to management hub":"Close menu");close.append(icon("chev"));row.append(copy,close);return row;
 };
 const label=(title:string,description:string)=>{const n=el("div","ppw-v22-hub-label");n.append(el("h3","",title),el("small","",description));return n;};
 const destinationRow=(destination:Destination,department:Department|undefined,search=false)=>{
  const [id,title,description]=destination;const link=options.link(title,id,"ppw-v22-destination");
  link.textContent="";link.setAttribute("aria-label",title);
  if(id===options.section)link.setAttribute("aria-current","page");
  const mark=el("span","ppw-v22-route-icon");mark.append(icon(department?.icon??"settings"));
  const copy=el("span","ppw-v22-route-copy");copy.append(el("strong","",title),el("small","",search?department?.name??"Administration":description));
  link.append(mark,copy,icon("chev"));return link;
 };
 const color=(node:HTMLElement,d:Department)=>{node.style.setProperty("--accent",d.accent);node.style.setProperty("--glow",d.glow);};
 const focusFirst=()=>{if(root.parentElement)root.parentElement.scrollTop=0;root.querySelector<HTMLElement>(".ppw-v22-hub-back")?.focus({preventScroll:true});};
 function showDepartment(d:Department){
  const banner=el("div","ppw-v22-department-header");color(banner,d);
  banner.append(tileArt(d.id),el("span","ppw-v22-eyebrow",d.destinations.length+" destinations"),el("h3","",d.name),el("p","",d.description));
  const list=el("div","ppw-v22-destination-list");list.append(...d.destinations.map(x=>destinationRow(x,d)));
  root.replaceChildren(heading("Choose a workspace",()=>showHub(true),true),banner,list);focusFirst();
 }
 function showHub(focus=false){
  const field=el("div","ppw-v22-search");field.append(icon("search"));
  const input=document.createElement("input");input.type="search";input.placeholder="Find a department or tool";input.setAttribute("aria-label","Search management destinations");input.autocomplete="off";field.append(input);
  const clear=button("ppw-v22-clear",()=>{input.value="";applySearch();input.focus();});clear.textContent="×";clear.setAttribute("aria-label","Clear search");clear.hidden=true;field.append(clear);
  const defaults=el("div","ppw-v22-hub-default");
  const quick=el("div","ppw-v22-quick-grid");
  const backstage=options.link("Backstage","backstage","ppw-v22-quick-link");
  backstage.textContent="";backstage.setAttribute("aria-label","Backstage");backstage.append(icon("chat"),el("strong","","Backstage"));
  if(options.unread>0){const dot=el("i","ppw-v22-alert-dot");dot.setAttribute("aria-hidden","true");backstage.append(dot);}
  const last=button("ppw-v22-quick-link",options.openLatest);last.append(icon("tv"),el("strong","","Last show"));
  const finance=options.link("Finances","finances","ppw-v22-quick-link");finance.textContent="";finance.setAttribute("aria-label","Finances");finance.append(icon("coin"),el("strong","","Finances"));
  quick.append(backstage,last,finance);
  const grid=el("div","ppw-v22-hub-grid");
  for(const d of groups){
   const b=button("ppw-v22-hub-tile",()=>showDepartment(d));color(b,d);b.dataset.department=d.id;b.setAttribute("aria-label",d.name+", "+d.destinations.length+" destinations");
   const mark=el("span","ppw-v22-tile-icon");mark.append(icon(d.icon));
   const arrow=el("span","ppw-v22-tile-arrow");arrow.append(icon("chev"));
   b.append(tileArt(d.id),mark,el("strong","",d.name),el("small","",d.description),arrow);grid.append(b);
  }
  defaults.append(label("Quick access","Weekly essentials"),quick,label("Departments","6 areas"),grid);
  if(options.operator){const link=destinationRow(admin,undefined);link.classList.add("ppw-v22-admin-row");defaults.append(link);}
  const matches=el("div","ppw-v22-hub-matches");matches.hidden=true;
  function applySearch(){
   const q=input.value.trim().toLowerCase();defaults.hidden=!!q;matches.hidden=!q;clear.hidden=!q;
   if(!q){matches.replaceChildren();return;}
   const found=entries.filter(e=>[e.destination[1],e.destination[2],e.department.name].join(" ").toLowerCase().includes(q));
   const links=found.map(e=>destinationRow(e.destination,e.department,true));
   if(options.operator&&admin.join(" ").toLowerCase().includes(q))links.push(destinationRow(admin,undefined,true));
   const summary=label("Search results",links.length+" destinations");summary.setAttribute("aria-live","polite");
   const list=el("div","ppw-v22-destination-list");list.append(...links);
   if(!links.length)list.append(el("p","ppw-v22-search-empty","No matching destinations. Try a different term."));
   matches.replaceChildren(summary,list);
  }
  input.addEventListener("input",applySearch);
  root.replaceChildren(heading("Every department. One promotion.",options.close),field,defaults,matches);
  if(focus)focusFirst();
 }
 showHub();return root;
}
