const el=(tag:string,cls="",label="")=>{const n=document.createElement(tag);n.className=cls;n.textContent=label;return n;};
// Exact vector artwork from the approved V22 design, no runtime image generation.
const art={
 records:'<path d="M35 20Q65 12 90 29V130Q65 113 35 120Z M90 29Q115 12 145 20V120Q115 113 90 130Z" fill="#16283a" stroke="#9cb8d1" stroke-width="3"/><path d="M48 43L77 46M48 60L77 63M48 77L77 80M103 46L132 43M103 63L132 60M103 80L132 77" stroke="#d7c394" stroke-width="3"/>',
 hall:'<path d="M20 139H160M35 131H145M45 123V43H135V123M36 43L90 9 144 43Z" fill="#392c20" stroke="#e3c78a" stroke-width="2"/><path d="M52 52H65V117H52Z M115 52H128V117H115Z M76 52H104V117H76Z" fill="#9b7943"/><path d="M90 20L94 28 103 29 96 35 98 43 90 39 82 43 84 35 77 29 86 28Z" fill="#ffe6ac"/>',
 awards:'<path d="M90 13L98 55 138 37 116 75 150 90 108 99 90 142 72 99 30 90 64 75 42 37 82 55Z" fill="url(#hiGold)" stroke="#ffe5a3" stroke-width="2"/><path d="M90 37L96 72 122 90 96 97 90 121 84 97 58 90 84 72Z" fill="#272036"/>',
 moments:'<path d="M15 30H165V119H15Z" fill="#1e2a36" stroke="#91b9d1" stroke-width="3"/><path d="M23 40H157V109H23Z" fill="#0b1420" stroke="#687f96"/><path d="M72 54L114 76 72 98Z" fill="#edc77d"/><path d="M15 45H165M15 104H165" stroke="#718aa4" stroke-dasharray="7 7" stroke-width="4"/>',
 wallet:'<circle cx="90" cy="75" r="54" fill="url(#hiGold)" stroke="#f7df9e" stroke-width="3"/><circle cx="90" cy="75" r="42" fill="#35291c" stroke="#c5a96a" stroke-width="2"/><text x="90" y="85" text-anchor="middle" font-family="system-ui,sans-serif" font-size="32" font-weight="900" fill="#ffe2a0">KP</text>',
 achievements:'<path d="M50 18H130V55Q130 83 100 95V111H122V128H58V111H80V95Q50 83 50 55Z" fill="url(#hiGold)" stroke="#f7df9e" stroke-width="2"/><path d="M50 27H25V49Q25 72 57 73M130 27H155V49Q155 72 123 73" fill="none" stroke="#dbb56d" stroke-width="8"/><path d="M90 37L95 48 108 49 98 57 101 70 90 64 79 70 82 57 72 49 85 48Z" fill="#382c20"/>'
};
const info={wallet:["KAYFABE POINTS / ACCOUNT","Your Wallet","Creativity, not competitive advantage."],records:["THE OFFICIAL RECORD","Record Book","Every match leaves a mark."],hall:["THE IMMORTAL HONOUR","Hall of Fame","For careers that outlast the final bell."],awards:["PPW / YEAR-END HONOURS","Annual Awards","The year in wrestling, recognised."],moments:["THE WORLD / HISTORIC HIGHLIGHTS","World Moments","The nights that changed everything."],achievements:["THE PROMOTER LEGACY","TROPHY ROOM","Earned in the ring. Never bought."]};
export function historyHero(kind:keyof typeof art,compact=false){
 const hero=el("section","hi-hero hi-"+kind);
 const graphic=document.createElementNS("http://www.w3.org/2000/svg","svg");
 graphic.setAttribute("viewBox","0 0 180 150");graphic.setAttribute("aria-hidden","true");
 graphic.innerHTML='<defs><linearGradient id="hiGold" x2="1" y2="1"><stop stop-color="#fff1bc"/><stop offset=".44" stop-color="#ba8844"/><stop offset="1" stop-color="#f0cc7e"/></linearGradient></defs>'+art[kind];
 const copy=el("div");const [eyebrow,title,desc]=info[kind]!;
 if(compact){
  hero.classList.add("hi-archive-hero");
  copy.append(el("small","","Almanac"),el("h1","",title));
  hero.append(graphic,copy);
  return hero;
 }
 const h=el("h1");const words=title.split(" ");const split=kind==="hall"?2:1;h.append(document.createTextNode(words.slice(0,split).join(" ")),document.createElement("br"),document.createTextNode(words.slice(split).join(" ")));h.setAttribute("aria-label",title);h.style.textTransform="uppercase";
 copy.append(el("small","",eyebrow),h,el("p","",desc));
 hero.append(graphic,copy,el("span","hi-fixture",kind==="wallet"?"ACCOUNT-OWNED REWARDS":"CERTIFIED WORLD ARCHIVE"));return hero;
}
export function historyBar(back:()=>void,balance?:number,legacy=false,action?:HTMLButtonElement){
 const bar=el("div","hi-subbar");const b=el("button","hi-back","‹") as HTMLButtonElement;b.type="button";b.setAttribute("aria-label","Back");b.onclick=back;
 const link=el("a","hi-kp",typeof balance==="number"?balance.toLocaleString("en-GB")+" KP":"KP Wallet") as HTMLAnchorElement;link.href="#/wallet";
 if(action)action.classList.add("hi-history-action");
 bar.append(b,action??el("span","",legacy?"PPW / LEGACY & REWARDS":"PPW / HISTORY & REWARDS"));
 // The rewards rail already contains the Wallet; show the balance without a second link.
 if(legacy||location.hash==="#/wallet"){const amount=el("span","hi-kp",typeof balance==="number"?balance.toLocaleString("en-GB")+" KP":"");bar.append(amount);}else bar.append(link);
 return bar;
}
export function historyTabs(current:string,rewards=false,openWallet?:()=>void){
 const nav=el("nav","hi-tabs hi-destination-tabs");nav.setAttribute("aria-label",rewards?"Legacy and rewards":"World history");
 const items=rewards?[["wallet","KP Wallet"],["achievements","Trophy Room"],["kayfabe","Presentation Studio"],["legends","Legends Vault"],["collection","My Collection"]]:[["records","Record Book"],["hall-of-fame","Hall of Fame"],["annual-awards","Annual Awards"],["world-moments","World Moments"]];
 for(const [i,[route,label]] of items.entries()){
  if(rewards&&i===0&&openWallet){const b=el("button","hi-chip",label) as HTMLButtonElement;b.type="button";b.setAttribute("aria-label","★ KP Wallet");b.onclick=openWallet;nav.append(b);continue;}
  const a=el("a","hi-chip",label) as HTMLAnchorElement;a.href=route==="legends"?"#/industry/legends":"#/"+route;if(route===current)a.setAttribute("aria-current","page");nav.append(a);
 }return nav;
}
export function historySection(title:string,note:string){const section=el("div","hi-section");section.append(el("h2","",title),el("small","",note));return section;}
