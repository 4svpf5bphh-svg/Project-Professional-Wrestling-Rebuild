const el=(tag:string,cls:string,text="")=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;};
type Desk="teams"|"stables"|"connections"|"tournaments";
export function talentWorkspaceFrame(active:Desk,heading:HTMLElement,localTabs?:HTMLElement){
 heading.classList.add("ppw-v22-talent-workspace-head");
 const art=el("span","ppw-v22-talent-workspace-emblem",active==="teams"?"♧":active==="stables"?"♜":active==="connections"?"∞":"♛");art.setAttribute("aria-hidden","true");heading.append(art);
 const nav=localTabs??el("nav","ppw-team-workspace-tabs");
 nav.classList.add("ppw-v22-talent-workspaces");nav.setAttribute("aria-label","Talent workspaces");
 for(const [id,label] of [["teams","Teams"],["stables","Stables"],["connections","Connections"],["tournaments","Tournaments"]] as const){
  if(id==="teams"&&localTabs)continue;
  const link=el("a","ppw-v22-workspace-link",label) as HTMLAnchorElement;link.href="#/"+id;if(id===active)link.setAttribute("aria-current","page");nav.append(link);
 }
 return nav;
}
