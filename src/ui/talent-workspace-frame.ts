const el=(tag:string,cls:string,text="")=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;};
type Desk="teams"|"trios"|"stables"|"connections"|"tournaments";

export function talentWorkspaceFrame(active:Desk,heading:HTMLElement,teamTabs?:readonly HTMLButtonElement[]){
 heading.classList.add("ppw-v22-talent-workspace-head");
 const nav=el("nav","ppw-v22-talent-workspaces");
 nav.setAttribute("aria-label","Talent workspaces");
 for(const [index,[id,label,route]] of [
  ["teams","Tag Teams","teams"],["trios","Trios","teams/trios"],["stables","Stables","stables"],
  ["connections","Connections","connections"],["tournaments","Tournaments","tournaments"]
 ].entries()){
  const local=teamTabs?.[index];
  if(local){nav.append(local);continue;}
  const link=el("a","ppw-v22-workspace-link",label) as HTMLAnchorElement;
  link.href="#/"+route;
  if(id===active)link.setAttribute("aria-current","page");
  nav.append(link);
 }
 return nav;
}
