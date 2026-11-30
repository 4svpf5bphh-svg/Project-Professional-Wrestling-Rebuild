/** Shared V21 heritage and V18 collection navigation. No API calls. */
const el=(tag:string,cls:string,text="")=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;};
function nav(label:string,active:string,items:readonly (readonly [string,string])[]){
 const root=el("nav","ppw-v22-world-links");root.setAttribute("aria-label",label);
 for(const [route,name] of items){const a=el("a","",name) as HTMLAnchorElement;a.href="#/"+route;if(route===active)a.setAttribute("aria-current","page");root.append(a);}return root;
}
export const v22HeritageNav=(active:string)=>nav("World heritage",active,[["records","Record Book"],["hall-of-fame","Hall of Fame"],["annual-awards","Annual Awards"],["world-moments","World Moments"]]);
export const v22RewardsNav=(active:string)=>nav("Legacy and rewards",active,[["kayfabe","Wallet"],["achievements","Trophy Room"],["legends","Legends Vault"],["collection","Collection"]]);
export function v22Emblem(kind:"book"|"hall"|"award"|"film"|"trophy"|"wallet"){
 const root=el("span","ppw-v22-heritage-emblem");root.setAttribute("aria-hidden","true");root.dataset.kind=kind;
 const shapes={book:'<path d="M60 23Q35 10 7 18v72q29-8 53 7 24-15 53-7V18q-28-8-53 5v74M18 34l30 4m-30 14 30 4m-30 14 30 4m24-36 30-4m-30 22 30-4m-30 22 30-4"/>',hall:'<path d="M6 36 60 6l54 30H6zM11 98h98M16 91h88M22 42v45m13-45v45m15-45v45m20-45v45m15-45v45m13-45v45"/><path d="m60 16 3 7 8 1-6 5 2 7-7-4-7 4 2-7-6-5 8-1z" fill="currentColor"/>',award:'<path d="m60 6 13 32 35 3-27 23 8 34-29-18-29 18 8-34L12 41l35-3z" fill="currentColor" fill-opacity=".18"/><path d="m60 26 8 22 23 2-18 15 6 22-19-12-19 12 6-22-18-15 23-2z" fill="currentColor"/>',film:'<rect x="8" y="19" width="104" height="76" rx="5"/><path stroke-dasharray="5 5" d="M14 27h92M14 87h92"/><path d="m45 40 35 17-35 20z" fill="currentColor"/>',trophy:'<path d="M32 13h56v35q0 24-28 30Q32 72 32 48zM32 19H8v20q0 22 30 22m50-42h24v20q0 22-30 22M60 78v17m-25 8h50v-8H35z" fill="currentColor" fill-opacity=".22"/><path d="m60 24 6 13 15 2-11 10 3 15-13-7-13 7 3-15-11-10 15-2z" fill="currentColor"/>',wallet:'<circle cx="60" cy="57" r="45"/><circle cx="60" cy="57" r="35" fill="currentColor" fill-opacity=".15"/><text x="60" y="67" text-anchor="middle" stroke="none" fill="currentColor" font-size="28" font-weight="900">KP</text>'};
 root.innerHTML='<svg viewBox="0 0 120 114" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round">'+shapes[kind]+'</svg>';return root;
}
